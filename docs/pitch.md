# Paytm Saathi pitch

## 20 seconds

A small merchant can see how much came in and still have no idea why sales fell. Saathi reads the payment signals, identifies the action worth taking, and shows the evidence. Sharma Snacks & Chai can review a win-back draft in Hinglish and approve a simulation in one flow.

## Three-minute live demo

| Time | Say and show |
| --- | --- |
| 0:00–0:20 | Ramesh runs Sharma Snacks & Chai in Andheri West. His payment history tells him yesterday's revenue. He needs to know where tomorrow's sales could come from. Open the dashboard. |
| 0:20–0:50 | Saathi spotted 48 overdue regulars and a 13.1% weekly drop versus his usual week. Read the monthly opportunity from the banner and open the evidence. The data is synthetic. |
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
