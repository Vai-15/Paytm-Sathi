import { z } from "zod";
import type OpenAI from "openai";
import { comparePeriods, customerStats, hourlyPattern, lapsedRegulars, paymentFailures, peerBenchmark, salesSummary, weeklyTrend } from "./analytics";
import { draftCampaign, draftSchema } from "./campaign";
import { customerById, merchant, peers, transactions } from "./data";
import { audit } from "./guard";

export const periodSchema = z.enum(["today", "yesterday", "last_7d", "last_30d"]);
const now = merchant.asOf;
const empty = z.strictObject({});
const comparison = z.strictObject({ a_start: z.iso.date(), a_end: z.iso.date(), b_start: z.iso.date(), b_end: z.iso.date() });
const hourly = z.strictObject({ weekday: z.number().int().min(0).max(6).optional() });
const lapsed = z.strictObject({ min_visits: z.number().int().min(6).max(90).optional(), days_inactive: z.number().int().min(21).max(90).optional() });
const failures = z.strictObject({ days: z.number().int().min(1).max(90).optional() });
const sales = z.strictObject({ period: periodSchema });

const descriptors = {
  get_sales_summary: { schema: sales, description: "Revenue, count, average ticket and prior-period growth. Includes snapshot date." },
  compare_periods: { schema: comparison, description: "Compare two date ranges (inclusive start, exclusive end). Call with {} for latest week vs prior four-week average." },
  get_hourly_pattern: { schema: hourly, description: "Revenue by open hour and best and slowest three-hour slots. Weekday 0 is Sunday." },
  get_customer_stats: { schema: empty, description: "New and repeat customer mix, retention and five masked top customers." },
  get_lapsed_customers: { schema: lapsed, description: "Aggregate count and historical digital spend of regular payers whose digital activity changed. Does not establish lost visits." },
  get_payment_failures: { schema: failures, description: "Overall and hourly failure rates and estimated loss. No root cause." },
  get_peer_benchmark: { schema: empty, description: "Simulated peer comparisons for nearby shops." },
  draft_campaign: { schema: draftSchema, description: "Draft a campaign requiring merchant approval. Cannot send." },
};
type Name = keyof typeof descriptors;
export const tools: OpenAI.Chat.ChatCompletionTool[] = Object.entries(descriptors).map(([name, { description, schema }]) => {
  const json = z.toJSONSchema(name === "compare_periods" ? comparison.partial() : schema);
  delete json.$schema;
  return { type: "function", function: { name, description, parameters: json } };
});
const label = (id: string) => customerById.get(id)?.label ?? "Masked customer";

export async function runTool(name: string, args: unknown, demo = false) {
  if (!Object.hasOwn(descriptors, name)) throw new Error("Tool not allowed");
  const result = await execute(name as Name, args, demo);
  audit({ action: "tool", tool: name });
  return result;
}

function execute(name: Name, args: unknown, demo: boolean) {
  switch (name) {
    case "get_sales_summary": return { ...salesSummary(transactions, sales.parse(args).period, now), asOf: now };
    case "compare_periods": {
      if (empty.safeParse(args).success) return weeklyTrend(transactions, now);
      const { a_start, a_end, b_start, b_end } = comparison.parse(args);
      if (a_start >= a_end || b_start >= b_end || a_end > now || b_end > now) throw new Error("Invalid comparison dates");
      return comparePeriods(transactions, a_start, a_end, b_start, b_end);
    }
    case "get_hourly_pattern": return hourlyPattern(transactions, merchant.openHour, merchant.closeHour, hourly.parse(args).weekday);
    case "get_customer_stats": {
      empty.parse(args);
      const { top, ...mix } = customerStats(transactions, now);
      return { ...mix, top: top.map(({ id, revenue }) => ({ label: label(id), revenue })) };
    }
    case "get_lapsed_customers": {
      const params = lapsed.parse(args);
      const { rows, ...summary } = lapsedRegulars(transactions, now, params.min_visits, params.days_inactive);
      return { ...summary, consented: rows.filter(row => customerById.get(row.id)?.consent === true).length, coverage: "Digital payments only. Cash and other payment methods may hide ongoing visits." };
    }
    case "get_payment_failures": return paymentFailures(transactions, now, failures.parse(args).days);
    case "get_peer_benchmark":
      empty.parse(args);
      return { cohort: "Similar shops within 3 km", simulated: true, slots: peerBenchmark(transactions, peers) };
    case "draft_campaign": return draftCampaign(draftSchema.parse(args), demo);
  }
}
