# PRD — Cross-Border PvP Settlement on Hyperledger Fabric
### Hackathon Edition

| Field | Value |
|---|---|
| Status | v1.0 — hackathon scope locked |
| Team | 2–4 devs |
| Timeline | 6–8 weeks to demo day |
| Companion docs | `SYSTEM_DESIGN.md` (full design, Steps 0–13), `REVIEW_RESPONSE.md` (reviewer critique + our answers) |
| Last updated | 2026-10-08 |

---

## 1. Vision

> **Two banks in two countries swap currencies on one ledger. Both legs move, or neither does. Every rule refusal is written in stone. No one — not even a regulator — can act alone. And at any moment, every party can prove from the ledger exactly what it can lose: nothing but time.**

This is a working prototype of a wholesale, multi-jurisdiction settlement consortium. It's built to demonstrate — not just describe — that Payment-versus-Payment settlement with jurisdiction-separated privacy is achievable on Hyperledger Fabric using a Hold → Commit → Release escrow pattern, and to be honest about where the guarantee ends (the cash leg).

### 1.1 The one-liner for judges
*"CLS Bank's PvP guarantee, expressed as a Fabric chaincode, with each regulator keeping its own rules and its own books — and a failure matrix that proves no one loses principal."*

### 1.2 What makes this a hackathon project, not a product
- **Demo-driven scope**: every feature exists because it's shown in the 7-scene demo (§8). If it's not in a scene, it's not in the MVP.
- **Safety over polish**: we'd rather have an ugly UI and a chaincode that passes every failure test than the reverse.
- **Honest claims**: the reviewer's critique is addressed head-on in `REVIEW_RESPONSE.md` and in §10. We say "token legs" not "end-to-end", and "ledger finality" not "legal finality".
- **Production path is documented, not built**: §11 lists exactly what we'd do next and why we skipped it.

---

## 2. Problem

Cross-border wholesale FX settlement carries **Herstatt risk**: a bank pays its currency leg and then waits — hours, sometimes overnight — to receive the other. In 1974 Bankhaus Herstatt failed between those two moments and counterparties lost their principal. Fifty years later the fix (CLS) covers 18 currencies and a club of members; everyone else still uses correspondent chains that are slow, expensive, and opaque about which jurisdiction's rules refused what and why.

**What we want to show:** a permissioned ledger where
1. each central bank issues its own 1:1 reserve-backed token,
2. two institutions exchange legs atomically,
3. each jurisdiction's rules are enforced by the chaincode and every refusal is permanent and attributable,
4. nobody can mint, settle, deploy, or change rules alone,
5. any party can determine from the ledger alone what it has committed and what it can recover.

---

## 3. Judging-Criteria Map

Assumed criteria (adjust once the official rubric is known):

| Criterion | What we show | Where |
|---|---|---|
| **Technical depth** | 5-org Fabric network, PDCs, state-based endorsement, dual-regulator `settle`, MVCC double-spend guard, chaincode-as-a-service | Demo scenes 2, 3, 5; `SYSTEM_DESIGN.md` §2–5 |
| **Problem fit / real-world relevance** | Herstatt framing; central-bank-issued tokens; explicit RTGS cash leg; jurisdiction rules with time zones | §2, scenes 1, 3, 6 |
| **Completeness / working demo** | `make up` → full network < 5 min; `make demo` runs all 7 scenes end to end | §8 |
| **Safety / correctness** | Failure matrix (§7) with one automated test per row; invariant Σ supply == Σ mints − Σ burns; chaos tests on RTGS | Scenes 4, 5, 6; CI |
| **Honesty / rigour** | Claims discipline (§10); reviewer critique answered; non-atomic cash window explicitly accepted and insured by procedure | §10, §11, `REVIEW_RESPONSE.md` |
| **Design quality** | Deliberate "don't build" decisions: no Redis, no Kafka, no microservices, LevelDB not CouchDB — each with a reason | `SYSTEM_DESIGN.md` §2.2 |

---

## 4. Actors (as shown in the demo)

### Organisations — 5, all with own MSP

| Org | MSP | Jurisdiction | Role in demo |
|---|---|---|---|
| Regulator A | `RegAMSP` | JUR-A — INR, Asia/Kolkata | Mints INR, owns `RULES~JUR-A`, orderer |
| Regulator B | `RegBMSP` | JUR-B — SGD, Asia/Singapore | Mints SGD, owns `RULES~JUR-B`, orderer |
| Bank A1 | `BankA1MSP` | JUR-A | Sells INR, buys SGD |
| Bank B1 | `BankB1MSP` | JUR-B | Sells SGD, buys INR; **goes dark in scene 5** |
| Auditor | `AuditorMSP` | Consortium | Reads everything, reconstructs trade in scene 7, orderer |

### Human roles — simplified for hackathon

| Role | Does in demo |
|---|---|
| Trader (bank) | Propose, accept, hold, settle, request mint |
| Approver (bank) | Approves trade above threshold (scene 2 shows 4-eyes once) |
| Regulator operator + approver | Mint with two signatures; edit rules; force-release |
| Auditor | Reconstruct trade timeline |

> Ops role, operator management UI, and per-operator Fabric identities are **cut** (§6). One Fabric app identity per org; operator's OIDC `sub` is recorded in tx args.

### System actors
- **RTGS simulator ×2** — accounts, transfers, HMAC webhooks, `/chaos/{delay|fail|duplicate}`
- **Worker (per org)** — indexes blocks, enqueues settle/release/expire, retries MVCC. *Proposes; chaincode decides.*

---

## 5. Hackathon Scope — what gets built

### 5.1 Network (Docker Compose, `make up`)
- 5 orgs, 1 peer each, LevelDB
- 3 Raft orderers (RegA, RegB, Auditor)
- **Cryptogen for dev** (Fabric CA cut from MVP — see §6)
- 1 channel `settlement`, 1 chaincode `settlement-cc` (Go, chaincode-as-a-service)
- Lifecycle policy MAJORITY — demonstrated once in scene 0 (optional pre-demo) by showing a single org's commit being rejected
- PDCs: `coll_INR` (RegA, A1, B1, Auditor), `coll_SGD` (RegB, B1, A1, Auditor), implicit org collections for trade details; `blockToLive = 0`

### 5.2 Chaincode `settlement-cc` — the heart of the project

| Function | Endorsement | What it does |
|---|---|---|
| `mint(ccy, acct, amount, rtgsRef)` | issuing regulator | 2 regulator identities in transient; `ISSUANCE~ccy~ref` uniqueness; whitelist; daily cap |
| `burn(ccy, acct, amount, rtgsRef)` | issuing regulator | reverse of mint |
| `updateRules(jur, rules)` | owning regulator (SBE) | versioned; 2 identities |
| `setEligibility(ccy, acct, bool)` / `freeze(ccy, acct, bool)` | issuing regulator | whitelist / freeze |
| `proposeTrade(T, legA, legB, cutoff)` | proposer org | public `TRADE~T` with hashes; details to implicit colls |
| `acceptTrade(T)` | counterparty | `ACCEPTED` |
| `cancelTrade(T)` | proposer, pre-accept | `CANCELLED` |
| `placeHold(T, ccy)` | ccy regulator + payer | rules check → either `HOLD~ccy~T` + balance move **or** `REFUSAL~txid` committed |
| `settle(T)` | **RegA AND RegB** | verifies both hold hashes, unexpired, ts < cutoff → `SETTLED`. **The atomic point.** |
| `releaseHold(T, ccy)` | any collection member | if `SETTLED`: held→payee; if `EXPIRED`: held→payer; idempotent |
| `expireTrade(T)` | anyone | only if tx ts ≥ cutoff |
| `getTradeHistory(T)` | auditor | full key history across public + PDCs |

Hard rules the chaincode enforces (each has a unit test):
- Amounts are `int64` minor units. No floats anywhere.
- Time = `GetTxTimestamp()`; endorsers reject |ts − clock| > 30 s.
- Refusals are **successful txs** returning `{status: REFUSED, reason, ruleVersion}` and writing `REFUSAL~`. Chaincode errors write nothing, so refusal-as-error cannot "record the refusal".
- No code path credits a payee before `SETTLED`. No code path returns funds to payer after `SETTLED`.
- `available ≥ 0` and `held ≥ 0` after every tx.
- Private payloads are salted.
- Refusal cap: `N` per invoker MSP per hour.

### 5.3 Per-org member-node (same codebase, 5 containers)
- **API**: NestJS + `@hyperledger/fabric-gateway`; Bearer JWT from Keycloak (one realm per org); `Idempotency-Key` on writes; RBAC by role; maker-checker on mint/burn/rules/threshold trades
- **Worker**: block listener → Postgres; jobs table (`SKIP LOCKED`); expiry scanner; auto-settle on `BOTH_HELD`; auto-release on `SETTLED`
- **Postgres 16**: one instance, 5 schemas (dev); read model rebuildable via `npm run reindex`
- **Wallet**: encrypted filesystem wallet — *documented debt*

### 5.4 Portal (React + Vite, served by API)
Four screens only:
1. **Trader** — accounts (available / held / `as_of_block`), trade list, propose / accept / hold / settle buttons, refusal reasons with rule version
2. **Approver** — pending list, approve / reject
3. **Regulator** — pending mints (RTGS match shown), rule editor, whitelist, freeze, force-release, reconciliation breaks
4. **Auditor** — trade timeline (every tx, block, signer, both PDC payloads)

Cross-cutting: "pending" state until block commits; **"Verify against ledger"** button on every balance (queries the peer directly, proves the index is just a cache).

### 5.5 RTGS simulators
Tiny Express services. `POST /transfers`, HMAC-signed webhooks, `POST /chaos/{delay|fail|duplicate}`. Reserve account per jurisdiction. Nightly reconciler → in demo, a button: "Run reconciliation" shows delta = 0.

### 5.6 Observability (demo-grade)
Prometheus + Grafana, one dashboard: block height, `fabric_tx_validation_total{code}` (MVCC visible!), `refusals_total{reason}`, `trades_by_status`, `reserve_vs_token_delta{ccy}`, `index_lag_blocks`. Loki optional.

### 5.7 Tests
- Go unit tests for every chaincode function + the 7 hard rules above
- Integration test per failure-matrix row (§7) against the Compose network in GitLab CI
- MVCC load test: 50 concurrent holds from one account → exactly the right number VALID
- RTGS chaos: duplicate webhook no-op; failed payout → BREAK

---

## 6. Explicitly CUT for hackathon

| Cut | Why | Where it lives |
|---|---|---|
| Fabric CA, per-operator X.509, ABAC in chaincode | Days of setup for no demo value; cryptogen + per-org app identity + operator ID in args is visible to the auditor anyway | `SYSTEM_DESIGN.md` §3.1, §4.3; debt ticket |
| Vault / HSM | Not demoable; file wallet is fine for a demo network | §3.2; debt ticket |
| 2 peers/org, 5 orderers | Liveness only, never safety; Compose on a laptop | §13 |
| Ops role & operator admin UI | Keycloak admin console does this | — |
| Object storage / audit exports | Auditor screen *is* the export | — |
| Rate limiting, CSP hardening, HSTS | Demo network | §7 of design |
| Loki / OpenTelemetry tracing | Nice-to-have; pino to stdout is enough | §12 |
| Staging / prod environments | One Compose environment | §13 |
| Collateral / penalties for acceptor free option | Economic design, not engineering | §10 R6 |
| FX oracle | Different product | — |
| Legal finality | Not engineering | §10 R10 |

---

## 7. Failure Matrix — the deliverable judges remember

Every row is a scripted test **and** a slide. "A1 loses" column is the thesis.

| # | Failure moment | A1 can determine (on-ledger) | A1 recovers | A1 loses |
|---|---|---|---|---|
| 1 | B1 never accepts | `TRADE~T = PROPOSED`, no holds | n/a | Nothing |
| 2 | A1 held, B1 silent, cut-off passes | `HOLD~INR~T` present, `TRADE~T = EXPIRED` | Own ₹100M via `releaseHold` (or RegA / worker triggers) | Liquidity for the hold window |
| 3 | Both held, nobody settles before cut-off | Both hashes present, `EXPIRED` | Own funds | Nothing |
| 4 | `settle` committed, B1's node dies | `SETTLED`, block N, RegA + RegB signatures | S$1.6M — A1 calls `releaseHold(SGD)` itself | Nothing. B1's darkness is irrelevant. |
| 5 | RegB's peer down | Cannot `settle` (needs RegB) → trade expires | Own funds | Trade opportunity; never principal |
| 6 | Two holds from one account in one block | Second tx `MVCC_READ_CONFLICT`, retry → `REFUSED(INSUFFICIENT)` | n/a | Nothing (double-spend blocked) |
| 7 | RTGS webhook duplicated | `rtgs_transfers` PK conflict → no-op; `ISSUANCE~` uniqueness on-chain | n/a | Nothing (double-mint blocked) |
| 8 | Burn committed, RTGS payout fails | `ISSUANCE~ BURN` present; `rtgs_transfers = BREAK` | Off-ledger claim via regulator's manual queue | **Cash-leg exposure — the honest edge of the guarantee (§10 R1)** |

---

## 8. Demo Script — 7 scenes, ~10 minutes

| # | Scene | Shows | Rubric hit |
|---|---|---|---|
| 0 *(pre-demo)* | `make up` | 5 orgs, channel, chaincode, Grafana green in < 5 min | Completeness |
| 1 | **Issuance** — A1 transfers ₹100M in RTGS-A → webhook → mint request → 2nd regulator approves → INR appears in A1 with block number | Cash leg made explicit; dual signature | Problem fit, depth |
| 2 | **Happy-path PvP** — A1 proposes ₹100M ↔ S$1.6M, approver OKs (above threshold), B1 accepts, both hold, auto-settle, auto-release. Show the single `settle` tx with **both** regulator signatures | Atomic point; 4-eyes; privacy (B1 can't see A1's INR account list) | Depth |
| 3 | **Rule refusal** — set B1's clock-time to 23:04 SGT (tx ts) → `placeHold(SGD)` → portal shows `OUTSIDE_OPERATING_HOURS`, rule v3 → ledger has the committed `REFUSAL~` tx → balances unchanged | Rules on-ledger; refusal is permanent | Problem fit |
| 4 | **Counterparty silent** — A1 holds, B1 doesn't, cut-off (60 s for demo) passes → scheduler proposes `expireTrade` → A1's funds back. Point at matrix row 2. | Safety | Correctness |
| 5 | **Settled, then B1 dies** — `docker stop` B1's entire stack after `settle` → A1 calls `releaseHold(SGD)` itself → A1 has SGD → B1 restarts, catches up, consistent. Point at row 4. | **The Herstatt answer** | Correctness |
| 6 | **RTGS chaos** — `/chaos/duplicate` → no double mint; `/chaos/fail` on payout → BREAK in regulator queue; **say out loud: "this is where the guarantee ends"**. Run reconciliation → delta shown. | Honesty | Rigour |
| 7 | **Auditor** — reconstruct scene 2's trade: every tx, block, signer, both PDC payloads, the refusal from scene 3 | Audit & privacy model | Depth |

Fallback: if the live network misbehaves, every scene is also a recorded clip + CI log.

---

## 9. Timeline (6–8 weeks, 2–4 devs)

| Week | Deliverable | Done when |
|---|---|---|
| 1 | Network skeleton | `make up` → 5 orgs, channel, hello-world chaincode, Grafana block height |
| 2 | Token + rules chaincode | `mint/burn/updateRules/setEligibility/freeze`; refusal pattern; Go tests green |
| 3 | Trade chaincode | `propose/accept/cancel/placeHold/settle/release/expire`; matrix rows 1–6 as chaincode tests |
| 4 | API + indexer | Gateway submit, OIDC, idempotency, block indexer, `reindex`, `/health` |
| 5 | Workflows | Maker-checker, RTGS sims + webhooks + matching, jobs, reconciler; rows 7–8 |
| 6 | Portal | 4 screens; verify-against-ledger; refusal display |
| 7 | Chaos + CI | Integration test per matrix row in GitLab CI; MVCC load test; dashboard |
| 8 | Demo | `make demo`; recorded fallback; slides from §7 and §10; docs final |

**Cut line if behind:** week 6 portal shrinks to trader + auditor screens; regulator actions via `curl` with pretty output. Never cut week 7.

**Parallelisation (3–4 devs):** Dev 1 chaincode (wk 2–3) → tests (wk 7); Dev 2 network + API + worker (wk 1, 4–5); Dev 3 RTGS sims + Keycloak + portal (wk 2–6); Dev 4 (if any) CI + Grafana + demo script.

---

## 10. Claims Discipline & Known Gaps

The earlier abstract was reviewed and found to over-claim. We fix that in the wording and own the gaps.

### Say / don't say

| ✅ Say | ❌ Don't say |
|---|---|
| "Atomic PvP for the **token legs** on one ledger" | "Herstatt-proof" |
| "No party can lose **token principal** to counterparty failure" | "No one can lose anything" |
| "Cash leg is **non-atomic by design**; the window is explicit, reconciled, and procedurally handled" | "End-to-end atomic" |
| "Each regulator controls its own rules via state-based endorsement; `settle` needs both" | "No organisation can act alone" (unqualified) |
| "Ledger finality" | "Legal finality" |

### Known gaps we'll state on a slide

| ID | Gap | What we do about it in MVP | What V2 would do |
|---|---|---|---|
| R1 | Cash leg not atomic with token leg | `BREAK` status, manual queue, reconciler, scene 6 says it out loud | RTGS-side escrow / pre-funded payout account |
| R2 | Reserve invariant is off-chain | Dual regulator sig + RTGS ref match + `ISSUANCE~` uniqueness + daily mint cap | RTGS balance attestation on-chain so `mint` checks headroom |
| R3 | Both regulators endorse *identical* code — not independent validation | Each regulator's rules are its own SBE state; `settle` needs both | Per-jurisdiction validation chaincode via cc-to-cc call |
| R5 | Refusal reason codes on shared channel reveal rule boundaries | Hashed account IDs; refusal rate cap; rules are public anyway so leak is marginal | Reason only in private colls; public = `REFUSED` |
| R6 | Acceptor has a free FX option in propose→accept window | Proposer sets short cut-off | Separate accept window; collateral |
| R8 | File wallet, cryptogen, single app identity per org | Documented debt | Fabric CA, per-operator X.509, Vault/HSM |
| R9 | One peer / 3 orderers | Liveness only, never safety | 2 peers/org, 5 orderers |
| R10 | Legal finality | Out of scope | Legal workstream |

---

## 11. "What we'd do next" (production path — the pitch close)

In order:
1. **Shrink the cash-leg window** — pre-funded payout account at RTGS so burn→payout is a single RTGS-internal move.
2. **Reserve attestation on-chain** — regulator posts signed RTGS balance; `mint` refuses if supply would exceed it.
3. **Fabric CA + per-operator identities + Vault/HSM** — a stolen regulator key mints money; this is the first security investment.
4. **2 peers/org, 5 orderers, Fabric 3 BFT** when it matures.
5. **Independent per-jurisdiction validation** — each regulator's own chaincode validates its leg.
6. **Economic layer** — accept window vs hold window, optional collateral.
7. **Scale** only when metrics say so: MVCC > 2%, index lag > 5 blocks, Postgres CPU > 60%. (`SYSTEM_DESIGN.md` §10.)

---

## 12. Open Decisions (defaults chosen — override by editing this table)

| Decision | Default |
|---|---|
| Demo cut-off | 60 s (production would be hours) |
| Auto-settle on `BOTH_HELD` | On |
| Trade approval threshold | ₹50M / S$800k |
| Refusal cap `N` | 20 / MSP / hour |
| JUR-A hours | 09:00–17:00 Asia/Kolkata |
| JUR-B hours | 08:00–18:00 Asia/Singapore |
| Banks hold foreign tokens directly | Yes |
| Chaincode language | Go (TS fallback with `bigint` if team blocked) |

---

## 13. Glossary

| Term | Meaning |
|---|---|
| PvP | Payment-versus-Payment — both legs settle together or not at all |
| Herstatt risk | Paying one leg before receiving the other; named for the 1974 bank failure |
| PDC | Fabric Private Data Collection |
| SBE | State-Based Endorsement — per-key endorsement policy |
| MSP | Membership Service Provider — an org's identity domain |
| RTGS | Real-Time Gross Settlement — central-bank cash system (simulated) |
| MVCC | Fabric's read-set validation; conflicting txs invalidated at commit |
| Hold | On-ledger escrow returnable only to payer until `settle` |
| Cut-off | Trade deadline after which anyone can expire it |
| Minor units | Paise / cents as `int64` |
