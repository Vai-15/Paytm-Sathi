import { z } from "zod";
import { merchant, peers, transactions, customerById } from "@/lib/data";
import { buildInsights, totalOpportunity } from "@/lib/insights";
import { lapsedRegulars, customerStats, salesSummary } from "@/lib/analytics";
import { addDays } from "@/lib/format";
import { error, query, rateLimit } from "@/lib/guard";
import { generateJson } from "@/lib/llm";
import { narratorPrompt } from "@/lib/prompts";

export const dynamic = "force-dynamic";
const cache = new Map<string, { title: string; why: string }>();
const narration = z.strictObject({ title: z.string().min(1).max(100), why: z.string().min(1).max(180), cta: z.string().min(1).max(45) });

export async function GET(request: Request) {
  if (!rateLimit(request, "insights", 40)) return error("Too many requests", 429);
  const params = query(request, ["demo"]);
  if (!params || (params.demo !== undefined && params.demo !== "1")) return error("Invalid query", 400);
  const raw = buildInsights(transactions, peers, merchant.asOf, merchant.openHour, merchant.closeHour);
  const insights = params.demo ? raw : await Promise.all(raw.map(async insight => {
    if (insight.kind === "lapsed") return insight;
    const payload = JSON.stringify(insight);
    try {
      let copy = cache.get(payload);
      if (!copy) {
        copy = await generateJson(narratorPrompt, insight, 4000, value => {
          const result = narration.parse(value);
          const numbers = (s: string) => [...s.replace(/(?<=\d),(?=\d)/g, "").matchAll(/\d+(?:\.\d+)?/g)].map(m => m[0]);
          const allowed = new Set(numbers(payload));
          if (result.title.split(/\s+/).length > 9 || result.why.split(/\s+/).length > 22 || result.cta.split(/\s+/).length > 4 || !numbers(result.why).length || numbers(Object.values(result).join(" ")).some(n => !allowed.has(n)) || (insight.kind === "peer_gap" && !/simulat/i.test(result.why))) throw new Error("Invalid narration");
          return result;
        });
        cache.set(payload, copy);
      }
      return { ...insight, headline: copy.title, why: copy.why };
    } catch {
      return insight;
    }
  }));
  const now = merchant.asOf;
  const current = salesSummary(transactions, "last_7d", now);
  const previous = salesSummary(transactions, "last_7d", addDays(now, -7));
  const context = {
    repeatShare: customerStats(transactions, now).repeatSharePct,
    eligible: lapsedRegulars(transactions, now).rows.filter(row => customerById.get(row.id)?.consent === true).length,
    complete: true,
    ticketChange: previous.averageTicket && current.transactions
      ? 100 * (current.averageTicket / previous.averageTicket - 1) : null,
  };
  return Response.json({ insights, context, totalOpportunityInr: totalOpportunity(insights) });
}
