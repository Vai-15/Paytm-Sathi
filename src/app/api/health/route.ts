import { campaignReady } from "@/lib/campaign";
import { error, query, rateLimit } from "@/lib/guard";
import { offline, providerNames } from "@/lib/llm";

export function GET(request: Request) {
  if (!rateLimit(request, "health", 60)) return error("Too many requests", 429);
  if (!query(request, [])) return error("Unexpected query parameter", 400);
  return Response.json({ ok: true, providers: providerNames(), demoMode: offline() || !providerNames().length, campaignReady: campaignReady() });
}
