import type { Peer, Period, Txn } from "../types";
import { addDays, dayMs, median } from "./format";

export const success = (txns: Txn[]) => txns.filter(t => t.status === "SUCCESS");
export const dateOf = (txn: Txn) => txn.ts.slice(0, 10);
export const hourOf = (txn: Txn) => Number(txn.ts.slice(11, 13));
export const revenue = (txns: Txn[]) => txns.reduce((sum, t) => sum + t.amount, 0);
export const range = (txns: Txn[], start: string, end: string) => txns.filter(t => dateOf(t) >= start && dateOf(t) < end);
const change = (current: number, previous: number) => previous ? (current - previous) / previous * 100 : null;
export const round = (n: number) => Math.round(n * 10) / 10;

export function salesSummary(txns: Txn[], period: Period, now: string) {
  const days = { today: 1, yesterday: 1, last_7d: 7, last_30d: 30 }[period];
  const end = period === "today" ? addDays(now, 1) : now;
  const start = addDays(end, -days);
  const current = success(range(txns, start, end));
  const value = revenue(current);
  const previous = revenue(success(range(txns, addDays(start, -days), start)));
  return { from: start, through: addDays(end, -1), revenue: value, transactions: current.length, averageTicket: current.length ? round(value / current.length) : 0, growthPct: change(value, previous) };
}

function byCustomer(txns: Txn[]) {
  const groups = new Map<string, Txn[]>();
  for (const t of success(txns)) {
    const group = groups.get(t.payerId) ?? [];
    group.push(t);
    groups.set(t.payerId, group);
  }
  return groups;
}
const visitDates = (txns: Txn[]) => [...new Set(txns.map(dateOf))].sort();

export function comparePeriods(txns: Txn[], aStart: string, aEnd: string, bStart: string, bEnd: string) {
  const cutoff = [aStart, bStart].sort()[0];
  const regulars = byCustomer(range(txns, addDays(cutoff, -60), cutoff));
  const summarize = (start: string, end: string) => {
    const rows = success(range(txns, start, end));
    const total = revenue(rows);
    const repeat = revenue(rows.filter(t => visitDates(regulars.get(t.payerId) ?? []).length >= 3));
    return { revenue: total, repeat, other: total - repeat };
  };
  const a = summarize(aStart, aEnd);
  const b = summarize(bStart, bEnd);
  return { a, b, changePct: change(a.revenue, b.revenue), repeatDelta: a.repeat - b.repeat, otherDelta: a.other - b.other };
}

export function weeklyTrend(txns: Txn[], now: string) {
  const current = addDays(now, -7);
  const baseline = comparePeriods(txns, current, now, addDays(now, -35), current);
  const weeklyAverage = baseline.b.revenue / 4;
  return { revenue: baseline.a.revenue, weeklyAverage, changePct: round(change(baseline.a.revenue, weeklyAverage) ?? 0), repeatDelta: round(baseline.a.repeat - baseline.b.repeat / 4), otherDelta: round(baseline.a.other - baseline.b.other / 4), transactions: success(range(txns, current, now)).length };
}

export function hourlyPattern(txns: Txn[], open = 8, close = 22, weekday?: number, days?: number) {
  const relevant = txns.filter(t => weekday === undefined || new Date(dateOf(t)).getUTCDay() === weekday);
  const denominator = days ?? Math.max(1, new Set(relevant.map(dateOf)).size);
  const ok = success(relevant);
  const hours = Array.from({ length: close - open }, (_, i) => {
    const hour = i + open;
    const rows = ok.filter(t => hourOf(t) === hour);
    return { hour, averageRevenue: round(revenue(rows) / denominator), transactions: rows.length };
  });
  const medianHour = median(hours.map(h => h.averageRevenue));
  const slots = hours.slice(0, -2).map((_, i) => {
    const slice = hours.slice(i, i + 3);
    return { start: slice[0].hour, end: slice[2].hour + 1, dailyRevenue: round(slice.reduce((sum, h) => sum + h.averageRevenue, 0)), belowHalfMedian: slice.every(h => h.averageRevenue < medianHour * .5) };
  }).sort((a, b) => a.dailyRevenue - b.dailyRevenue);
  return { hours, medianHour, worst: slots[0], best: slots.at(-1), quiet: slots.find(slot => slot.belowHalfMedian) };
}

export function lapsedRegulars(txns: Txn[], now: string, minVisits = 6, inactiveDays = 21) {
  const rows = [];
  const observed = range(txns, addDays(now, -90), now);
  for (const [id, visits] of byCustomer(observed)) {
    const dates = visitDates(visits);
    if (dates.length < minVisits) continue;
    const offsets = dates.map(day => Date.parse(day) / dayMs);
    const gap = median(offsets.slice(1).map((time, i) => time - offsets[i]));
    const since = Date.parse(now) / dayMs - offsets[offsets.length - 1];
    if (since > inactiveDays && since > 3 * gap) {
      rows.push({ id, since, monthlySpend: Math.round(revenue(visits) / 3) });
    }
  }
  rows.sort((a, b) => b.monthlySpend - a.monthlySpend);
  return { count: rows.length, monthlyAtStake: rows.reduce((sum, row) => sum + row.monthlySpend, 0), rows };
}

export function customerStats(txns: Txn[], now: string) {
  const current = byCustomer(range(txns, addDays(now, -30), now));
  const past = byCustomer(range(txns, addDays(now, -90), addDays(now, -30)));
  const priorMonth = byCustomer(range(txns, addDays(now, -60), addDays(now, -30)));
  const repeat = [...current.keys()].filter(id => past.has(id)).length;
  const retained = [...priorMonth.keys()].filter(id => current.has(id)).length;
  const top = [...current].map(([id, rows]) => ({ id, revenue: revenue(rows) })).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  return { new: current.size - repeat, repeat, repeatSharePct: current.size ? round(repeat / current.size * 100) : 0, retentionPct: priorMonth.size ? round(retained / priorMonth.size * 100) : null, top };
}

export function paymentFailures(txns: Txn[], now: string, days = 14) {
  const rows = range(txns, addDays(now, -days), now);
  const failed = rows.filter(t => t.status === "FAILED").length;
  const rate = rows.length ? failed / rows.length * 100 : 0;
  const cleared = success(rows);
  const average = cleared.length ? revenue(cleared) / cleared.length : 0;
  const hours = Array.from(new Set(rows.map(hourOf)), hour => {
    const slot = rows.filter(t => hourOf(t) === hour);
    const count = slot.filter(t => t.status === "FAILED").length;
    const hourlyRate = count / slot.length * 100;
    return { hour, attempts: slot.length, failed: count, ratePct: round(hourlyRate), flagged: slot.length >= 30 && hourlyRate >= 3 && hourlyRate >= rate * 2.5 };
  }).sort((a, b) => b.ratePct - a.ratePct);
  return { days, attempts: rows.length, failed, overallRatePct: round(rate), hours, lostSales: Math.round(failed * average * .3) };
}

export function peerBenchmark(txns: Txn[], peers: Peer[], days = 90) {
  return peers.map(peer => {
    const [start, end] = peer.slot.split("–").map(Number);
    const dailyRevenue = round(revenue(success(txns).filter(t => hourOf(t) >= start && hourOf(t) < end)) / days);
    return { ...peer, dailyRevenue, peerPremiumPct: round(change(peer.peerMedianDailyRevenue, dailyRevenue) ?? 0), simulated: true };
  });
}
