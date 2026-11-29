import { approveCampaign, approveSchema } from "@/lib/campaign";
import { body, error, query, rateLimit } from "@/lib/guard";

export async function POST(request: Request) {
  if (!rateLimit(request, "approve")) return error("Too many requests", 429);
  const input = await body(request, approveSchema);
  if (!input || !query(request, [])) return error("Invalid approval request", 400);
  const result = approveCampaign(input);
  return result ? Response.json(result) : error("Draft expired or invalid. Create a fresh draft and retain the STOP line.", 400);
}
