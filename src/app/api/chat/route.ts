import { z } from "zod";
import { audit, body, error, query, rateLimit, sanitize } from "@/lib/guard";
import { demoChat, restricted } from "@/lib/demo-chat";
import { chatWithTools, offline } from "@/lib/llm";
import { copilotPrompt } from "@/lib/prompts";
import { runTool, tools } from "@/lib/tools";
import { merchant } from "@/lib/data";

export const maxDuration = 30;
const schema = z.strictObject({ messages: z.array(z.strictObject({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(500) })).min(1).max(12) });
export async function POST(request: Request) {
  if (!rateLimit(request, "chat")) return error("Too many requests", 429);
  const params = query(request, ["demo"]);
  const input = await body(request, schema);
  const last = input?.messages.at(-1);
  if (!params || (params.demo !== undefined && params.demo !== "1") || !input || !last || last.role !== "user" || !sanitize(last.content)) return error("Invalid chat request", 400);
  const question = sanitize(last.content);
  try {
    if (!offline() && !params.demo && !restricted(question)) {
      try {
        const result = await chatWithTools([{ role: "system", content: copilotPrompt + ` Snapshot date in India: ${merchant.asOf}.` }, ...input.messages.map(message => ({ ...message, content: sanitize(message.content) }))], tools, runTool);
        return Response.json(result);
      } catch (failure) {
        audit({ action: "chat_provider_unavailable", reason: failure instanceof Error ? failure.message : "unknown" });
        return error("Live AI could not answer. Check the server terminal for the provider error, then verify your API key, model and quota. Turn on Demo mode to use the built-in sample questions.", 503);
      }
    }
    return Response.json(await demoChat(question));
  } catch {
    return error("Saathi is temporarily unavailable", 503);
  }
}
