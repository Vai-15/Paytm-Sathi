"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowRight, BarChart3, CircleHelp, Clock3, MapPin, MessageCircle, Sparkles, Target, TrendingUp, Users, Wifi } from "lucide-react";
import { CampaignModal } from "../components/CampaignModal";
import { CopilotPanel } from "../components/CopilotPanel";
import { CustomerMix, HourHeatmap, RevenueChart, type Heatmap, type Mix, type Series } from "../components/DashboardCharts";
import { requestJson } from "../lib/client-api";
import { inr, pct } from "../lib/format";
import type { CampaignDraft, CampaignResult, Insight, Merchant } from "../types";

type Kpi = { revenue: number; transactions: number; averageTicket: number; growthPct: number | null };
type Summary = { merchant: Merchant; today: Kpi; yesterday: Kpi; week: Kpi; revenueSeries: Series; hourHeatmap: Heatmap; customerMix: Mix; failureRate: number };
type Radar = { insights: Insight[]; totalOpportunityInr: number };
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
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (demo === null) return;
    const controller = new AbortController();
    void requestJson<Radar>(`/api/insights${demo ? "?demo=1" : ""}`, undefined, controller.signal).then(setRadar).catch(() => { if (!controller.signal.aborted) mark("radar", "Growth Radar could not load."); });
    return () => controller.abort();
  }, [demo, retry]);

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
  const insights = radar?.insights.filter(i => i.kind !== "peer_gap");
  return <>
    <header className="topbar"><div className="wrap top-inner"><div className="brand"><span className="brand-mark"><Sparkles size={21} /></span><strong>Paytm <b>Saathi</b></strong></div><span className="pill">Synthetic demo</span></div></header>
    <main className="wrap dashboard">
      <div className="merchant-head"><div><h1>{summary?.merchant.name ?? "Merchant growth dashboard"}</h1><p><MapPin size={14} /> {summary ? `${summary.merchant.area}, ${summary.merchant.city}` : "Mumbai"}</p></div>{summary && <span className="snapshot">Snapshot · {new Date(summary.merchant.asOf).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" })}</span>}</div>
      <section className="hero"><div><span className="hero-label"><Target size={17} /> Growth opportunity</span><strong>{radar ? inr(radar.totalOpportunityInr) : "—"}</strong><p>Estimated monthly opportunity from win-back and quiet hours.</p></div><div className="hero-recovery"><span>Approved campaign projection</span><strong>{inr(recovery)}</strong><small>Simulation · revenue before offer costs</small></div></section>
      <section aria-labelledby="radar-title" className="section"><div className="section-title"><div><h2 id="radar-title"><Activity size={21} /> Growth Radar</h2><p>What changed and where you can act</p></div></div>
      {errors.radar && <p role="alert" className="error">{errors.radar}</p>}
      {errors.campaign && <p role="alert" className="error">{errors.campaign}</p>}
      {networkTip && <p className="notice">Check network strength around 8 pm, try a test payment and keep a dynamic QR ready. Compare the failure rate after the change.</p>}
      <div className="radar-grid">
      {!radar && !errors.radar && [0, 1, 2, 3].map(i => <div className="card skeleton" aria-label="Loading insight" key={i} />)}
      {insights?.length === 0 && <p>No insight passed the current thresholds.</p>}
      {insights?.map(insight => {
        const Icon = icons[insight.kind];
        return <article className={`card insight ${insight.severity}`} key={insight.id}>
          <div className="insight-top"><span><Icon size={17} /> {labels[insight.kind]}</span><span className="pill">{insight.confidence} confidence</span></div>
          <h3>{insight.headline}</h3><p>{insight.why}</p>
          <div className="insight-value"><strong>{inr(insight.opportunityInr)}</strong><small> / {insight.horizon}</small></div>
          <p className="assumption">{insight.assumption}</p>
          <details><summary>View evidence</summary><dl>{Object.entries(insight.evidence).map(([key, value]) => <div key={key}><dt>{key.replace(/([A-Z])/g, " $1").replace(/^./, letter => letter.toUpperCase())}</dt><dd>{typeof value === "number" ? value.toLocaleString("en-IN") : value}</dd></div>)}</dl></details>
          {insight.actionId && <button className="insight-action" disabled={busy} onClick={() => insight.actionId === "check_network" ? setNetworkTip(value => !value) : startCampaign(insight.actionId === "winback" ? "lapsed" : "quiet_hours")}>{insight.actionId === "winback" ? `Win back ${insight.evidence.regulars} regulars` : insight.actionId === "happy_hour" ? "Draft happy-hour offer" : "Check connectivity"} <ArrowRight size={15} /></button>}
        </article>;
      })}
      </div></section>
      <section className="section"><div className="section-title"><div><h2><BarChart3 size={21} /> Business performance</h2><p>Payment and customer trends</p></div></div>
      {errors.summary && <p role="alert" className="error">{errors.summary}</p>}
      {summary ? <>
        <div className="kpi-grid">
          <article className="card kpi"><span>Today</span><strong>{inr(summary.today.revenue)}</strong><small>Snapshot ends yesterday · {inr(summary.yesterday.revenue)}</small></article>
          <article className="card kpi"><span>Last 7 days</span><strong>{inr(summary.week.revenue)}</strong><small>{summary.week.transactions} payments {summary.week.growthPct !== null && `· ${pct(summary.week.growthPct)} vs prior week`}</small></article>
          <article className="card kpi"><span>Average ticket</span><strong>{inr(summary.week.averageTicket)}</strong><small>{pct(summary.failureRate)} failure rate · 14 days</small></article>
        </div>
        <div className="chart-grid"><RevenueChart series={summary.revenueSeries} /><HourHeatmap grid={summary.hourHeatmap} /><CustomerMix mix={summary.customerMix} />
        {peer && <section className="card chart-card"><div className="section-title"><div><h2>Afternoon peer benchmark</h2><p>Simulated cohort within 3 km · 2–5 pm</p></div><span className="pill">Simulated</span></div>
          <div className="benchmark">{[["Your shop", peer.evidence.merchantRevenue], ["Peer median", peer.evidence.peerRevenue]].map(([name, value]) => <div key={name}><span>{name}</span><strong>{inr(Number(value))}</strong><progress max={Number(peer.evidence.peerRevenue)} value={Number(value)} aria-label={String(name)} /></div>)}</div>
        </section>}</div>
      </> : !errors.summary && <div className="card skeleton" aria-label="Loading business performance" />}
      {(errors.summary || errors.radar) && <button className="secondary" onClick={() => { setErrors({}); setRetry(value => value + 1); }}>Retry dashboard</button>}
      </section>
      <footer><span><i className={health?.ok ? "status online" : "status"} />{health?.ok ? "Service online" : "Health unavailable"}</span><label><input type="checkbox" checked={demo ?? true} onChange={toggleDemo} /> Demo mode</label><span><CircleHelp size={14} /> Synthetic data · simulated delivery</span></footer>
    </main>
    <button className="primary ask" onClick={() => setCopilot(true)}><MessageCircle size={19} /> Ask Saathi</button>
    {copilot && <CopilotPanel demo={demo ?? true} onClose={() => setCopilot(false)} onDraft={value => { setCopilot(false); setResult(null); setDraft(value); }} />}
    {draft && <CampaignModal key={draft.draftId} draft={draft} result={result} onClose={() => setDraft(undefined)} onApproved={value => { setResult(value); setApproved(old => ({ ...old, [value.campaignId]: value.projected.revenueInr })); }} />}
  </>;
}
