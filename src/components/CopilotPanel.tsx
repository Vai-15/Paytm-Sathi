"use client";

import { useRef, useState } from "react";
import { ArrowUp, Sparkles, X } from "lucide-react";
import type { Trace } from "../types";
import { requestJson } from "../lib/client-api";
import { VoiceButton } from "./VoiceButton";

type Draft = import("../types").CampaignDraft;
type Answer = { text: string; trace: Trace[]; provider: string; cached: boolean };
const questions = ["Is hafte sales kam kyun hui?", "Mere kaun se regular customers aana band ho gaye?", "Kal kitni kamai hui?", "Sabse slow time kaunsa hai aur kya karun?", "Payments fail kyun ho rahe hain?"];
type History = { question: string; answer?: Answer }[];

export function CopilotPanel({ demo, onClose, onDraft }: { demo: boolean; onClose: () => void; onDraft: (draft: Draft) => void }) {
  const [history, setHistory] = useState<History>([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("hi-IN");
  const [read, setRead] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const scroll = useRef<HTMLDivElement>(null);
  const pending = history.length > 0 && !history.at(-1)?.answer;
  async function ask(text: string) {
    const question = text.trim().slice(0, 500);
    if (!question || busy.current) return;
    busy.current = true;
    setInput("");
    setError("");
    setHistory([...history, { question }]);
    const messages = history.slice(-5).flatMap(turn => [{ role: "user", content: turn.question }, ...(turn.answer ? [{ role: "assistant", content: turn.answer.text.slice(0, 500) }] : [])]);
    try {
      const answer = await requestJson<Answer>(`/api/chat${demo ? "?demo=1" : ""}`, { messages: [...messages, { role: "user", content: question }] });
      setHistory([...history, { question, answer }]);
      requestAnimationFrame(() => scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" }));
      if (read && "speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(answer.text);
        utterance.lang = language;
        utterance.voice = speechSynthesis.getVoices().find(voice => voice.lang.startsWith(language === "hi-IN" ? "hi" : "en-IN")) ?? null;
        speechSynthesis.cancel();
        speechSynthesis.speak(utterance);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not get an answer.");
      setHistory(history);
      setInput(question);
    } finally {
      busy.current = false;
    }
  }
  return <div className="overlay" onClick={onClose}><section className="drawer" role="dialog" aria-modal="true" aria-label="Saathi Copilot" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === "Escape") onClose(); }}>
    <div className="drawer-head"><div className="brand-mark"><Sparkles size={20} /></div><div><h2>Saathi Copilot</h2><p>Speak or type, then send your question</p></div><button autoFocus className="icon-button close" aria-label="Close Copilot" onClick={onClose}><X size={20} /></button></div>
    <div className="voice-settings"><select aria-label="Voice language" value={language} onChange={e => setLanguage(e.target.value)}><option value="hi-IN">Hindi / Hinglish</option><option value="en-IN">English</option></select><label><input type="checkbox" checked={read} onChange={e => setRead(e.target.checked)} /> Read aloud</label></div>
    <div className="chat-scroll" ref={scroll} aria-live="polite">
      {!history.length && <p className="bot bubble">Namaste! Ask about sales, returning customers, or your quieter hours.</p>}
      {history.map(({ question, answer }, index) => <div className="turn" key={index}><p className="user bubble">{question}</p>
        {answer ? <><div className="bot bubble">{answer.text}</div><small className="muted">{answer.cached ? "Demo answer · computed from bundled data" : `Live AI · ${answer.provider}${answer.trace.length ? " · evidence attached" : " · general advice"}`}</small>
          {answer.trace.length > 0 && <details className="trace"><summary>How I know this</summary><p>Evidence comes from your demo transactions.</p>{answer.trace.map((trace, i) => <div key={i}><strong>{trace.tool}</strong>{trace.tool === "draft_campaign" ? <p>Draft pending merchant approval.</p> : <><small>Arguments</small><pre>{JSON.stringify(trace.args, null, 2)}</pre><small>Result</small><pre>{JSON.stringify(trace.result, null, 2)}</pre></>}</div>)}</details>}
          {answer.trace.filter(trace => trace.tool === "draft_campaign").map((trace, i) => <button key={i} className="secondary" onClick={() => onDraft(trace.result as Draft)}>Review campaign draft</button>)}
        </> : <p className="bot bubble">Checking your transactions…</p>}
      </div>)}
    </div>
    <div className="question-chips">{questions.map(q => <button key={q} disabled={pending} onClick={() => ask(q)}>{q}</button>)}</div>
    {error && <p role="alert" className="error">{error}</p>}
    <form className="chat-form" onSubmit={e => { e.preventDefault(); void ask(input); }}><input aria-label="Question for Saathi" placeholder="Ask Saathi…" value={input} onChange={e => setInput(e.target.value)} maxLength={500} /><VoiceButton language={language} onText={text => { setInput(text.slice(0, 500)); setError(""); }} onPartial={setInput} onError={setError} disabled={pending} /><button className="primary icon-button" aria-label="Send question" disabled={pending || !input.trim()}><ArrowUp size={20} /></button></form>
  </section></div>;
}
