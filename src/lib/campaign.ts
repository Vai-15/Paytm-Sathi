import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { lapsedRegulars, success, hourOf } from "./analytics";
import { customerById, merchant, transactions } from "./data";
import { addDays } from "./format";
import { audit, sanitize } from "./guard";
import { generateJson } from "./llm";
import { campaignPrompt } from "./prompts";

export const draftSchema = z.strictObject({ segment: z.enum(["lapsed", "quiet_hours"]), goal: z.enum(["win_back", "happy_hour"]), language: z.enum(["hi", "hinglish", "en"]) }).refine(v => (v.segment === "lapsed") === (v.goal === "win_back"));
export const approveSchema = z.strictObject({ draftId: z.string().max(400).regex(/^[\w-]+\.[\w-]{43}$/), variantIndex: z.number().int().min(0).max(2), text: z.string().trim().min(1).max(280) });
type DraftInput = z.infer<typeof draftSchema>;
const stop = "Reply STOP to opt out";
const local = globalThis as typeof globalThis & { saathiCampaignKey?: string };
const key = () => process.env.CAMPAIGN_SIGNING_KEY || (local.saathiCampaignKey ??= randomBytes(32).toString("hex"));
const labels = ["Friendly", "Offer-first", "Short"] as const;
const payloadSchema = z.strictObject({ segment: z.enum(["lapsed", "quiet_hours"]), nonce: z.string().length(24), exp: z.number().int() });
const variantSchema = z.strictObject({ variants: z.array(z.strictObject({ label: z.enum(labels), text: z.string().max(280) })).length(3) });
const sign = (value: string) => createHmac("sha256", key()).update(value).digest();
export const campaignReady = () => !process.env.VERCEL || Boolean(process.env.CAMPAIGN_SIGNING_KEY);

function audience(segment: DraftInput["segment"]) {
  const rows = lapsedRegulars(transactions, merchant.asOf).rows;
  const members = segment === "lapsed" ? rows : [...new Set(success(transactions).filter(t => hourOf(t) >= 14 && hourOf(t) < 17).map(t => t.payerId))].map(id => ({ id, monthlySpend: 105 }));
  const eligible = members.filter(row => customerById.get(row.id)?.consent === true);
  return { eligible, excluded: members.length - eligible.length };
}

export async function draftCampaign(input: DraftInput, demo = false) {
  if (!campaignReady()) throw new Error("Campaign signing key required");
  const { segment, language } = input;
  const { eligible, excluded } = audience(segment);
  const expiry = addDays(merchant.asOf, 7);
  const offer = "Ask about our featured snack";
  const timing = segment === "quiet_hours" ? "2–5 pm" : "on your next visit";
  const lines = {
    en: [`We'd love to see you again. Enjoy ${offer} ${timing}`, `${offer} ${timing}. Come by when you can`, `${offer} ${timing}`],
    hinglish: [`Phir milte hain! Featured snack ke baare mein poochhiye ${timing}`, `Hamari featured snack dekhiye ${timing}. Aaiye jab time mile`, `Featured snack dekhiye ${timing}`],
    hi: [`फिर आइए! ${timing} खास नाश्ते के बारे में पूछिए`, `खास नाश्ता देखिए ${timing}। आपका स्वागत है`, `खास नाश्ता देखिए ${timing}`],
  };
  let variants: z.infer<typeof variantSchema>["variants"] = labels.map((label, i) => ({ label, text: `${merchant.name}: ${lines[language][i]}. Valid through ${expiry}. ${stop}` }));
  if (!demo) {
    try {
      variants = await generateJson(campaignPrompt, { shop: merchant.name, segment, language, offer, timing, expiry }, 4000, value => {
        const result = variantSchema.parse(value).variants;
        if (result.some((v, i) => v.label !== labels[i] || !v.text.startsWith(merchant.name) || !v.text.endsWith(stop) || !v.text.includes(expiry) || /%|discount|छूट/i.test(v.text))) throw new Error("Invalid campaign copy");
        return result;
      });
    } catch {
      // The deterministic variants use the same offer and expiry.
    }
  }
  const payload = Buffer.from(JSON.stringify({ segment, nonce: randomBytes(12).toString("hex"), exp: Date.now() + 30 * 60_000 })).toString("base64url");
  return { draftId: `${payload}.${sign(payload).toString("base64url")}`, audienceCount: eligible.length, excluded, variants, status: "pending_approval" as const, assumption: segment === "lapsed" ? "Scenario assumes 20% incremental response at historical digital spend." : "20% redeem one projected ₹105 visit.", expiresAt: expiry };
}

export function approveCampaign(input: z.infer<typeof approveSchema>) {
  const [payload, signature, extra] = input.draftId.split(".");
  if (!payload || !signature || extra || !campaignReady()) return null;
  const supplied = Buffer.from(signature, "base64url");
  const expected = sign(payload);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  let parsed: z.infer<typeof payloadSchema>;
  try {
    parsed = payloadSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  } catch {
    return null;
  }
  if (parsed.exp < Date.now()) return null;
  if (!sanitize(input.text).endsWith(stop)) return null;
  const { eligible } = audience(parsed.segment);
  if (!eligible.length) return null;
  const rows = eligible.map(row => ({ ...row, order: sign(`${parsed.nonce}:${row.id}`).toString("hex") })).sort((a, b) => a.order.localeCompare(b.order));
  const holdout = Math.round(rows.length * .1);
  const contacted = rows.slice(holdout);
  const sent = contacted.length;
  const projected = { redeemed: Math.round(sent * .2), revenueInr: Math.round(contacted.reduce((sum, row) => sum + row.monthlySpend, 0) * .2) };
  audit({ action: "campaign_approved", id: parsed.nonce, segment: parsed.segment, variantIndex: input.variantIndex, sent, holdout, simulated: true });
  return { campaignId: parsed.nonce, status: "approved" as const, sent, delivered: Math.round(sent * .94), opened: Math.round(sent * .65), holdout, projected, simulated: true as const };
}
