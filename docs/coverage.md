# Implementation coverage

| PDF sections | Deliverable |
| --- | --- |
| 1–4 | Merchant persona and growth workflow in the dashboard and pitch. Must-have features implemented. Voice and peer benchmark selected as the two optional demo enhancements. Approval projections appear in the campaign and dashboard. |
| 5–6 | Single Next.js deploy with bundled JSON, deterministic TypeScript analytics, provider adapters, and the architecture diagram in the README. |
| 7 | 700 synthetic profiles, 90 completed India calendar days, 3,861 attempts in the checked-in snapshot. All four planted signals are checked by `npm run check`. |
| 8–9 | Eight validated tools, provider fallback, offline answer templates, all six HTTP endpoints, typed data, and environment examples. |
| 10–11 | Implementation follows seed, analytics, API, dashboard, chat, campaign and verification. Brief, staged prompts and original time boxes remain available in the source PDF. |
| 12–13 | Responsive dashboard, chart suite, voice, evidence, consent, approval simulation, audit events and request validation. |
| 14 | Local production and Vercel paths in the README. Hosted verification and device backup capture are event tasks. |
| 15–18 | Economics, competitor positioning, pitch, Q&A, rubric map, risk register and final checklist in the docs. |

## Decisions made during implementation

- The seed prioritizes the 3,800-row budget and four planted signals. The implied aggregate volume from all 120 regulars visiting two to four times per week would exceed the row budget before adding occasional customers. The regular cohorts use different cadences, and weaker recent regular spend helps create the weekly dip.
- Use the snapshot date to evaluate historical windows in India, so yesterday and the scripted stories stay coherent between seed runs.
- Use signed, expiring drafts so separate Vercel route instances can run draft and approval. The simulated holdout is randomized by the draft nonce and repeatable for a retry.
- Present consistent time horizons in the top-line figure and identify overlapping estimates in the evidence. Current campaign projections are gross revenue before discount and messaging costs.
- Set the default to Gemini 3.5 Flash-Lite after checking the documented deprecation and free tier. [Google AI Studio deprecations](https://aistudio.google.com/docs/deprecations#gemini-2.5-flash-models), [pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite).

## Production roadmap

1. Paytm merchant login and scoped, read-only settlement feed. Partition transactions by merchant and date.
2. Consent and deletion workflow, per-merchant authorization, durable audit and abuse controls, and a privacy review before introducing real customer data.
3. Soundbox voice and Paytm for Business as channels. WhatsApp Business template approval, delivery, opt-outs and idempotent campaign scheduling.
4. A real randomized pilot. Track incremental revenue per eligible customer and net margin after offer costs, opt-outs and time to act.
5. Marathi and Hindi evals, per-merchant memory, event-stream or nightly insight jobs, cached narrations, feature storage and task-specific models.
6. Seasonal cash-flow estimates, lending readiness with consent, inventory, supplier suggestions and GST summaries.

### Data relationships

```mermaid
erDiagram
  MERCHANT ||--o{ CUSTOMER : owns
  MERCHANT ||--o{ TRANSACTION : receives
  CUSTOMER ||--o{ TRANSACTION : makes
  MERCHANT ||--o{ INSIGHT : receives
  INSIGHT o|--o{ CAMPAIGN : motivates
  CAMPAIGN ||--o{ CAMPAIGN_RECIPIENT : assigns
  CUSTOMER ||--o{ CAMPAIGN_RECIPIENT : joins
  MERCHANT ||--o{ AUDIT_EVENT : records
```

Postgres roadmap tables mirror the diagram. Store consent and scope on the customer, event time/amount/method/status on transactions, evidence and confidence on insights, approval time and content on campaigns, treatment/control and redemption on recipients, and actor/action/timestamp on audit events. Enforce row-level security, parameterized queries and a unique campaign/customer pair. Index transactions by merchant and event time.
