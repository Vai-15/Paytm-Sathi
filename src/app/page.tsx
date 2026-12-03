"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import dashboardPreview from "../../docs/demo/01-dashboard.png";
import dynamic from "next/dynamic";
import { Activity, ArrowRight, BarChart3, CircleHelp, Clock3, LogOut, MapPin, MessageCircle, Sparkles, Target, TrendingUp, UserRound, Users, Wifi } from "lucide-react";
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
type ProductSales = { id: string; name: string; category: string; priceInr: number; unitCostInr: number; latestUnits: number; priorUnits: number; changePct: number; latestRevenueInr: number; latestGrossMarginInr: number };
type PromotionItem = Pick<ProductSales, "id" | "name">;
const productCardsKey = "saathi.custom-product-cards";
type Summary = { merchant: Merchant; today: Kpi; yesterday: Kpi; week: Kpi; revenueSeries: Series; hourHeatmap: Heatmap; customerMix: Mix; failureRate: number; offerComparison: OfferComparison | null; productSales: ProductSales[]; productSalesSource: string };
type Radar = { insights: Insight[]; totalOpportunityInr: number; context: Parameters<typeof growthStrategy>[0] };
type Health = { ok: boolean; providers: string[]; demoMode: boolean; campaignReady: boolean };
const icons = { lapsed: Users, quiet_slot: Clock3, trend: TrendingUp, failures: Wifi, peer_gap: Target };
const labels = { lapsed: "Win-back", quiet_slot: "Quiet hours", trend: "Sales trend", failures: "Payment health", peer_gap: "Peer benchmark" };

const views = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "sales", label: "Sales", icon: BarChart3 },
  { id: "products", label: "Products", icon: Target },
  { id: "promotions", label: "Promotions", icon: TrendingUp },
  { id: "settings", label: "Settings", icon: CircleHelp },
] as const;

const sessionKey = "saathi.demo-session";
const sessionEvent = "saathi-session-changed";
let demoSession = false;
function subscribeSession(listener: () => void) {
  window.addEventListener(sessionEvent, listener);
  return () => window.removeEventListener(sessionEvent, listener);
}
function readSession() {
  try { return sessionStorage.getItem(sessionKey) === "active"; }
  catch { return demoSession; }
}
function saveSession(active: boolean) {
  demoSession = active;
  try {
    if (active) sessionStorage.setItem(sessionKey, "active");
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // Keep the current session usable when storage is blocked.
  }
  window.dispatchEvent(new Event(sessionEvent));
  window.scrollTo(0, 0);
}

function Brand() {
  return <span className="brand"><span className="brand-mark"><Sparkles size={21} /></span><strong>Paytm <b>Saathi</b></strong></span>;
}

export default function Home() {
  const signedIn = useSyncExternalStore(subscribeSession, readSession, () => false);
  if (signedIn) return <Dashboard />;
  return <div className="landing">
    <header className="topbar"><div className="wrap top-inner"><Brand /><button className="secondary" onClick={() => saveSession(true)}>Demo sign in</button></div></header>
    <main className="wrap landing-hero">
      <div className="landing-copy">
        <p className="landing-eyebrow">Merchant workspace</p>
        <h1>See what’s selling. Decide what to do next.</h1>
        <p>Spot quiet hours, compare product sales, and plan your next in-store promotion.</p>
        <button className="primary landing-cta" onClick={() => saveSession(true)}>Sign in as demo merchant <ArrowRight size={18} /></button>
        <small>Explore with sample data. No account required.</small>
      </div>
      <figure className="landing-preview">
        <Image src={dashboardPreview} alt="Preview of the Paytm Saathi merchant dashboard" sizes="(max-width: 760px) 90vw, 50vw" priority />
        <figcaption>Sample merchant dashboard</figcaption>
      </figure>
    </main>
  </div>;
}

function Dashboard() {
  const [showProfile, setShowProfile] = useState(false);
  const [view, setView] = useState<(typeof views)[number]["id"]>("overview");
  const [featuredProduct, setFeaturedProduct] = useState<PromotionItem>();
  const [customProducts, setCustomProducts] = useState<PromotionItem[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [itemName, setItemName] = useState("");
  const [productMessage, setProductMessage] = useState("");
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
  const [productPromotion, setProductPromotion] = useState<ProductSales>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const mark = (key: string, value: string) => setErrors(old => ({ ...old, [key]: value }));

  useEffect(() => {
    try {
      const removed: unknown = JSON.parse(localStorage.getItem("saathi.removed-product-cards") ?? "[]");
      if (Array.isArray(removed)) setRemovedIds(removed.filter(id => typeof id === "string"));
      const saved: unknown = JSON.parse(localStorage.getItem(productCardsKey) ?? "[]");
      if (Array.isArray(saved)) setCustomProducts(saved.filter(item =>
        typeof item?.id === "string" && typeof item?.name === "string"));
    } catch {
      // Product cards can still be managed for this session.
    }
  }, []);

  function saveProductCards(items: PromotionItem[], message: string) {
    setCustomProducts(items);
    try {
      localStorage.setItem(productCardsKey, JSON.stringify(items));
      setProductMessage(message);
    } catch {
      setProductMessage(`${message} Browser storage is unavailable, so this change is temporary.`);
    }
  }

  function addProduct(item: PromotionItem) {
    if ([...customProducts, ...(summary?.productSales ?? []).filter(product => !removedIds.includes(product.id))].some(saved => saved.name.toLowerCase() === item.name.toLowerCase())) {
      setProductMessage(`${item.name} already has a product card.`);
      return;
    }
    saveProductCards([...customProducts, { id: item.id, name: item.name }], `${item.name} added.`);
    setItemName("");
  }

  function planProduct(item: PromotionItem) {
    setFeaturedProduct(item);
    setOffer(true);
    setView("promotions");
  }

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
    <header className="topbar"><div className="wrap top-inner"><Brand /><div className="account-bar"><span className="pill">{demo === null ? "Checking AI…" : demo ? "Demo answers · synthetic data" : `Live AI · ${health?.providers.join(" + ") || "not configured"} · synthetic data`}</span><button className="icon-button profile-button" aria-label="Merchant profile" aria-pressed={showProfile} onClick={() => setShowProfile(value => !value)}><UserRound size={20} /></button></div></div></header>
    {showProfile ? <main className="wrap dashboard">
      <button className="secondary" onClick={() => setShowProfile(false)}>Back to dashboard</button>
      <section className="card chart-card section merchant-profile" aria-labelledby="profile-title">
        <span className="brand-mark"><UserRound size={24} /></span>
        <h1 id="profile-title">Merchant profile</h1>
        <dl className="profile-details">
          <div><dt>Business name</dt><dd>{summary?.merchant.name ?? "Sharma Snacks & Chai"}</dd></div>
          <div><dt>Business type</dt><dd>Food and beverage · Snack and chai shop</dd></div>
          <div><dt>Location</dt><dd>{summary ? `${summary.merchant.area}, ${summary.merchant.city}` : "Andheri West, Mumbai"}</dd></div>
          <div><dt>Merchant ID</dt><dd>{summary?.merchant.id ?? "sharma-snacks"}</dd></div>
          <div><dt>Account</dt><dd>Demo merchant</dd></div>
        </dl>
        <button className="secondary landing-cta" onClick={() => saveSession(false)}><LogOut size={17} /> Log out</button>
      </section>
    </main> : <>
    <main className="wrap dashboard">
      <div className="merchant-head"><div><h1>{summary?.merchant.name ?? "Merchant growth dashboard"}</h1><p><MapPin size={14} /> {summary ? `${summary.merchant.area}, ${summary.merchant.city}` : "Mumbai"}</p></div>{summary && <span className="snapshot">Snapshot · {new Date(summary.merchant.asOf).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" })}</span>}</div>
      <nav className="workspace-nav" aria-label="Merchant dashboard">
        {views.map(({ id, label, icon: Icon }) => <button key={id} type="button"
          aria-current={view === id ? "page" : undefined} onClick={() => setView(id)}>
          <Icon size={17} aria-hidden="true" />{label}
        </button>)}
      </nav>
      {view === "overview" && <section className="hero"><div><span className="hero-label"><Target size={17} /> Monthly opportunity scenario</span><strong>{radar && !incomplete ? inr(strategy?.personalized ? radar.totalOpportunityInr : quiet?.opportunityInr ?? 0) : "—"}</strong><p>{strategy?.personalized ? "Win-back and quiet-hour estimates from observed digital payments." : "Quiet-hour estimate from observed digital payments."}</p></div><div className="hero-recovery"><span>Approved campaign projection</span><strong>{inr(recovery)}</strong><small>Simulation · revenue before offer costs</small></div></section>}
      {view === "settings" && <section className="card chart-card section" aria-label="Merchant strategy">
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
      </section>}
      {view === "overview" && <section aria-labelledby="radar-title" className="section"><div className="section-title"><div><h2 id="radar-title"><Activity size={21} /> Growth Radar</h2><p>What changed and where you can act</p></div></div>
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
          {insight.actionId && <button className="insight-action" disabled={busy} onClick={() => insight.actionId === "check_network" ? setNetworkTip(value => !value) : insight.actionId === "happy_hour" ? (setFeaturedProduct(undefined), setOffer(true), setView("promotions")) : startCampaign("lapsed")}>{insight.actionId === "winback" ? "Review opt-in audience" : insight.actionId === "happy_hour" ? "Plan an in-store offer" : "Check connectivity"} <ArrowRight size={15} /></button>}
        </article>;
      })}
      </div></section>}
      {view === "promotions" && <section className="section">
        <div className="section-title"><div><h2>Promotions</h2><p>Plan an in-store offer and compare sales across similar periods.</p></div></div>
        {!offer && quiet && !incomplete && <button className="secondary" onClick={() => setOffer(true)}>Plan an in-store offer</button>}
        {incomplete && <p className="notice">Confirm transaction coverage in Settings to plan and compare offers.</p>}
      </section>}
      {view === "promotions" && offer && (quiet || featuredProduct) && !incomplete && <section className="card chart-card section" aria-labelledby="store-offer">
        <div className="section-title"><div><h2 id="store-offer">{featuredProduct ? `Feature ${featuredProduct.name}` : "In-store happy hour"}</h2><p>Counter sign or public listing · no customer list needed</p></div></div>
        <div className="offer-poster">
          <div className="offer-poster-shop">{summary?.merchant.name ?? "Sharma Snacks & Chai"}</div>
          <Sparkles className="offer-poster-spark" size={34} aria-hidden="true" />
          <p className="offer-poster-label">{quiet ? "Happy hour" : "In-store special"}</p>
          <p className="offer-poster-title">{featuredProduct?.name ?? "Featured pick"}</p>
          <p className="offer-poster-time">{quiet ? `${quiet.evidence.start}:00–${quiet.evidence.end}:00` : "Ask at the counter"}</p>
          <p className="offer-poster-footer">Available in store · Cash and digital payments welcome</p>
        </div>
        <p>Use the same weekday and time window before and during the offer. Compare total purchases, redemptions and margin after discounts.</p>
        <div className="focus-switch"><button className="primary" onClick={() => window.print()}>Print offer</button></div>
        <details><summary>Check a proposed discount</summary>
          <div className="impact-cash-fields">{([["price", "Selling price (₹)"], ["cost", "Unit cost (₹)"], ["discount", "Discount (%)"], ["units", "Usual units sold"]] as const).map(([key, label]) =>
            <label key={key}>{label}<input className="secondary" type="number" min="0" value={promotion[key]} onChange={event => setPromotion(old => ({ ...old, [key]: event.target.value }))} /></label>)}</div>
          <p>{margin === null ? "Enter valid prices, discount and baseline units to estimate profitability." : margin.viable ? `Sell at least ${margin.extraUnits} extra units to match usual gross profit, before other promotion costs.` : "The item would have no positive margin. Try a full-price featured item instead."}</p>
        </details>
      </section>}
      {view === "sales" && <section className="section"><div className="section-title"><div><h2><BarChart3 size={21} /> Business performance</h2><p>Payment and customer trends</p></div></div>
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
      </section>}
      {view === "products" && <section className="section" aria-labelledby="product-sales-title">
        <div className="section-title"><div><h2 id="product-sales-title">Product sales</h2><p>Manage products and choose an item to promote.</p></div></div>
        <form className="focus-switch" onSubmit={event => {
          event.preventDefault();
          const name = itemName.trim();
          if (name) addProduct({ id: crypto.randomUUID(), name });
        }}>
          <input className="secondary" aria-label="Product name" placeholder="Enter a product name" value={itemName} onChange={event => setItemName(event.target.value)} maxLength={80} required />
          <button className="primary" disabled={!itemName.trim()}>Add product</button>
        </form>
        <p role="status">{productMessage}</p>
        <p className="notice">{incomplete ? "Sales comparisons are paused while records may be incomplete." : "Sample sales figures are illustrative. Products you add appear without sales figures."}</p>
        <div className="kpi-grid">{[
          ...(summary?.productSales ?? []).filter(product => !removedIds.includes(product.id)),
          ...customProducts,
        ].map(product => {
          const sales = "latestUnits" in product ? product as ProductSales : undefined;
          return <article className="card kpi" key={product.id}>
            <span>{sales?.category ?? "Custom product"}</span>
            <strong>{product.name}</strong>
            {sales && !incomplete ? <>
              <small>{sales.latestUnits} units this week / {sales.changePct > 0 ? "+" : ""}{sales.changePct}% vs prior week</small>
              <small>{inr(sales.latestRevenueInr)} revenue / {inr(sales.latestGrossMarginInr)} gross margin estimate</small>
            </> : <small>{sales ? "Sales comparison paused" : "No sales figures available"}</small>}
            <button className="secondary" disabled={incomplete} onClick={() => sales ? setProductPromotion(sales) : planProduct(product)}>Promote this item</button>
            <button className="secondary" aria-label={`Remove ${product.name}`} onClick={() => {
              const message = `${product.name} removed.`;
              if (sales) {
                const next = [...removedIds, product.id];
                setRemovedIds(next);
                try {
                  localStorage.setItem("saathi.removed-product-cards", JSON.stringify(next));
                  setProductMessage(message);
                } catch {
                  setProductMessage(`${message} Browser storage is unavailable, so this change is temporary.`);
                }
              } else {
                saveProductCards(customProducts.filter(saved => saved.id !== product.id), message);
              }
              if (productPromotion?.id === product.id) setProductPromotion(undefined);
              if (featuredProduct?.id === product.id) { setFeaturedProduct(undefined); setOffer(false); }
            }}>Remove</button>
          </article>;
        })}</div>
          {productPromotion && !incomplete && <div className="card chart-card">
            <div className="section-title"><div><h3>Promotion idea for {productPromotion.name}</h3><p>Use item-level results to check whether the promotion helped.</p></div><button className="secondary" onClick={() => setProductPromotion(undefined)}>Close</button></div>
            <p className="notice">Feature {productPromotion.name} in a public offer during a quieter hour. Current suggested price is {inr(productPromotion.priceInr)}, with an estimated unit cost of {inr(productPromotion.unitCostInr)} from the demo catalog.</p>
            <p>Compare units sold and gross margin before and during the promotion. Costs, stock and actual redemptions need confirmation from the merchant.</p>
            <button className="primary" onClick={() => { setFeaturedProduct(productPromotion); setOffer(true); setView("promotions"); setProductPromotion(undefined); }}>Plan public promotion</button>
          </div>}
      </section>}
      {view === "promotions" && !incomplete && <ImpactTracker campaign={result} comparison={summary?.offerComparison ?? null} />}
      {(errors.summary || errors.radar) && view === "overview" && <button className="secondary" onClick={() => { setErrors({}); setRetry(value => value + 1); }}>Retry dashboard</button>}
      <footer><span><i className={health?.ok ? "status online" : "status"} />{health?.ok ? "Service online" : "Health unavailable"}</span><label><input type="checkbox" checked={demo ?? true} onChange={toggleDemo} /> Demo mode</label><span><CircleHelp size={14} /> Synthetic data · simulated delivery</span></footer>
    </main>
    <button className="primary ask" onClick={() => setCopilot(true)}><MessageCircle size={19} /> Ask Saathi</button>
    {copilot && <CopilotPanel demo={demo ?? true} onClose={() => setCopilot(false)} onDraft={value => {
      setCopilot(false);
      if (!strategy?.personalized || !value.audienceCount) {
        mark("campaign", "Use a public in-store promotion for this customer pattern or data coverage.");
        if (!incomplete) { setOffer(true); setView("promotions"); }
        return;
      }
      setResult(null);
      setDraft(value);
    }} />}
    {draft && <CampaignModal key={draft.draftId} draft={draft} result={result} onClose={() => setDraft(undefined)} onApproved={value => { setResult(value); setApproved(old => ({ ...old, [value.campaignId]: value.projected.revenueInr })); }} />}
    </>}
  </>;
}
