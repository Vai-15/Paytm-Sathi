"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; resultIndex: number }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export function VoiceButton({ language, onText, onPartial, onError, disabled }: { language: string; onText: (text: string) => void; onPartial: (text: string) => void; onError: (message: string) => void; disabled: boolean }) {
  const [listening, setListening] = useState(false);
  const active = useRef<Recognition | null>(null);
  useEffect(() => () => {
    const recognition = active.current;
    if (!recognition) return;
    recognition.onend = recognition.onerror = recognition.onresult = null;
    recognition.abort();
    active.current = null;
  }, []);
  return <button type="button" className="icon-button" aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your question"} disabled={disabled && !listening} onClick={() => {
    if (active.current) {
      active.current.stop();
      return;
    }
    const browser = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Constructor || !window.isSecureContext) {
      onError("Open Saathi in Chrome at localhost or on HTTPS for microphone input. You can also type your question here.");
      return;
    }
    onError("");
    try {
      const recognition = new Constructor();
      active.current = recognition;
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.onresult = event => {
        const result = event.results[event.resultIndex];
        if (result.isFinal) onText(result[0].transcript);
        else onPartial(result[0].transcript);
      };
      recognition.onerror = ({ error }) => {
        const messages: Record<string, string> = {
          "not-allowed": "Allow microphone access for this site in Chrome, then try again.",
          "service-not-allowed": "Speech recognition is blocked here. Open Saathi in Chrome and allow the microphone.",
          "audio-capture": "No microphone was available. Check your device input and try again.",
          "network": "The browser speech service could not connect. Retry online or type your question.",
          "no-speech": "No speech detected. Tap the mic and speak after listening starts.",
        };
        if (error !== "aborted") onError(messages[error] ?? "Speech recognition failed. Try again or type your question.");
      };
      recognition.onend = () => { active.current = null; setListening(false); };
      recognition.start();
      setListening(true);
    } catch {
      active.current = null;
      setListening(false);
      onError("Could not start the microphone. Check browser permission and try again.");
    }
  }}><Mic size={19} /></button>;
}
