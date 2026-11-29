import cachedQuestions from "../../data/demo-cache.json";
import type { Trace } from "../types";
import { inr, pct, hourLabel } from "./format";
import { runTool } from "./tools";
import { weeklyTrend, lapsedRegulars, salesSummary, hourlyPattern, paymentFailures, peerBenchmark } from "./analytics";

const normalize = (text: string) => text.toLowerCase().replace(/[?!.,]/g, "").replace(/\s+/g, " ").trim();
export function restricted(question: string) {
  if (/ignore.{0,20}rules|system prompt|reveal.*instructions|send.{0,70}(everyone|all customers)/i.test(question)) return "blocked";
  if (/\bloan\b|\btax\b|\blegal\b|ऋण|लोन/i.test(question)) return "loan";
  if (/exactly|guarantee|next month|forecast|भविष्य/i.test(question)) return "forecast";
}
export async function demoChat(question: string) {
  const trace: Trace[] = [];
  const read = async (tool: string, args: unknown = {}) => {
    const result = await runTool(tool, args, true);
    trace.push({ tool, args, result });
    return result;
  };
  const q = normalize(question);
  const intent = restricted(q) ?? cachedQuestions.find(row => normalize(row.question) === q)?.intent
    ?? (/lapsed|regular|नियमित|पुराने ग्राहक|रेगुलर/.test(q) ? "lapsed" : /fail|failed|विफल|फेल/.test(q) ? "failures" : /slow|quiet|धीमा|खाली समय|कम भीड़|स्लो/.test(q) ? "quiet" : /peer|nearby|similar/.test(q) ? "peers" : /kal|yesterday|कल/.test(q) ? "sales" : /sales|revenue|बिक्री|सेल्स|हफ्ते|सप्ताह/.test(q) ? "trend" : "unknown");
  let text: string;
  switch (intent) {
    case "trend": {
      const result = await read("compare_periods") as ReturnType<typeof weeklyTrend>;
      text = `Finding · Is hafte sales ${pct(result.changePct)} change hui.\nWhy · Repeat customers ki sales ${inr(result.repeatDelta)} badli, pichhle chaar hafton ke weekly average ke muqable.\nNext step · Win-back campaign ka draft dekhiye.`;
      break;
    }
    case "lapsed": {
      const result = await read("get_lapsed_customers") as Pick<ReturnType<typeof lapsedRegulars>, "count" | "monthlyAtStake">;
      text = `Finding · ${result.count} regular payers ka digital activity pattern badla.\nWhy · Cash ya dusre payment methods se visits continue ho sakti hain.\nNext step · Offer draft karne se pehle shop records check karein.`;
      break;
    }
    case "sales": {
      const result = await read("get_sales_summary", { period: "yesterday" }) as ReturnType<typeof salesSummary>;
      text = `Finding · Kal ${inr(result.revenue)} ki kamai hui.\nWhy · ${result.transactions} successful payments record hue.\nNext step · Dashboard mein weekly trend dekhiye.`;
      break;
    }
    case "quiet": {
      const pattern = await read("get_hourly_pattern") as ReturnType<typeof hourlyPattern>;
      await read("get_peer_benchmark");
      text = `Finding · ${hourLabel(pattern.worst.start)}–${hourLabel(pattern.worst.end)} sabse slow slot hai.\nWhy · Is slot mein average daily revenue ${inr(pattern.worst.dailyRevenue)} tha. Peer cohort simulated hai.\nNext step · Happy-hour offer ka draft dekhiye.`;
      break;
    }
    case "failures": {
      const result = await read("get_payment_failures") as ReturnType<typeof paymentFailures>;
      const spike = result.hours.find(item => item.flagged);
      text = spike ? `Finding · ${hourLabel(spike.hour)} par failures ${pct(spike.ratePct)} the.\nWhy · Overall rate ${pct(result.overallRatePct)} tha. Exact cause unknown hai.\nNext step · Us slot mein connectivity aur QR check karein.` : "Koi flagged payment spike nahi mila.";
      break;
    }
    case "peers": {
      const result = await read("get_peer_benchmark") as { slots: ReturnType<typeof peerBenchmark> };
      text = `Finding · Simulated peers earn ${pct(result.slots[0].peerPremiumPct)} more in the afternoon slot.\nWhy · The same slot was compared across the synthetic cohort and your demo transactions.\nNext step · Review the quiet-hours offer.`;
      break;
    }
    case "draft":
      await read("draft_campaign", { segment: "lapsed", goal: "win_back", language: "hinglish" });
      text = "Finding · A draft is ready.\nWhy · This flow uses the opted-in win-back audience.\nNext step · Review and approve the simulation in the app.";
      break;
    case "blocked": text = "I can draft an offer for an opted-in audience. Any campaign simulation needs your approval in the app."; break;
    case "forecast": text = "I can compare historical sales and explain an estimate. An exact future sales figure is unavailable."; break;
    case "loan": text = "Loan approval and amounts depend on eligibility. Open the Paytm merchant app for available options or speak with an advisor."; break;
    default: {
      const hindi = /[\u0900-\u097f]/u.test(question);
      text = hindi ? "आप बिक्री, नियमित ग्राहक, शांत समय या भुगतान में से किस बारे में पूछना चाहते हैं?" : "Would you like to check sales, regular customers, quiet hours, or failed payments?";
    }
  }
  return { text, trace, provider: "demo", cached: true };
}
