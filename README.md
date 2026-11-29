# Paytm Saathi

A hackathon prototype that helps a small merchant spot lost sales, understand the evidence and approve a campaign simulation. The demo follows Sharma Snacks & Chai in Andheri West, Mumbai.

## Run locally

Requires Node.js 20.9+ and npm.

```sh
npm ci
npm run check
npm run dev
```

Open [the local dashboard](http://localhost:3000). The bundled snapshot runs without credentials. To refresh the snapshot for the event date, run `npm run seed` and then `npm run check`. Use `npm run seed -- YYYY-MM-DD` to reproduce a specific snapshot. For the offline venue backup, run `npm run build` ahead of time and then `npm start`, with demo mode on.

After building, run `node scripts/verify-production.mjs` to start an isolated loopback server and verify all routes, ten Copilot answers and both campaign paths. Add `--browser` with Playwright installed or `PLAYWRIGHT_PATH` pointed at an existing installation.

## Architecture

```mermaid
flowchart LR
    U[Merchant dashboard and Copilot] --> A[Next.js route handlers]
    A --> G[Request validation and rate limits]
    G --> I[Pure TypeScript analytics]
    I --> D[(Bundled synthetic data)]
    G --> C[Copilot and allow-listed tools]
    C --> I
    C --> L[Gemini then Groq then deterministic demo]
    G --> S[Signed campaign draft and approval]
    C --> S
    S --> R[Simulated counters and audit events]
```

- `data/` and `scripts/seed.ts` contain the reproducible 90-day dataset and demo question routes.
- `src/lib/analytics.ts` computes revenue, repeat drivers, visit gaps, time slots, failures and peer comparisons. `insights.ts` ranks opportunities using confidence.
- `src/lib/tools.ts` defines seven read-only tools and one draft-only tool. `llm.ts` bounds model requests and checks numerical tokens against tool evidence. Deterministic responses recompute evidence from the current snapshot.
- `src/lib/campaign.ts` filters opted-in recipients, signs short-lived draft references and computes a reproducible near-10% holdout. Dashboard recovery deduplicates repeated approvals of the same draft during the current session.
- `src/components/` contains charts, chat, browser speech and campaign preview.

| Method | Endpoint | Parameters |
| --- | --- | --- |
| GET | `/api/health` | Provider configuration, demo flag and campaign readiness |
| GET | `/api/summary` | Optional `period`: today, yesterday, last_7d, last_30d |
| GET | `/api/insights` | Optional `demo=1` |
| POST | `/api/chat` | `messages`, optional `demo=1` |
| POST | `/api/campaign/draft` | `segment`, `goal`, `language`, optional `demo=1` |
| POST | `/api/campaign/approve` | `draftId`, `variantIndex`, reviewed `text` with the opt-out footer |

For voice, open the local URL in Chrome, allow the microphone, and select Hindi / Hinglish or English in **Ask Saathi**. Tap the microphone, speak, review the transcript, and press Send. Browser speech recognition may need internet access. Typed questions and the demo's built-in answers remain available offline.

## Live AI and deployment

1. Copy `.env.example` to `.env.local` (Next.js does **not** load `.env.example` directly). Put provider keys only in `.env.local`, set `DEMO_MODE=false`, and restart `npm run dev`. Configure either `GEMINI_API_KEY` or `GROQ_API_KEY`; both enable provider failover. Defaults are `gemini-3.5-flash-lite` and `openai/gpt-oss-120b`; change them only to model IDs available to your account. Never commit `.env.local` or put real keys in `.env.example`. [Gemini OpenAI compatibility documentation](https://ai.google.dev/gemini-api/docs/openai), [Groq model documentation](https://console.groq.com/docs/model/openai-gpt-oss-120b).
2. Import the GitHub repository into Vercel using a personal demo project and Next.js defaults. Configure the same environment variables there. Generate a shared campaign signing secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set it as `CAMPAIGN_SIGNING_KEY` on Vercel. Keep credentials in local or hosted environment settings.
3. Check `http://localhost:3000/api/health`; `providers` lists configured keys, while `demoMode` indicates demo mode or no provider key. In the dashboard, turn **Demo mode** off (the URL must not contain `?demo=1`) and ask a custom question. Live answers show their provider and `cached:false`; general advice may have no evidence trace, while merchant-specific claims should have one. Health reports configuration, not a live provider connection test. Provider failures now return an error instead of silently appearing to be an AI answer; check the dev server terminal for the failure details.

## Simulation and trust

All transactions, payer identities, opt-in flags and peer data are generated. Campaign approval produces simulated delivery counters and gross revenue projections. The demo uses a synthetic merchant identity. The application has no real merchant login, payment or delivery connector. Today shows zero by design for a snapshot containing complete days through yesterday.

Secrets stay server-side. Request schemas reject unknown fields. The tool allow-list accepts documented calls only. Tool audit logs omit raw customer data, token contents, and chat messages. Browser requests use JSON and same-origin checks. Rate limits are per instance and hosted identity uses the forwarded Vercel address. The CSP permits inline framework scripts and styles in this prototype. Campaign signatures verify request integrity and expiration. Simulation results and holdout assignments repeat for an approved draft. Production needs a durable approval, deduplication and audit store.

The impact banner combines monthly win-back and quiet-hours estimates. Trend and failure cards use their own time windows. The peer estimate overlaps quiet hours. Consent and holdout reduce the reachable campaign audience below the lapsed regular count. Numeric grounding checks whether tokens exist in evidence. Production evaluation must also verify the number-to-metric association and claims in generated text.

## Submission material

- [Plan coverage and roadmap](docs/coverage.md)
- [Pitch, slides, business case and judge Q&A](docs/pitch.md)
- [QA and event checklist](docs/qa.md)
- [Demo screenshots](docs/demo/)
- [Backup walkthrough](docs/demo/Paytm-Saathi-demo.webm)
