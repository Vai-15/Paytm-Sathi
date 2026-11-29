import { customerStats, hourlyPattern, paymentFailures, salesSummary, weeklyTrend, success, dateOf, hourOf, revenue } from "@/lib/analytics";
import { merchant, transactions } from "@/lib/data";
import { addDays } from "@/lib/format";
import { error, query, rateLimit } from "@/lib/guard";
import { periodSchema } from "@/lib/tools";

export function GET(request: Request) {
  if (!rateLimit(request, "summary", 60)) return error("Too many requests", 429);
  const params = query(request, ["period"]);
  const period = periodSchema.safeParse(params?.period ?? "last_7d");
  if (!params || !period.success) return error("Invalid period", 400);
  const now = merchant.asOf;
  const trend = weeklyTrend(transactions, now);
  const days = Array.from({ length: 30 }, (_, i) => addDays(now, i - 30));
  const revenueSeries = days.map(date => ({ date, revenue: salesSummary(transactions, "today", date).revenue, baseline: Math.round(trend.weeklyAverage / 7) }));
  const hourHeatmap = [1, 2, 3, 4, 5, 6, 0].map(day => hourlyPattern(transactions, merchant.openHour, merchant.closeHour, day).hours);
  const slot = hourlyPattern(transactions, merchant.openHour, merchant.closeHour, undefined, 90).quiet;
  const recentDay = addDays(now, -1);
  const baselineDay = addDays(now, -8);
  const slotRevenue = (day: string) => revenue(success(transactions).filter(t => dateOf(t) === day && slot && hourOf(t) >= slot.start && hourOf(t) < slot.end));
  const offerComparison = slot ? { recentDay, baselineDay, start: slot.start, end: slot.end, recentDigital: slotRevenue(recentDay), baselineDigital: slotRevenue(baselineDay) } : null;
  const { new: newCustomers, repeat, repeatSharePct, retentionPct } = customerStats(transactions, now);
  return Response.json({ merchant, kpis: salesSummary(transactions, period.data, now), today: salesSummary(transactions, "today", now), yesterday: salesSummary(transactions, "yesterday", now), week: salesSummary(transactions, "last_7d", now), revenueSeries, hourHeatmap, offerComparison, customerMix: { new: newCustomers, repeat, repeatSharePct, retentionPct }, failureRate: paymentFailures(transactions, now).overallRatePct });
}
