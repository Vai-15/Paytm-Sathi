# Paytm Saathi pitch

## Judge walkthrough for both merchant types

1. Open **Regular customers**. Explain that 48 regular payers changed their observed digital payment pattern. Cash, other payment apps and visits without a purchase sit outside this dataset. Ask the merchant to check shop records before interpreting the signal.
2. Select **Review opt-in audience**. Show the eligible and excluded counts. Approval rechecks explicit consent and reserves a holdout from the eligible audience. This is a simulation.
3. Switch to **Mostly walk-ins** and open **Plan an in-store offer**. Show the printable counter offer, which needs no customer contact details and works with cash. Compare the same weekday and slot before and during the offer, and track total purchases, redemptions and contribution margin.

For a live pilot, store channel-specific opt-in with its source and timestamp, apply withdrawals immediately before sending, and collect new opt-ins only through a voluntary signup. Add merchant authentication and isolated audience access before importing real customer data. Use aggregate till totals to measure cash sales without inferring individual identities.

## Scale and cost slide

At 1 crore active merchants, assume two Copilot requests per merchant per month. That is 2 crore requests monthly, or roughly eight per second on average over 30 days. At 2,000 input and 500 output tokens per request, an illustrative rate of ₹25 and ₹200 per million tokens respectively gives ₹0.15 per request, ₹0.30 per merchant per month and ₹30 lakh per month for model inference. These rates are scenario inputs, and the per-request budget includes all tool-call turns. Hosting, messaging, speech, retries and peak capacity are extra. Measure real token usage and p95 latency in a pilot. Calculate merchant insights in batches, serve cached summaries and reserve model calls for requests that need them.

The proposed Paytm for Business entry point is the merchant's existing daily settlement view. A Soundbox could read the same short insight and hand off campaign approval to the app. Track weekly insight use, approved experiments and incremental sales against a holdout in the pilot.

## 20-second opening

A small merchant can see how much came in and still have no idea why sales fell. Saathi reads the payment signals, identifies the action worth taking, and shows the evidence. Sharma Snacks & Chai can review a win-back draft in Hinglish and approve a simulation in one flow.

## Three-minute live demo

| Time | Say and show |
| --- | --- |
| 0:00–0:20 | Ramesh runs Sharma Snacks & Chai in Andheri West. His payment history tells him yesterday's revenue. He needs to know where tomorrow's sales could come from. Open the dashboard. |
| 0:20–0:50 | Saathi spotted 48 regular payers with reduced digital activity and a 13.1% weekly drop versus his usual week. Read the monthly opportunity from the banner and open the evidence. The data is synthetic. |
| 0:50–1:40 | Open Win back 48 regulars. Show the actual opted-in count, three variants, editable preview and STOP instruction. Approve the simulation. Read the projected gross recovery aloud and point to the holdout. |
| 1:40–2:20 | Ask “Is hafte sales kam kyun hui?” by voice or chip. Open “How I know this” and show repeat revenue versus the prior four-week average. |
| 2:20–2:40 | Show the 2–5 pm heatmap and the simulated peer cohort. Draft the happy-hour offer if there is time. |
| 2:40–2:55 | The analytics code computes revenue and the model explains the evidence. Approval is explicit, recipients are opted in and actions are logged. |
| 2:55–3:00 | Through a Soundbox or merchant app, Saathi could help merchants act on the payment signals they already generate. |

## Five backup slides

| Slide | Slide copy | Speaker notes |
| --- | --- | --- |
| Problem | Ramesh can see collections. He needs to know which customers stopped coming and what to do next. | Use the stall story and show 48 lapsed regulars. |
| Product | Detect changes. Diagnose the cause. Choose one action. Review a draft. Measure the outcome. | Saathi adds proactive insights and approvals to a conversational channel. |
| Architecture and trust | Transaction analytics computes the numbers. Copilot uses validated tools. The merchant approves the campaign simulation. | Show the architecture diagram, evidence trace, consent and audit. |
| Business and impact | Free insights. Pro campaigns and chat. Measure incremental revenue and margin with a randomized holdout. | Separate illustrative revenue and achieved uplift. |
| Roadmap and ask | Pilot with a consented merchant cohort. Connect payments and approved templates. Test Hindi and Marathi. | Ask for read-only sandbox data and pilot partners. |

## Business and positioning

- Free daily summary and top insights can drive adoption. A Pro tier could bundle campaigns, chat and forecasts with Soundbox rental. Usage allowances and consented outcome fees are hypotheses for a pilot.
- Daily insight computation scales by merchant without an LLM. Meter chat and cache narration. Measure provider cost, engagement and retention before pricing.
- Paytm's launch materials describe a Soundbox assistant for merchant insights in 11 local languages. Treat it as a potential distribution channel for proactive detection and approved actions. [Paytm launch release](https://paytm.com/document/ir/press-release/AI-SB.pdf)
- Compare the demo with ledger reminders (Khatabook and OkCredit), collection/reporting dashboards (PhonePe and Google Pay), voice merchant or commerce experiences (ToneTag and Razorpay/Sarvam), and general-purpose chat. Use the live demo to demonstrate the combination of payment evidence, a suggested action, explicit approval and a measurement design. Recheck current competitor capabilities before a public claim.
- In the current snapshot, historical spend of lapsed regulars is ₹35,160 a month. A 20% return assumption gives ₹7,032 before consent and holdout filters. Real uplift and contribution margin require an experiment.
- Social impact is affordable access to analytics for vernacular-first merchants. Technical impact is a reusable separation of deterministic analytics, tools and approved actions.

## Judge Q&A

| Question | Answer |
| --- | --- |
| What is new versus Paytm AI Soundbox? | Saathi identifies an issue before the merchant asks, shows the evidence and prepares an action for approval. Soundbox could be the voice interface. |
| Is the data real? | Synthetic and reproducible. A read-only connector could supply the same transaction shape in a future pilot. |
| Can the model hallucinate? | Tools compute revenue and the app displays their outputs. A numeric check rejects unsupported numbers. We would evaluate claim-level accuracy as a separate production milestone. |
| How does it scale? | Run deterministic analytics per merchant, parallelize by partition, and meter and cache LLM work. |
| What does it cost? | Production cost is unmeasured. Benchmark per active merchant before pricing. |
| Why would a kirana use it? | A simple next step, vernacular input where available, and the ability to inspect evidence and amend the draft. |
| How do you handle privacy? | The demo uses synthetic hashed IDs and masked labels. Real data requires appropriate consent, retention, deletion, access and vendor controls. |
| How do you prove lift? | Randomly assign a holdout and compare incremental net revenue per eligible customer with uncertainty intervals. Track opt-outs and action rate. |
| What if the insight is wrong? | Show confidence and the transaction evidence, and leave the action under merchant control. |
| Who pays? | Test a free summary, Pro bundle, usage allowances and outcome pricing in a pilot. |
| Why skip fine-tuning? | The demo depends on reliable tools and data. Model selection and Indic evaluations come before any training decision. |
| What comes next? | Read-only merchant data, approved delivery templates, a measured cohort, safety evaluations and Soundbox integration. |
