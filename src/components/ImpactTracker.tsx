"use client";
import { useState } from "react";
import { inr } from "../lib/format";
import type { CampaignResult } from "../types";

export type OfferComparison = { recentDay: string; baselineDay: string; start: number; end: number; recentDigital: number; baselineDigital: number };
export function ImpactTracker({ campaign, comparison }: { campaign: CampaignResult | null; comparison: OfferComparison | null }) {
  const [beforeCash, setBeforeCash] = useState("");
  const [recentCash, setRecentCash] = useState("");
  if (!comparison) return <section className="card chart-card section"><h2>Offer impact</h2><p>Comparison is unavailable until a quiet slot is identified.</p></section>;
  const valid = (value: string) => /^\d{1,9}(\.\d{1,2})?$/.test(value);
  const cashAvailable = valid(beforeCash) && valid(recentCash);
  const before = comparison.baselineDigital + (cashAvailable ? Number(beforeCash) : 0);
  const recent = comparison.recentDigital + (cashAvailable ? Number(recentCash) : 0);
  const change = recent - before;
  return <section className="card chart-card section">
    <div className="section-title impact-heading"><div>
      <h2>Offer impact</h2>
      <p>Automatic digital sales comparison for {comparison.start}:00–{comparison.end}:00 on matching weekdays.</p>
    </div></div>
    <div className="kpi-grid">
      <div className="kpi"><span>{comparison.baselineDay}</span><strong>{inr(before)}</strong><small>{cashAvailable ? "Digital + cash" : "Recorded digital payments"}</small></div>
      <div className="kpi"><span>{comparison.recentDay}</span><strong>{inr(recent)}</strong><small>{cashAvailable ? "Digital + cash" : "Recorded digital payments"}</small></div>
      <div className="kpi"><span>Change</span><strong>{inr(change)}</strong><small>{before ? `${(100 * change / before).toFixed(1)}% vs previous week` : "Previous period was zero"}</small></div>
    </div>
    <p className="notice">Observed historical comparison using the demo snapshot and any totals entered below. Verified incremental impact requires tracked offer dates and a comparison group or comparable baseline.</p>
    <details><summary>Add cash sales from your register, if available</summary>
      <p>Enter each period’s total. You can include cash, POS or other authorized sales that aren’t already in the recorded digital totals. Both periods must cover the same channels.</p>
      <div className="impact-cash-fields">
      <label>{comparison.baselineDay} cash (₹) <input className="secondary" type="number" min="0" max="999999999.99" step="0.01" value={beforeCash} onChange={event => setBeforeCash(event.target.value)} /></label>
      <label>{comparison.recentDay} cash (₹) <input className="secondary" type="number" min="0" max="999999999.99" step="0.01" value={recentCash} onChange={event => setRecentCash(event.target.value)} /></label>
      </div>
      {(beforeCash || recentCash) && !cashAvailable && <p>Enter a valid non-negative amount for both periods, including 0 if applicable.</p>}
    </details>
    {campaign && <details><summary>Campaign simulation</summary>
      <p>{campaign.sent} recipients in treatment · {campaign.holdout} in holdout.</p>
      <p>{campaign.projected.redeemed} projected incremental redemptions · {inr(campaign.projected.revenueInr)} projected gross revenue. Live outcomes require a pilot.</p>
    </details>}
  </section>;
}
