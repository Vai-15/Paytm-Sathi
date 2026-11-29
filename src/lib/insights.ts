import type { Insight, Peer, Txn } from "../types";
import { hourlyPattern, lapsedRegulars, paymentFailures, peerBenchmark, weeklyTrend } from "./analytics";
import { hourLabel, inr, pct } from "./format";

export function buildInsights(txns: Txn[], peers: Peer[], now: string, open = 8, close = 22): Insight[] {
  const insights: Insight[] = [];
  function add(insight: Omit<Insight, "id" | "confidence">, sample: number) {
    insights.push({ ...insight, id: insight.kind, confidence: sample >= 30 ? "high" : sample >= 10 ? "medium" : "low" });
  }
  const trend = weeklyTrend(txns, now);
  if (trend.changePct <= -8 || trend.changePct >= 10) {
    add({ kind: "trend", severity: trend.changePct < 0 ? "warn" : "good", headline: `Sales ${trend.changePct < 0 ? "neeche" : "upar"} hain`,
      why: `Sales changed ${pct(trend.changePct)}. Repeat-customer sales moved by ${inr(trend.repeatDelta)}.`, evidence: trend,
      opportunityInr: Math.round(Math.max(0, trend.weeklyAverage - trend.revenue)), horizon: "week", assumption: "Gap to the prior four-week average. Overlaps other opportunities." }, trend.transactions);
  }
  const lapsed = lapsedRegulars(txns, now);
  if (lapsed.count >= 10) {
    add({ kind: "lapsed", severity: "warn", headline: `${lapsed.count} regulars ko wapas bulayein`, why: "Regular customers have missed their usual return window.",
      evidence: { regulars: lapsed.count, monthlyAtStake: lapsed.monthlyAtStake }, opportunityInr: Math.round(lapsed.monthlyAtStake * .2), horizon: "month",
      assumption: "Assumes 20% win-back at historical spending.", actionId: "winback" }, lapsed.count);
  }
  const pattern = hourlyPattern(txns, open, close, undefined, 90);
  if (pattern.quiet) {
    const { start, end, dailyRevenue } = pattern.quiet;
    add({ kind: "quiet_slot", severity: "info", headline: `${hourLabel(start)} to ${hourLabel(end)} shaant hai`, why: "Three consecutive hours earn less than half the typical open hour.",
      evidence: { start, end, dailyRevenue, medianHour: pattern.medianHour }, opportunityInr: Math.round((pattern.medianHour - dailyRevenue / 3) * .25 * 30),
      horizon: "month", assumption: "Closes 25% of the average hourly gap over 30 days.", actionId: "happy_hour" }, pattern.hours.filter(h => h.hour >= start && h.hour < end).reduce((sum, h) => sum + h.transactions, 0));
  }
  const payments = paymentFailures(txns, now);
  const spike = payments.hours.find(h => h.flagged);
  if (spike) {
    add({ kind: "failures", severity: "warn", headline: `${hourLabel(spike.hour)} par payment failures zyada`, why: "Check connectivity and the QR. The cause is unconfirmed.",
      evidence: { hour: hourLabel(spike.hour), attempts: spike.attempts, slotRatePct: spike.ratePct, overallRatePct: payments.overallRatePct },
      opportunityInr: payments.lostSales, horizon: "14 days", assumption: "Assumes 30% of failed attempts did not clear on retry.", actionId: "check_network" }, spike.attempts);
  }
  const peer = peerBenchmark(txns, peers).find(p => p.peerPremiumPct >= 15);
  if (peer) {
    add({ kind: "peer_gap", severity: "info", headline: "Afternoon peer benchmark", why: "Simulated shops within 3 km earn more in the same slot.",
      evidence: { slot: peer.slot, peerRevenue: peer.peerMedianDailyRevenue, merchantRevenue: peer.dailyRevenue, gapPct: peer.peerPremiumPct },
      opportunityInr: Math.round((peer.peerMedianDailyRevenue - peer.dailyRevenue) * .25 * 30), horizon: "month", assumption: "Simulated cohort. Assumes 25% gap closure over 30 days. Overlaps the quiet slot." }, 20);
  }
  const weight = { high: 1, medium: .7, low: .4 };
  return insights.sort((a, b) => b.opportunityInr * weight[b.confidence] - a.opportunityInr * weight[a.confidence]);
}

export function totalOpportunity(insights: Insight[]) {
  return insights.filter(i => i.horizon === "month" && i.kind !== "peer_gap").reduce((sum, i) => sum + i.opportunityInr, 0);
}
