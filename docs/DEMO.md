# DEMO.md — live demo runbook (humans, in the browser)

Pre-demo (10 min before): `make down && make up && make smoke` → all PASS. Then
`make reset-demo` (api agent adds: re-run bootstrap only). Open five tabs:
RegA :3001, RegB :3002, **A1 :3003**, **B1 :3004**, Auditor :3005. Put A1 and B1
side by side on the projector; RegB and Auditor on the laptop.

Say the 24h-window disclaimer once: "Rules are set to 24h windows so the happy
path works at any wall-clock time; scene 3 narrows them live."

## Scene 1 — Issuance with headroom (2 min, RegA tab)
1. Show reserve vs supply bar.
2. Mint ₹100M to A1 ref `RTGS-A-010` → OK → bar moves.
3. Mint an amount larger than headroom → **amber REFUSED EXCEEDS_RESERVE**.
4. Auditor tab → history of any trade later shows `approvedBy` with two entries on `ISSUANCE~`.

## Scene 2 — Happy path (3 min, A1 ↔ B1)
1. A1: propose ₹100M INR ↔ S$1.6M SGD to BankB1MSP, acceptBy 300 s, cutoff 600 s. Point at A1's INR: available ↓, held ↑.
2. Copy share-box.
3. B1: paste into accept → ACCEPTED; B1 SGD held ↑.
4. Watch status flip to SETTLED (automation, ≤ 10 s). Point at the **IN TRANSIT** badge, then watch it clear as legs credit.
5. Show four balances.
6. B1 tab: no A1 INR account visible — privacy.

Say: "Settle was one transaction endorsed by both regulators. Everything after it is bookkeeping any single member can do."

## Scene 3 — Rule refusal, no clock tricks (2 min, RegB + B1)
1. RegB: narrow JUR-B window to exclude now → version increments.
2. A1 proposes; B1 accepts → **amber REFUSED OUTSIDE_OPERATING_HOURS, rule vN**.
3. Refusals list on every tab shows it — committed to the ledger.
4. RegB restores window. A1 cancels the trade.

Say: "A refusal is a successful transaction. It's permanent and it names the rule version."

## Scene 4 — Counterparty silent (1.5 min, A1)
1. A1 proposes with acceptBy 45 s, cutoff 120 s. Nobody accepts.
2. Countdown goes red → status EXPIRED → leg A RETURNED → balance restored.

Say: "A1 lost nothing but 45 seconds of liquidity."

## Scene 5 — Settled, then JUR-B goes dark (3 min — the thesis)
1. A1 propose, B1 accept, wait for SETTLED.
2. Laptop terminal: `make stop-jurb`; show `docker ps` — RegB and B1 gone.
3. A1 tab: click **Credit B** → green OK. A1's SGD available ↑ **while the counterparty and its regulator are offline**.
4. `make start-jurb`; after ~30 s, B1 tab shows leg B DEBITED and INR credited.

Say: "This is the Herstatt answer. After settle, A1 depends on nobody."

## Scene 6 — Where the guarantee ends (1 min, slides)
Slide: cash leg is outside the ledger (R1); reserve is the regulator's signed word (T5/T6); identical code at both regulators (R3); identity by header and approver key in the same process (T1). Say them before being asked.

## Scene 7 — Auditor (1 min, Auditor tab)
History of scene 2's trade: TRADE~, TRADESETTLE~, both TRADELEG~, holds from four collections, the refusal from scene 3.

## If something breaks live
- Status stuck ACCEPTED → click Settle manually on A1 (automation may be mid-cycle).
- IN TRANSIT not clearing → click Credit/Debit on the relevant bank tab; say "any member can do this — that's the point."
- Scene 5 credit fails → check Auditor peer is up (`docker ps`); retry once; otherwise show the smoke log from pre-demo.
- Fallback: recorded video of each scene from H18.

## Slides (`docs/slides.md`, humans write, marp)
Title · Herstatt in one picture · Protocol diagram · Privacy table (SYSTEM_DESIGN §6) · Failure matrix (§10.1) · Scene 5 screenshot · Demo-only shortcuts · Where the guarantee ends · What we'd do next.
