import type { Insight, Peer, Txn } from "../types";
import { hourlyPattern, lapsedRegulars, paymentFailures, peerBenchmark, weeklyTrend } from "./analytics";
import { hourLabel, inr, pct } from "./format";

export type MerchantModel = "repeat" | "walk_in" | "mixed";

export function growthStrategy(context: {
  model?: MerchantModel;
  category?: string;
  repeatShare: number | null;
  eligible: number;
  complete: boolean;
  ticketChange: number | null;
}) {
  const model = context.model ?? (context.category === "transit_food" ? "walk_in"
    : context.repeatShare === null ? "mixed"
    : context.repeatShare >= 60 ? "repeat" : context.repeatShare < 25 ? "walk_in" : "mixed");
  const personalized = context.complete && context.repeatShare !== null && model !== "walk_in" && context.eligible > 0;
  const recommendation = !context.complete ? "Check which periods and payment channels are covered before comparing sales."
    : context.ticketChange !== null && context.ticketChange <= -10 && model !== "repeat" ? "Test a full-price product pairing and compare average purchase value."
    : model === "repeat" && personalized ? "Review purchase frequency and verify recent activity before drafting a message for opted-in customers."
    : model === "repeat" ? "Try a public loyalty reminder at the counter and track purchase frequency where observable."
    : model === "walk_in" ? "Promote a full-price featured item during quiet hours and compare transaction counts."
    : "Test a public product pairing during quiet hours. Compare purchase value and transaction counts, and monitor returning digital payers where identifiable.";
  return { model, personalized, recommendation };
}

export function promotionBreakEven(price: number, cost: number, discount: number, baselineUnits: number) {
  if (![price, cost, discount, baselineUnits].every(Number.isFinite) || price <= 0 || cost < 0 || discount < 0 || discount > 100 || !Number.isSafeInteger(baselineUnits) || baselineUnits <= 0) return null;
  const before = Math.round(price * 100) - Math.round(cost * 100);
  const after = Math.round(price * (100 - discount)) - Math.round(cost * 100);
  if (before <= 0 || after <= 0) return { viable: false as const };
  return { viable: true as const, extraUnits: Math.ceil(baselineUnits * (before - after) / after) };
}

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
    add({ kind: "lapsed", severity: "info", headline: `${lapsed.count} regular payers went quiet digitally`, why: "Their usual digital payment pattern changed. They may still visit and pay cash or use another payment method.",
      evidence: { regulars: lapsed.count, monthlyAtStake: lapsed.monthlyAtStake }, opportunityInr: Math.round(lapsed.monthlyAtStake * .2), horizon: "month",
      assumption: "Illustrative 20% response before consent and holdout. Confidence applies to the digital pattern.", actionId: "winback" }, lapsed.count);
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
