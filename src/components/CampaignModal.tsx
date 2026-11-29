"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { inr } from "../lib/format";
import { requestJson } from "../lib/client-api";
import type { CampaignDraft, CampaignResult } from "../types";

export function CampaignModal({ draft, result, onClose, onApproved }: { draft: CampaignDraft; result: CampaignResult | null; onClose: () => void; onApproved: (result: CampaignResult) => void }) {
  const [index, setIndex] = useState(0);
  const [copies, setCopies] = useState(draft.variants.map(v => v.text));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!result) return;
    const start = performance.now();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame: number;
    function animate(time: number) {
      const value = reduceMotion ? 1 : Math.min(1, (time - start) / 6000);
      setProgress(value);
      if (value < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [result]);

  async function approve() {
    setBusy(true);
    setError("");
    try {
      onApproved(await requestJson<CampaignResult>("/api/campaign/approve", { draftId: draft.draftId, variantIndex: index, text: copies[index] }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="overlay centered" onClick={onClose}><section role="dialog" aria-modal="true" aria-label="Campaign simulation" className="modal card" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === "Escape") onClose(); }}>
    <div className="section-title"><div><span className="pill">Simulation</span><h2>{result ? "Campaign approved" : "Review campaign"}</h2><p>{draft.audienceCount} opted-in customers · {draft.assumption}</p></div><button autoFocus className="icon-button" aria-label="Close campaign" onClick={onClose}><X size={20} /></button></div>
    <p className="notice">{draft.excluded} excluded because marketing opt-in is missing. Eligibility is checked again on approval. Use the in-store offer for walk-ins or customers without opt-in.</p>
    {result ? <>
      <div className="success-box"><CheckCircle2 size={19} /><span>Projected recovery <strong>{inr(result.projected.revenueInr)}</strong></span></div>
      <div className="campaign-counts">{Object.entries({ Sent: result.sent, Delivered: result.delivered, Opened: result.opened, Redeemed: result.projected.redeemed }).map(([label, count]) => <div key={label}><strong>{Math.round(count * progress)}</strong><small>{label}</small></div>)}</div>
      <p className="muted">{result.holdout} customers in the 10% holdout. A real pilot would compare revenue against this group.</p>
    </> : <>
      <div className="variant-tabs" aria-label="Message variants">{draft.variants.map((variant, i) => <button aria-pressed={i === index} className={i === index ? "selected" : ""} onClick={() => setIndex(i)} key={variant.label}>{variant.label}</button>)}</div>
      <div className="whatsapp"><small>WhatsApp-style preview</small><p>{copies[index]}</p></div>
      <label className="edit-label">Edit message<textarea maxLength={280} rows={4} value={copies[index]} onChange={e => { const updated = [...copies]; updated[index] = e.target.value; setCopies(updated); }} /></label>
      <p className="muted">Only opted-in customers are included. Keep “Reply STOP to opt out” at the end.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy || !draft.audienceCount || !copies[index].trim().endsWith("Reply STOP to opt out")} onClick={approve}>{busy ? "Approving…" : "Approve simulation"}</button>
    </>}
  </section></div>;
}
