"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Activity, ArrowRight, BarChart3, CircleHelp, Clock3, MapPin, MessageCircle, Sparkles, Target, TrendingUp, Users, Wifi } from "lucide-react";
import { ImpactTracker, type OfferComparison } from "../components/ImpactTracker";
import type { Heatmap, Mix, Series } from "../components/DashboardCharts";
import { requestJson } from "../lib/client-api";
import { inr, pct } from "../lib/format";
import { growthStrategy, promotionBreakEven, type MerchantModel } from "../lib/insights";
import type { CampaignDraft, CampaignResult, Insight, Merchant } from "../types";

const CampaignModal = dynamic(() => import("../components/CampaignModal").then(module => module.CampaignModal));
const CopilotPanel = dynamic(() => import("../components/CopilotPanel").then(module => module.CopilotPanel));
const chartPlaceholder = () => <div className="card skeleton" aria-label="Loading chart" />;
const RevenueChart = dynamic(() => import("../components/DashboardCharts").then(module => module.RevenueChart), { loading: chartPlaceholder });
const HourHeatmap = dynamic(() => import("../components/DashboardCharts").then(module => module.HourHeatmap), { loading: chartPlaceholder });
const CustomerMix = dynamic(() => import("../components/DashboardCharts").then(module => module.CustomerMix), { loading: chartPlaceholder });

type Kpi = { revenue: number; transactions: number; averageTicket: number; growthPct: number | null };
type Summary = { merchant: Merchant; today: Kpi; yesterday: Kpi; week: Kpi; revenueSeries: Series; hourHeatmap: Heatmap; customerMix: Mix; failureRate: number; offerComparison: OfferComparison | null };
type Radar = { insights: Insight[]; totalOpportunityInr: number; context: Parameters<typeof growthStrategy>[0] };
type Health = { ok: boolean; providers: string[]; demoMode: boolean; campaignReady: boolean };
const icons = { lapsed: Users, quiet_slot: Clock3, trend: TrendingUp, failures: Wifi, peer_gap: Target };
const labels = { lapsed: "Win-back", quiet_slot: "Quiet hours", trend: "Sales trend", failures: "Payment health", peer_gap: "Peer benchmark" };

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary>();
  const [radar, setRadar] = useState<Radar>();
  const [health, setHealth] = useState<Health>();
  const [demo, setDemo] = useState<boolean | null>(null);
  const [copilot, setCopilot] = useState(false);
  const [draft, setDraft] = useState<CampaignDraft>();
  const [result, setResult] = useState<CampaignResult | null>(null);
  const [approved, setApproved] = useState<Record<string, number>>({});
  const [networkTip, setNetworkTip] = useState(false);
  const [model, setModel] = useState<MerchantModel>();
  const [incomplete, setIncomplete] = useState(false);
  const [promotion, setPromotion] = useState({ price: "", cost: "", discount: "", units: "" });
  const margin = Object.values(promotion).every(value => value.trim()) ? promotionBreakEven(Number(promotion.price), Number(promotion.cost), Number(promotion.discount), Number(promotion.units)) : null;
  const [offer, setOffer] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const mark = (key: string, value: string) => setErrors(old => ({ ...old, [key]: value }));

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(window.location.search);
    void requestJson<Health>("/api/health", undefined, controller.signal).then(value => {
      setHealth(value);
      setDemo(old => old ?? (params.has("demo") ? params.get("demo") === "1" : value.demoMode));
    }).catch(() => { if (!controller.signal.aborted) setDemo(old => old ?? true); });
    void requestJson<Summary>("/api/summary", undefined, controller.signal).then(setSummary).catch(() => { if (!controller.signal.aborted) mark("summary", "Dashboard metrics could not load."); });
    // The dashboard uses the computed insights immediately. Live AI is available in Copilot.
    void requestJson<Radar>("/api/insights?demo=1", undefined, controller.signal).then(setRadar).catch(() => { if (!controller.signal.aborted) mark("radar", "Growth Radar could not load."); });
    return () => controller.abort();
  }, [retry]);

  async function startCampaign(segment: "lapsed" | "quiet_hours") {
    setBusy(true);
    mark("campaign", "");
    try {
      setResult(null);
      setDraft(await requestJson<CampaignDraft>(`/api/campaign/draft${demo ? "?demo=1" : ""}`, { segment, goal: segment === "lapsed" ? "win_back" : "happy_hour", language: "hinglish" }));
    } catch (failure) {
      mark("campaign", failure instanceof Error ? failure.message : "Draft could not load.");
    } finally {
      setBusy(false);
    }
  }

  function toggleDemo() {
    const value = !demo;
    const url = new URL(window.location.href);
    url.searchParams.set("demo", value ? "1" : "0");
    window.history.replaceState(null, "", url);
    setDemo(value);
  }
  const recovery = Object.values(approved).reduce((sum, value) => sum + value, 0);
  const peer = radar?.insights.find(i => i.kind === "peer_gap");
  const quiet = radar?.insights.find(i => i.kind === "quiet_slot");
  const strategy = radar && growthStrategy({ ...radar.context, model, complete: radar.context.complete && !incomplete });
  const insights = incomplete ? [] : radar?.insights.filter(i => i.kind !== "peer_gap" && (strategy?.personalized || i.kind !== "lapsed"));
  return <>
    <header className="topbar"><div className="wrap top-inner"><div className="brand"><span className="brand-mark"><Sparkles size={21} /></span><strong>Paytm <b>Saathi</b></strong></div><span className="pill">{demo === null ? "Checking AI…" : demo ? "Demo answers · synthetic data" : `Live AI · ${health?.providers.join(" + ") || "not configured"} · synthetic data`}</span></div></header>
    <main className="wrap dashboard">
      <div className="merchant-head"><div><h1>{summary?.merchant.name ?? "Merchant growth dashboard"}</h1><p><MapPin size={14} /> {summary ? `${summary.merchant.area}, ${summary.merchant.city}` : "Mumbai"}</p></div>{summary && <span className="snapshot">Snapshot · {new Date(summary.merchant.asOf).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" })}</span>}</div>
      <section className="hero"><div><span className="hero-label"><Target size={17} /> Monthly opportunity scenario</span><strong>{radar && !incomplete ? inr(strategy?.personalized ? radar.totalOpportunityInr : quiet?.opportunityInr ?? 0) : "—"}</strong><p>{strategy?.personalized ? "Win-back and quiet-hour estimates from observed digital payments." : "Quiet-hour estimate from observed digital payments."}</p></div><div className="hero-recovery"><span>Approved campaign projection</span><strong>{inr(recovery)}</strong><small>Simulation · revenue before offer costs</small></div></section>
      <section className="card chart-card section" aria-label="Merchant strategy">
        <div className="section-title"><div><h2>Choose your growth focus</h2><p>Pick the customer pattern that fits your shop.</p></div></div>
        <div className="focus-switch" role="group" aria-label="Customer pattern">
          <label>Customer pattern <select value={model ?? ""} onChange={event => setModel((event.target.value || undefined) as MerchantModel | undefined)}>
            <option value="">Automatic{strategy && !model ? ` (${strategy.model.replace("_", " ")})` : ""}</option>
            <option value="repeat">Regular customers</option><option value="walk_in">Mostly walk-ins</option><option value="mixed">Mixed customers</option>
          </select></label>
          <label><input type="checkbox" checked={incomplete} onChange={event => setIncomplete(event.target.checked)} /> Some transaction records are missing</label>
        </div>
        <p className="notice">Coverage: observed digital payments. Cash, other payment apps and visits without a purchase are outside this dataset. Check shop records before acting on changes in payer activity.</p>
        {strategy && <p>{strategy.recommendation}</p>}
      </section>
      <section aria-labelledby="radar-title" className="section"><div className="section-title"><div><h2 id="radar-title"><Activity size={21} /> Growth Radar</h2><p>What changed and where you can act</p></div></div>
      {errors.radar && <p role="alert" className="error">{errors.radar}</p>}
      {errors.campaign && <p role="alert" className="error">{errors.campaign}</p>}
      {networkTip && <p className="notice">Check network strength around 8 pm, try a test payment and keep a dynamic QR ready. Compare the failure rate after the change.</p>}
      <div className="radar-grid">
      {!radar && !errors.radar && [0, 1, 2, 3].map(i => <div className="card skeleton" aria-label="Loading insight" key={i} />)}
      {insights?.length === 0 && <p>{incomplete ? "Recommendations are paused until record coverage is confirmed." : "No insight passed the current thresholds."}</p>}
      {insights?.map(insight => {
        const Icon = icons[insight.kind];
        return <article className={`card insight ${insight.severity}`} key={insight.id}>
          <div className="insight-top"><span><Icon size={17} /> {labels[insight.kind]}</span><span className="pill">Observed digital data</span></div>
          <h3>{insight.headline}</h3><p>{insight.why}</p>
          <div className="insight-value"><strong>{inr(insight.opportunityInr)}</strong><small> / {insight.horizon}</small></div>
          <p className="assumption">{insight.assumption}</p>
          <p className="assumption">Missing context: cash sales, other channels and any changes in shop operations. These figures are scenarios.</p>
          <details><summary>View evidence</summary><dl>{Object.entries(insight.evidence).map(([key, value]) => <div key={key}><dt>{key.replace(/([A-Z])/g, " $1").replace(/^./, letter => letter.toUpperCase())}</dt><dd>{typeof value === "number" ? value.toLocaleString("en-IN") : value}</dd></div>)}</dl></details>
          {insight.actionId && <button className="insight-action" disabled={busy} onClick={() => insight.actionId === "check_network" ? setNetworkTip(value => !value) : insight.actionId === "happy_hour" ? setOffer(value => !value) : startCampaign("lapsed")}>{insight.actionId === "winback" ? "Review opt-in audience" : insight.actionId === "happy_hour" ? "Plan an in-store offer" : "Check connectivity"} <ArrowRight size={15} /></button>}
        </article>;
      })}
      </div></section>
      {offer && quiet && !incomplete && <section className="card chart-card section" aria-labelledby="store-offer">
        <div className="section-title"><div><h2 id="store-offer">In-store happy hour</h2><p>Counter sign or public listing · no customer list needed</p></div></div>
        <p className="notice">Ask about our featured item from {String(quiet.evidence.start)}:00 to {String(quiet.evidence.end)}:00. Cash and digital payments welcome.</p>
        <p>Use the same weekday and time window before and during the offer. Compare total purchases, redemptions and margin after discounts.</p>
        <div className="focus-switch"><button className="primary" onClick={() => window.print()}>Print offer</button></div>
        <details><summary>Check a proposed discount</summary>
          <div className="impact-cash-fields">{([["price", "Selling price (₹)"], ["cost", "Unit cost (₹)"], ["discount", "Discount (%)"], ["units", "Usual units sold"]] as const).map(([key, label]) =>
            <label key={key}>{label}<input className="secondary" type="number" min="0" value={promotion[key]} onChange={event => setPromotion(old => ({ ...old, [key]: event.target.value }))} /></label>)}</div>
          <p>{margin === null ? "Enter valid prices, discount and baseline units to estimate profitability." : margin.viable ? `Sell at least ${margin.extraUnits} extra units to match usual gross profit, before other promotion costs.` : "The item would have no positive margin. Try a full-price featured item instead."}</p>
        </details>
      </section>}
      <section className="section"><div className="section-title"><div><h2><BarChart3 size={21} /> Business performance</h2><p>Payment and customer trends</p></div></div>
      {errors.summary && <p role="alert" className="error">{errors.summary}</p>}
      {summary && !incomplete ? <>
        <div className="kpi-grid">
          <article className="card kpi"><span>Today</span><strong>{inr(summary.today.revenue)}</strong><small>Snapshot ends yesterday · {inr(summary.yesterday.revenue)}</small></article>
          <article className="card kpi"><span>Last 7 days</span><strong>{inr(summary.week.revenue)}</strong><small>{summary.week.transactions} payments {summary.week.growthPct !== null && `· ${pct(summary.week.growthPct)} vs prior week`}</small></article>
          <article className="card kpi"><span>Average ticket</span><strong>{inr(summary.week.averageTicket)}</strong><small>{pct(summary.failureRate)} failure rate · 14 days</small></article>
        </div>
        <div className="chart-grid"><RevenueChart series={summary.revenueSeries} /><HourHeatmap grid={summary.hourHeatmap} /><CustomerMix mix={summary.customerMix} />
        {peer && <section className="card chart-card"><div className="section-title"><div><h2>Afternoon peer benchmark</h2><p>Simulated cohort within 3 km · 2–5 pm</p></div><span className="pill">Simulated</span></div>
          <div className="benchmark">{[["Your shop", peer.evidence.merchantRevenue], ["Peer median", peer.evidence.peerRevenue]].map(([name, value]) => <div key={name}><span>{name}</span><strong>{inr(Number(value))}</strong><progress max={Number(peer.evidence.peerRevenue)} value={Number(value)} aria-label={String(name)} /></div>)}</div>
        </section>}</div>
      </> : incomplete ? <p>Performance comparisons are paused because records may be incomplete.</p> : !errors.summary && <div className="card skeleton" aria-label="Loading business performance" />}
      {(errors.summary || errors.radar) && <button className="secondary" onClick={() => { setErrors({}); setRetry(value => value + 1); }}>Retry dashboard</button>}
      </section>
      {!incomplete && <ImpactTracker campaign={result} comparison={summary?.offerComparison ?? null} />}
      <footer><span><i className={health?.ok ? "status online" : "status"} />{health?.ok ? "Service online" : "Health unavailable"}</span><label><input type="checkbox" checked={demo ?? true} onChange={toggleDemo} /> Demo mode</label><span><CircleHelp size={14} /> Synthetic data · simulated delivery</span></footer>
    </main>
    <button className="primary ask" onClick={() => setCopilot(true)}><MessageCircle size={19} /> Ask Saathi</button>
    {copilot && <CopilotPanel demo={demo ?? true} onClose={() => setCopilot(false)} onDraft={value => {
      setCopilot(false);
      if (!strategy?.personalized || !value.audienceCount) {
        mark("campaign", "Use a public in-store promotion for this customer pattern or data coverage.");
        if (!incomplete) setOffer(true);
        return;
      }
      setResult(null);
      setDraft(value);
    }} />}
    {draft && <CampaignModal key={draft.draftId} draft={draft} result={result} onClose={() => setDraft(undefined)} onApproved={value => { setResult(value); setApproved(old => ({ ...old, [value.campaignId]: value.projected.revenueInr })); }} />}
  </>;
}
