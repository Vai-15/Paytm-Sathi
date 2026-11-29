export type Txn = {
  id: string;
  ts: string;
  amount: number;
  payerId: string;
  method: "SOUNDBOX_QR" | "UPI_QR" | "CARD";
  status: "SUCCESS" | "FAILED";
};

export type Customer = { id: string; label: string; consent: boolean };
export type Merchant = { id: string; name: string; area: string; city: string; openHour: number; closeHour: number; asOf: string };
export type Peer = { slot: string; peerMedianDailyRevenue: number };
export type Insight = {
  id: string;
  kind: "trend" | "quiet_slot" | "lapsed" | "failures" | "peer_gap";
  severity: "info" | "warn" | "good";
  confidence: "high" | "medium" | "low";
  headline: string;
  why: string;
  evidence: Record<string, number | string>;
  opportunityInr: number;
  assumption: string;
  horizon: "week" | "month" | "14 days";
  actionId?: "winback" | "happy_hour" | "check_network";
};
export type Trace = { tool: string; args: unknown; result: unknown };
export type Period = "today" | "yesterday" | "last_7d" | "last_30d";
export type CampaignDraft = {
  draftId: string;
  audienceCount: number;
  excluded: number;
  variants: { label: string; text: string }[];
  assumption: string;
};
export type CampaignResult = {
  campaignId: string;
  sent: number;
  delivered: number;
  opened: number;
  holdout: number;
  projected: { redeemed: number; revenueInr: number };
  simulated: true;
};
