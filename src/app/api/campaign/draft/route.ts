import { campaignReady, draftCampaign, draftSchema } from "@/lib/campaign";
import { body, error, query, rateLimit } from "@/lib/guard";

export async function POST(request: Request) {
  if (!rateLimit(request, "draft")) return error("Too many requests", 429);
  const params = query(request, ["demo"]);
  const input = await body(request, draftSchema);
  if (!input || !params || (params.demo !== undefined && params.demo !== "1")) return error("Invalid campaign request", 400);
  if (!campaignReady()) return error("Campaign simulation needs server configuration", 503);
  try {
    return Response.json(await draftCampaign(input, Boolean(params.demo)));
  } catch {
    return error("Campaign draft unavailable", 503);
  }
}
