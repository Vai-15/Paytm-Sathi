import OpenAI from "openai";
import type { Trace } from "../types";
import { audit } from "./guard";

type Message = OpenAI.Chat.ChatCompletionMessageParam;
type Tool = OpenAI.Chat.ChatCompletionTool;
const numericTokens = (value: string) => [...value.replace(/(?<=\d),(?=\d)/g, "").matchAll(/[-−]?\d+(?:\.\d+)?/g)]
  .map(match => match[0].replace("−", "-"));

function grounded(text: string, trace: Trace[]) {
  const facts = trace.map(({ tool, result }) => {
    if (tool !== "draft_campaign") return result;
    const draft = result as { audienceCount: number; assumption: string; expiresAt: string };
    return { audienceCount: draft.audienceCount, assumption: draft.assumption, expiresAt: draft.expiresAt };
  });
  const allowed = new Set(numericTokens(JSON.stringify(facts)));
  return numericTokens(text).every(value => allowed.has(value)) &&
    (!trace.some(row => row.tool === "get_peer_benchmark") || /simulat|सिम्युलेट|काल्पनिक/i.test(text));
}
function configured() {
  return [
    { name: "gemini", key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/" },
    { name: "groq", key: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL || "openai/gpt-oss-120b", baseURL: "https://api.groq.com/openai/v1" },
  ].filter(p => Boolean(p.key));
}
export const providerNames = () => configured().map(p => p.name);
export const offline = () => process.env.DEMO_MODE === "true";

async function withProviders<T>(budget: number, callback: (client: OpenAI, model: string, provider: string, signal: AbortSignal) => Promise<T>) {
  if (offline()) throw new Error("DEMO_MODE");
  const deadline = Date.now() + budget;
  const providers = configured();
  for (const [index, provider] of providers.entries()) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const hasFallback = index < providers.length - 1;
    const timeout = hasFallback ? Math.min(Math.ceil(budget * .55), remaining) : remaining;
    const client = new OpenAI({ apiKey: provider.key, baseURL: provider.baseURL, maxRetries: 0, timeout });
    try {
      return await callback(client, provider.model, provider.name, AbortSignal.timeout(timeout));
    } catch (failure) {
      const detail = failure && typeof failure === "object" ? failure as { status?: unknown; code?: unknown; name?: unknown } : {};
      audit({
        action: "provider_failed",
        provider: provider.name,
        status: typeof detail.status === "number" ? detail.status : undefined,
        code: typeof detail.code === "string" ? detail.code.slice(0, 80) : typeof detail.name === "string" ? detail.name.slice(0, 80) : "unknown",
      });
    }
  }
  throw new Error("ALL_PROVIDERS_FAILED");
}

export function generateJson<T>(system: string, input: unknown, budget: number, validate: (value: unknown) => T) {
  return withProviders(budget, async (client, model, _provider, signal) => {
    const response = await client.chat.completions.create({ model, messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(input) }], response_format: { type: "json_object" }, temperature: .2 }, { signal });
    return validate(JSON.parse(response.choices[0]?.message.content ?? ""));
  });
}

export function chatWithTools(messages: Message[], tools: Tool[], runTool: (name: string, args: unknown) => Promise<unknown>) {
  return withProviders(16_000, async (client, model, provider, signal) => {
    const context = [...messages];
    const trace: Trace[] = [];
    for (let step = 0; step < 5; step++) {
      const response = await client.chat.completions.create({ model, messages: context, tools, tool_choice: "auto", temperature: .2 }, { signal });
      const message = response.choices[0]?.message;
      if (!message) throw new Error("Empty provider response");
      if (!message.tool_calls?.length) {
        // Permit general merchant advice without analytics tools, while refusing
        // unsupported numeric claims. Merchant-specific questions should invoke a tool per prompt.
        if (!message.content || !grounded(message.content, trace)) throw new Error("Answer was not grounded in available evidence");
        return { text: message.content, trace, provider, cached: false };
      }
      context.push(message);
      if (message.tool_calls.length > 8) throw new Error("Tool call limit reached");
      for (const call of message.tool_calls) {
        if (call.type !== "function") throw new Error("Unsupported tool type");
        const args = JSON.parse(call.function.arguments || "{}");
        const result = await runTool(call.function.name, args);
        trace.push({ tool: call.function.name, args, result });
        const modelResult = call.function.name === "draft_campaign"
          ? (({ audienceCount, status, assumption }) => ({ audienceCount, status, assumption }))(result as { audienceCount: number; status: string; assumption: string })
          : result;
        context.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(modelResult) });
      }
    }
    throw new Error("Agent step limit reached");
  });
}
