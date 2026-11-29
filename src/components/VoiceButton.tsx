"use client";

import { useState } from "react";
import { Mic } from "lucide-react";

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; resultIndex: number }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
};
export function VoiceButton({ language, onText, onPartial, onError, disabled }: { language: string; onText: (text: string) => void; onPartial: (text: string) => void; onError: () => void; disabled: boolean }) {
  const [listening, setListening] = useState(false);
  const browser = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  if (!Constructor) return null;
  return <button type="button" className="icon-button" aria-label={listening ? "Listening" : "Speak your question"} disabled={disabled || listening} onClick={() => {
    try {
      const recognition = new Constructor();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.onresult = event => {
        const result = event.results[event.resultIndex];
        if (result.isFinal) onText(result[0].transcript);
        else onPartial(result[0].transcript);
      };
      recognition.onerror = () => { onError(); setListening(false); };
      recognition.onend = () => setListening(false);
      recognition.start();
      setListening(true);
    } catch {
      onError();
    }
  }}><Mic size={19} /></button>;
}
