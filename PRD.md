# PRD — Cross-Border PvP Settlement on Hyperledger Fabric
### Hackathon Edition — v1.1

| Field | Value |
|---|---|
| Status | v1.1 — second-review fixes applied; scope locked for coding |
| Team | 2–4 devs |
| Timeline | 6–8 weeks to demo day |
| Companion docs | `SYSTEM_DESIGN.md` (Steps 0–13, to be updated to match §5–§7 here), `REVIEW_RESPONSE.md` (both review rounds + our answers) |
| Last updated | 2026-10-08 |

**Changelog v1.0 → v1.1**
- Split `releaseHold` into `returnHold` / `creditPayee`, each endorsable by a single collection member — fixes "A1 can't collect if RegB is down"
- Per-bank-per-currency collections replace per-currency collections — fixes bank-to-bank balance leak
- Per-leg public keys `TRADELEG~T~A/B` — fixes self-conflicting holds
- Hold is folded into propose and accept — removes stand-off, shrinks state machine
- Approvals recorded on-ledger in private data, not transient
- `RESERVE~<ccy>` on-ledger attestation; `mint` checks headroom
- Chaincode refusal cap removed; refusals are unconditional
- Keyed hash for account refs; `frozenAccts[]` removed from public rules
- Clock check reworded honestly; trust boundary of the org API stated explicitly
- Eleven edge-case decisions added (§12)
- Freeze never blocks already-determined releases

---

## 1. Vision

> **Two banks in two countries swap currencies on one ledger. Both legs move, or neither does. Every rule refusal is written in stone. No one — not even a regulator — can act alone. And at any moment, every party can prove from the ledger exactly what it can lose: nothing but time.**

A working prototype of a wholesale, multi-jurisdiction settlement consortium. It demonstrates that Payment-versus-Payment with jurisdiction-separated privacy is achievable on Hyperledger Fabric using a **Commit-at-Accept → Atomic Settle → Independent Credit** pattern, and is honest about where the guarantee ends (the cash leg).

### 1.1 One-liner for judges
*"CLS Bank's PvP guarantee as a Fabric chaincode: each regulator keeps its own rules and each bank its own books, and a failure matrix proves no one loses token principal — even when a regulator goes dark after settlement."*

### 1.2 Hackathon posture
- **Demo-driven scope** — every feature maps to a scene in §8.
- **Safety over polish** — ugly UI, bulletproof chaincode.
- **Honest claims** — two rounds of external review answered in `REVIEW_RESPONSE.md`; §10 states every known gap and the trust boundary.
- **Production path documented, not built** — §11.

---

## 2. Problem

Cross-border wholesale FX carries **Herstatt risk**: pay one leg, wait hours for the other. Bankhaus Herstatt failed in that gap in 1974. CLS fixes it for 18 currencies and a members' club; everyone else uses slow, opaque correspondent chains where nobody can see which jurisdiction's rule refused what, or why.

**We show** a permissioned ledger where (1) each central bank issues a 1:1 reserve-backed token, (2) two institutions exchange legs atomically, (3) each jurisdiction's rules are enforced by chaincode with permanent refusal records, (4) nobody mints, settles, deploys, or changes rules alone, (5) any party can read from the ledger alone what it has committed and what it can recover.

---

## 3. Judging-Criteria Map

| Criterion | What we show | Where |
|---|---|---|
| Technical depth | 5-org network, per-bank PDCs, state-based endorsement, dual-regulator `settle`, single-member `creditPayee`, MVCC double-spend guard, ccaas | Scenes 2, 3, 5; `SYSTEM_DESIGN.md` |
| Problem fit | Herstatt framing; central-bank tokens; explicit RTGS cash leg; time-zoned rules | §2; scenes 1, 3, 6 |
| Working demo | `make up` < 5 min; `make demo` runs 7 scenes | §8 |
| Safety / correctness | Failure matrix (§7), one automated test per row; supply invariant; reserve headroom check; chaos tests | Scenes 4–6; CI |
| Honesty / rigour | Claims discipline; trust boundary stated; two review rounds answered | §10, §11 |
| Design quality | Deliberate "don't build" list with reasons | `SYSTEM_DESIGN.md` §2.2; §6 here |

---

## 4. Actors

### Organisations — 5, own MSP each

| Org | MSP | Jurisdiction | Role in demo |
|---|---|---|---|
| Regulator A | `RegAMSP` | JUR-A — INR, UTC+05:30 | Mints INR, owns `RULES~JUR-A` and `RESERVE~INR`, orderer |
| Regulator B | `RegBMSP` | JUR-B — SGD, UTC+08:00 | Mints SGD, owns `RULES~JUR-B` and `RESERVE~SGD`, orderer; **goes dark in scene 5** |
| Bank A1 | `BankA1MSP` | JUR-A | Sells INR, buys SGD |
| Bank B1 | `BankB1MSP` | JUR-B | Sells SGD, buys INR; **goes dark in scene 5** |
| Auditor | `AuditorMSP` | Consortium | Member of every collection; reconstructs in scene 7; orderer; no write authority except as a fallback endorser for fully-determined releases |

### Human roles

| Role | Does in demo |
|---|---|
| Trader (bank) | Propose(+hold), accept(+hold), settle, request mint |
| Approver (bank) | Approves trade above threshold (scene 2, once) |
| Regulator operator + approver | Mint with two signatures; publish reserve attestation; edit rules; freeze; fallback credit |
| Auditor | Reconstruct trade timeline |

**[v1.1] Identities:** cryptogen pre-generates per-org identities out of band (`a1-trader`, `a1-approver`, `regA-operator`, `regA-approver`, …). The API never enrols anyone. Operator OIDC `sub` is recorded in tx args — *unauthenticated at ledger level, see §10 T1*.

### System actors
- **RTGS simulator ×2** — accounts, transfers, HMAC webhooks, `/chaos/{delay|fail|duplicate}`, `GET /reserve-balance`
- **Worker (per org)** — indexes blocks; enqueues settle / credit / return / expire; retries MVCC. *Proposes; chaincode decides.*

---

## 5. Hackathon Scope — what gets built

### 5.1 Network (`make up`)
- 5 orgs, 1 peer each, LevelDB; 3 Raft orderers (RegA, RegB, Auditor); cryptogen
- 1 channel `settlement`, 1 chaincode `settlement-cc` (Go, chaincode-as-a-service), lifecycle MAJORITY
- **[v1.1] Collections — per bank per currency**, each `{issuing regulator, that bank, auditor}`:

| Collection | Members | Holds |
|---|---|---|
| `coll_INR_A1` | RegA, A1, Auditor | A1's INR account, A1's INR holds, A1's INR issuance records |
| `coll_INR_B1` | RegA, B1, Auditor | B1's INR account… |
| `coll_SGD_A1` | RegB, A1, Auditor | A1's SGD account… |
| `coll_SGD_B1` | RegB, B1, Auditor | B1's SGD account… |
| implicit `_implicit_org_<MSP>` | that org | trade details (amounts, FX, reference, salt) |

Collection endorsement policy: `OR(any member)`. Authority for sensitive writes (mint, burn) is enforced by chaincode MSP checks **and** by state-based endorsement on the keys below. `blockToLive = 0`.

### 5.2 Ledger keys **[v1.1 — reworked]**

| Key | Location | Endorsement (SBE) | Written by |
|---|---|---|---|
| `ACCT~<ccy>~<bank>` | `coll_<ccy>_<bank>` | any member | mint, burn, propose/accept (hold), returnHold, creditPayee, freeze |
| `HOLD~<ccy>~<T>` | payer's `coll_<ccy>_<bank>` | any member | propose/accept, returnHold, creditPayee |
| `ISSUANCE~<ccy>~<rtgsRef>` | `coll_<ccy>_<bank>` | issuing regulator | mint, burn — stores `approvedBy[]` **on-ledger** |
| `TRADE~<T>` | public | `AND(RegA, RegB)` set at propose | settle, expire, cancel |
| `TRADELEG~<T>~A`, `~B` | public | `OR(leg regulator, leg payer)` | propose/accept (hold hash), returnHold, creditPayee (status) |
| `TRADEDETAIL~<T>` | implicit colls of payer, payee, auditor | that org | propose |
| `RULES~<jur>` | public | owning regulator | updateRules — **no `frozenAccts[]`**; fixed UTC offset, not IANA |
| `RESERVE~<ccy>` | public | issuing regulator | attestReserve — `{rtgsBalance, statementRef, asOf, approvedBy[]}` |
| `REFUSAL~<txId>` | public (compact) + invoker's implicit coll (detail) | any | any refused fn |

### 5.3 Chaincode `settlement-cc` **[v1.1 — reworked]**

| Function | Endorsement | What it does |
|---|---|---|
| `mint(ccy, bank, amount, rtgsRef)` | issuing regulator | requires 2 distinct regulator cert serials (recorded in `ISSUANCE~`); `ISSUANCE~` uniqueness; eligibility; daily cap; **refuses if Σ supply + amount > `RESERVE~ccy`.rtgsBalance** |
| `burn(ccy, bank, amount, rtgsRef)` | issuing regulator | reverse; same two-signature rule |
| `attestReserve(ccy, balance, ref)` | issuing regulator | 2 signatures; writes `RESERVE~ccy` |
| `updateRules(jur, rules)` | owning regulator | versioned; 2 signatures |
| `setEligibility(ccy, bank, bool)` | issuing regulator | whitelist |
| `freeze(ccy, bank, bool)` | issuing regulator | sets `ACCT.status`. **Blocks new holds only; never blocks `returnHold` / `creditPayee`.** |
| `proposeTrade(T, legA, legB, acceptBy, cutoffAt)` | proposer org + proposer-leg regulator | **includes proposer's hold** — rules check → `HOLD~` + balance move + `TRADE~T=PROPOSED` + `TRADELEG~T~A=HELD` — **or** committed `REFUSAL~` |
| `acceptTrade(T)` | counterparty org + counterparty-leg regulator | **includes counterparty's hold**; `TRADE~T=ACCEPTED`, `TRADELEG~T~B=HELD` — or `REFUSAL~`. Rejected if ts ≥ `acceptBy`. |
| `cancelTrade(T)` | proposer | pre-accept only → `CANCELLED`; proposer's hold becomes returnable |
| `settle(T)` | **AND(RegA, RegB)** | verifies both `TRADELEG` hashes present, ts < `cutoffAt` → `TRADE~T=SETTLED`. **The atomic point.** |
| `expireTrade(T)` | anyone | iff ts ≥ `cutoffAt` (or ts ≥ `acceptBy` and still `PROPOSED`) → `EXPIRED` |
| `returnHold(T, leg)` | **any member of payer's collection** | iff `TRADE~T ∈ {EXPIRED, CANCELLED}`: `held → available` for payer. Idempotent. |
| `creditPayee(T, leg)` | **any member of payee's collection** | iff `TRADE~T = SETTLED` and `TRADELEG` hash matches: credit payee's `available`; mark leg `CREDITED`. Idempotent. Payer's `held` is decremented by `settleDebit(T, leg)`, any member of payer's collection, same precondition. |
| `getTradeHistory(T)` | auditor | full history across public + all PDCs |

**State machine [v1.1 — simplified]:**
`PROPOSED (proposer held) → ACCEPTED (both held) → SETTLED` · exits: `PROPOSED → CANCELLED | EXPIRED`, `ACCEPTED → EXPIRED`. Terminal: `SETTLED`, `EXPIRED`, `CANCELLED`. Leg bookkeeping (`CREDITED` / `RETURNED`) is tracked on `TRADELEG`, never on `TRADE~`.

**Hard rules (each has a Go unit test):**
1. Amounts are `int64` minor units; no floats.
2. Time = `GetTxTimestamp()` only. See §10 T3 for the clock-tolerance honesty note.
3. Refusals are **successful txs** returning `{status: REFUSED, reason, ruleVersion}` and writing `REFUSAL~`. **Unconditional — no cap.**
4. No code path credits a payee unless `TRADE~T = SETTLED`. No code path returns funds to a payer unless `TRADE~T ∈ {EXPIRED, CANCELLED}`.
5. `available ≥ 0`, `held ≥ 0` after every tx.
6. Conservation: per currency, Σ `available` + Σ `held` + Σ (settled-but-not-yet-credited legs) == Σ mints − Σ burns.
7. `TRADEDETAIL~` payloads are salted; public `REFUSAL~` uses `acctRef = HMAC(regulator-key, acctId)`.
8. `freeze` never affects a trade already in a terminal state.
9. `settle` does **not** re-validate rules; holds record the rule version they passed under.

### 5.4 Per-org member-node
- **API**: NestJS + `@hyperledger/fabric-gateway`; Keycloak JWT (one realm/org); `Idempotency-Key`; RBAC; maker-checker for mint / burn / rules / attest / threshold trades. Signs with pre-generated identities from an encrypted filesystem wallet. **[v1.1] Trusted component within its org — see §10 T1.**
- **Worker**: block listener → Postgres; jobs (`SKIP LOCKED`); on `ACCEPTED` → enqueue `SETTLE` (auto, configurable); on `SETTLED` → enqueue `CREDIT_PAYEE` + `SETTLE_DEBIT` for legs this org can see; on `EXPIRED`/`CANCELLED` → `RETURN_HOLD`; scanner proposes `EXPIRE` past `acceptBy` / `cutoffAt`.
- **Postgres 16**, one instance, 5 schemas; `npm run reindex` rebuilds from block 0.

### 5.5 Portal — 4 screens
1. **Trader** — accounts (`available` / `held` / `as_of_block`), trades, propose / accept / settle, refusal reasons with rule version, **"in transit" indicator** for settled-not-yet-credited legs
2. **Approver** — pending, approve / reject
3. **Regulator** — pending mints with RTGS match, **reserve attestation (Σ supply vs attested)**, rules editor, whitelist, freeze, **fallback credit / return for stuck legs**
4. **Auditor** — trade timeline: every tx, block, signer, all PDC payloads, approvals on `ISSUANCE~`

Cross-cutting: "pending" until block commits; **"Verify against ledger"** on every balance.

### 5.6 RTGS simulators
Express; `POST /transfers`, `GET /reserve-balance`, HMAC webhooks, `/chaos/{delay|fail|duplicate}`.

### 5.7 Observability
Prometheus + Grafana, one dashboard: block height, `fabric_tx_validation_total{code}`, `refusals_total{reason,jurisdiction}`, `trades_by_status`, **`reserve_headroom{ccy}`**, **`legs_in_transit{ccy}`**, `index_lag_blocks`.

### 5.8 Tests
- Go unit tests: every function + 9 hard rules
- Integration test per §7 matrix row, in GitHub Actions CI against Compose
- MVCC load test: 50 concurrent proposals from one account → exactly `floor(available/amount)` VALID
- RTGS chaos: duplicate webhook no-op; failed payout → BREAK; stale attestation → mint refused

---

## 6. Explicitly CUT

| Cut | Why | Lives in |
|---|---|---|
| Fabric CA, per-operator X.509 enrolment, approver-side signing | Days of setup; identity forgery risk is *within* an org and is stated in §10 T1 | `SYSTEM_DESIGN.md` §4.3; V2 item 3 |
| Vault / HSM | Not demoable | V2 item 3 |
| 2 peers/org, 5 orderers | Liveness only, never safety | §10 R9 |
| Ops role & admin UI | Keycloak console | — |
| Object storage / exports | Auditor screen is the export | — |
| Rate limits, CSP, HSTS | Demo network | design §7 |
| Loki / OTel | pino to stdout | design §12 |
| Staging / prod | One Compose env | design §13 |
| Collateral for acceptor free option | Economic design | §10 R6 |
| Holiday calendar | V2 | §12 |
| FX oracle, legal finality | Not engineering | §10 R10 |

---

## 7. Failure Matrix **[v1.1 — every row now true under the endorsement policy]**

| # | Failure moment | A1 can determine (on-ledger) | A1 recovers | A1 loses |
|---|---|---|---|---|
| 1 | B1 never accepts; `acceptBy` passes | `TRADE~T = PROPOSED`, `TRADELEG~A = HELD` | ₹100M via `returnHold` from **A1's own peer** (or RegA / Auditor) | Liquidity for the accept window |
| 2 | B1 accepts (so both held), nobody settles before cut-off | `ACCEPTED`, both hashes, `EXPIRED` | Own funds via `returnHold`, own peer | Nothing |
| 3 | `settle` committed, **B1 and RegB both dark** | `SETTLED`, block N, RegA + RegB signatures | S$1.6M via `creditPayee(SGD)` endorsed by **A1's own peer** (member of `coll_SGD_A1`) | **Nothing.** Neither B1's nor RegB's availability matters. |
| 4 | RegB dark *before* settle | `settle` can't get RegB endorsement → `EXPIRED` at cut-off | Own funds | Trade opportunity; never principal |
| 5 | RegB freezes A1's SGD account between settle and credit | `ACCT~SGD~A1.status = FROZEN`, `TRADE~T = SETTLED` | S$1.6M — freeze never blocks `creditPayee` for a settled trade | Nothing |
| 6 | Two proposals from one account in one block | Second tx `MVCC_READ_CONFLICT` → retry → `REFUSED(INSUFFICIENT)` | n/a | Nothing (double-spend blocked) |
| 7 | RTGS webhook duplicated | `rtgs_transfers` PK → no-op; `ISSUANCE~` uniqueness on-chain | n/a | Nothing (double-mint blocked) |
| 8 | Regulator tries to mint beyond attested reserve | `REFUSED(EXCEEDS_RESERVE)` with `RESERVE~INR.asOf` | n/a | Nothing — but see §10 R2: the attestation is still the regulator's word |
| 9 | Burn committed, RTGS payout fails | `ISSUANCE~ BURN` present; `rtgs_transfers = BREAK` | Off-ledger claim via regulator's manual queue | **Cash-leg exposure — the honest edge (§10 R1)** |

---

## 8. Demo Script — 7 scenes, ~10 minutes

| # | Scene | Shows | Rubric |
|---|---|---|---|
| 0 | `make up` | 5 orgs, 4 collections, chaincode, Grafana green < 5 min | Completeness |
| 1 | **Issuance** — RegA attests reserve (2 sigs) → A1 funds RTGS-A → webhook → mint request → 2nd regulator approves → INR appears with block number; auditor sees `approvedBy[]` on `ISSUANCE~` | Cash leg explicit; dual sig on-ledger; headroom | Fit, depth |
| 2 | **Happy path** — A1 `proposeTrade` (holds ₹100M; approver OKs above threshold) → B1 `acceptTrade` (holds S$1.6M) → auto-`settle` with **both** regulator signatures → `creditPayee` ×2. Show B1 **cannot** read `coll_INR_A1`. | 3 value txs; privacy per bank; atomic point | Depth |
| 3 | **Rule refusal** — B1 accepts at tx-ts 23:04 SGT → `OUTSIDE_OPERATING_HOURS`, rule v3 → committed `REFUSAL~` → balances unchanged; auditor sees the detail record, public sees only HMAC'd ref | Rules on-ledger; refusal permanent; leak-limited | Fit |
| 4 | **Counterparty silent** — A1 proposes, B1 never accepts, `acceptBy` (60 s) passes → worker proposes `expireTrade` → A1 `returnHold` from own peer. Row 1. | Safety | Correctness |
| 5 | **Settled, then JUR-B goes dark** — `docker stop` **B1 and RegB** after `settle` → A1 runs `creditPayee(SGD)` from its own peer → A1 has SGD. Restart; both catch up. Row 3. | **The Herstatt answer — now true under the policy** | Correctness |
| 6 | **Chaos + honesty** — `/chaos/duplicate` → no double mint; mint beyond reserve → `EXCEEDS_RESERVE`; `/chaos/fail` payout → BREAK; **say out loud: "this is where the guarantee ends."** | Honesty | Rigour |
| 7 | **Auditor** — reconstruct scene 2: every tx, block, signer, all four collections' payloads, scene 3's refusal detail | Audit model | Depth |

Fallback: recorded clips + CI logs per scene.

---

## 9. Timeline

| Week | Deliverable | Done when |
|---|---|---|
| 1 | Network skeleton | `make up`; 4 collections defined; hello-world chaincode; Grafana block height |
| 2 | Token, rules, reserve chaincode | `mint/burn/attestReserve/updateRules/setEligibility/freeze`; refusal pattern; SBE on `RULES~`, `RESERVE~`, `ISSUANCE~`; Go tests |
| 3 | Trade chaincode | `propose/accept/cancel/settle/expire/returnHold/creditPayee/settleDebit`; SBE on `TRADE~`, `TRADELEG~`; matrix rows 1–6, 8 as chaincode tests |
| 4 | API + indexer | Gateway submit; OIDC; idempotency; indexer; `reindex`; `/health` |
| 5 | Workflows | Maker-checker; RTGS sims + webhooks + matching + reserve endpoint; jobs; row 7, 9 |
| 6 | Portal | 4 screens; verify-against-ledger; in-transit indicator; fallback credit |
| 7 | Chaos + CI | Test per matrix row; MVCC load test; dashboard; scene 5 rehearsed with RegB+B1 down |
| 8 | Demo | `make demo`; recordings; slides from §7 and §10; docs final |

**Cut line:** week 6 shrinks to trader + auditor screens; regulator via `curl`. **Never cut week 7.**
**Parallelisation (3–4 devs):** D1 chaincode (wk 2–3) → tests (wk 7); D2 network + API + worker (wk 1, 4–5); D3 RTGS + Keycloak + portal (wk 2–6); D4 CI + Grafana + demo.

---

## 10. Claims Discipline, Trust Boundary & Known Gaps

### 10.1 Say / don't say

| ✅ Say | ❌ Don't say |
|---|---|
| "Atomic PvP for the **token legs** on one ledger" | "Herstatt-proof" |
| "No party can lose **token principal** to counterparty **or counterparty-regulator** failure after settlement" | "No one can lose anything" |
| "Cash leg is **non-atomic by design**; the window is explicit, reconciled, procedurally handled" | "End-to-end atomic" |
| "Each regulator controls its own rules and reserve attestation; `settle` needs both" | "No organisation can act alone" (unqualified) |
| "Within an org, the API is trusted" | "Compromised API cannot exceed operator rights" |
| "Ledger finality" | "Legal finality" |

### 10.2 Trust boundary **[v1.1 — stated explicitly]**

| ID | Statement |
|---|---|
| **T1** | Each org's API + wallet is a **trusted component within that org**. A compromised bank API can act as any operator of that bank — maker *and* checker. Ledger-level maker/checker separation needs approver-side signing (V2 item 3). Cross-org safety does **not** depend on any org's API: another org's API cannot sign for your org, cannot write your collections' sensitive keys, and cannot satisfy `AND(RegA, RegB)`. |
| **T2** | Operator identity in tx args is **unauthenticated**. The auditor sees org-level truth; operator-level attribution is advisory. |
| **T3** | Chaincode time is `GetTxTimestamp()` (client-chosen). Endorsers compare against local wall clock with a **2-minute tolerance**; near-boundary disagreement surfaces as endorsement mismatch → retry. This bounds backdating to ≤ 2 min. The only race it opens — `settle` vs `expire` at `cutoffAt` — has two legitimate outcomes; ordering picks one. Fabric has no built-in trusted time; this is a known limitation, not a solved problem. |
| **T4** | Trade maker-checker above threshold is **the bank's own control**, enforced off-chain. The ledger neither knows nor cares. |
| **T5** | `RESERVE~<ccy>` is the issuing regulator's **signed word**, not an independent attestation. It makes the claim auditable and on-ledger; it does not make it true. |

### 10.3 Known gaps

| ID | Gap | MVP | V2 |
|---|---|---|---|
| R1 | Cash leg not atomic with token leg | `BREAK` status, manual queue, reconciler, scene 6 says it aloud | RTGS-side escrow / pre-funded payout account |
| R2 | Reserve attestation is self-reported (T5) | On-ledger, 2-sig, headroom check, auditor compares with RTGS statement | RTGS-signed attestation or auditor co-signature |
| R3 | Both regulators endorse *identical* code | Each regulator's rules/reserve are its own SBE state; `settle` needs both | Per-jurisdiction validation chaincode via cc-to-cc |
| R5 | Public `REFUSAL~` reveals `reasonCode` + `ruleVersion` | Account refs are HMAC'd; details private; rules are public anyway so marginal leak; frozen status is private | Public record = `REFUSED` only |
| R6 | Acceptor's free option during `acceptBy` window | Proposer sets short `acceptBy`; stand-off eliminated (accept = commit) | Collateral |
| R7 | Public metadata: `payerMsp`, `payeeMsp`, timestamps | Accepted | Pairwise trade-ID blinding |
| R8 | File wallet, cryptogen, pre-generated identities | T1 | Fabric CA, per-operator X.509, Vault/HSM |
| R9 | 1 peer / 3 orderers | Liveness only | 2 peers/org, 5 orderers, BFT |
| R10 | Legal finality | Out of scope | Legal workstream |
| R11 | Late joiners lack private history | Auditor is continuity of record | Snapshot + attestation on onboarding |
| R12 | `dailyOutflow` on `ACCT~` is a hot key | Same key is hot anyway; accepted | Per-day bucket key |

---

## 11. "What we'd do next" — the pitch close

1. **Shrink the cash-leg window** — pre-funded payout account at RTGS.
2. **Independent reserve attestation** — RTGS-signed or auditor co-signed `RESERVE~`.
3. **Fabric CA + per-operator identities + approver-side signing + HSM** — moves maker/checker and operator attribution onto the ledger (closes T1, T2).
4. **2 peers/org, 5 orderers, Fabric 3 BFT.**
5. **Per-jurisdiction validation chaincode** (closes R3).
6. **Economic layer** — collateral, pairwise blinding (R6, R7).
7. **Scale only on metrics**: MVCC > 2%, index lag > 5 blocks, PG CPU > 60%.

---

## 12. Decisions **[v1.1 — edge cases specified]**

### Parameters

| Decision | Default |
|---|---|
| Demo `acceptBy` / `cutoffAt` | 60 s / 180 s after propose (production: hours) |
| Auto-settle on `ACCEPTED` | On |
| Trade approval threshold | ₹50M / S$800k |
| JUR-A hours | 09:00–17:00 at UTC+05:30 |
| JUR-B hours | 08:00–18:00 at UTC+08:00 |
| Demo trade time | Inside overlap (≈ 03:30–09:30 UTC); scene 3 deliberately outside |
| Clock tolerance | 120 s |
| Banks hold foreign tokens directly | Yes |
| Chaincode language | Go |

### Edge-case rulings

| Edge case | Ruling |
|---|---|
| Which functions obey operating hours | **Only** the hold inside `proposeTrade` / `acceptTrade`. `settle`, `expire`, `returnHold`, `creditPayee`, `settleDebit` are time-agnostic bookkeeping. |
| Timezone representation | `RULES~` stores fixed UTC offsets. Never IANA names (tzdata drift across builds). |
| `dailyWindowStart` | Midnight at the jurisdiction's offset. |
| Holiday calendar | V2. |
| Rule change mid-trade | Holds validate once at placement and record the version. `settle` never re-validates. Regulator remedy for in-flight concern: freeze blocks *new* holds; it never unwinds a held or settled trade. |
| Freeze vs terminal trades | `freeze` affects `proposeTrade` / `acceptTrade` only. `returnHold` / `creditPayee` ignore `ACCT.status`. |
| Partial credit (one leg credited, other stuck) | Leg status on `TRADELEG~` is `SETTLED-UNCREDITED`; portal shows "in transit"; alert at 2 min; any payee-collection member (payee, its regulator, auditor) can run `creditPayee`. Conservation invariant counts in-transit legs. |
| Collection membership vs whitelist | Onboarding a bank to a currency = new collection = chaincode definition upgrade (MAJORITY). Correct — it's a governance event. `setEligibility` governs trading among *existing* members. |
| Late joiners | No historical private data. Auditor is continuity of record. Stated (R11). |
| Chaincode upgrade with in-flight trades | Upgrades must preserve key schema; no migration in MVP. Procedure: stop proposals → drain to terminal → upgrade. |
| Operator ID in args | Advisory, unauthenticated (T2). |
| Trade maker-checker | Bank's own off-chain control (T4). |
| Refusal spam | No chaincode cap. Every refusal written. API rate-limit is the org's own control; regulator's remedy is `freeze`; alert at 20/5 min/MSP. |
| `settle` vs `expire` race at `cutoffAt` | Both legitimate; ordering decides; either outcome is safe (T3). |

---

## 13. Glossary

| Term | Meaning |
|---|---|
| PvP | Payment-versus-Payment — both legs settle together or not at all |
| Herstatt risk | Paying one leg before receiving the other |
| PDC | Fabric Private Data Collection |
| SBE | State-Based Endorsement — per-key endorsement policy |
| MSP | Membership Service Provider — org identity domain |
| RTGS | Real-Time Gross Settlement — central-bank cash system (simulated) |
| MVCC | Fabric read-set validation; conflicting txs invalidated at commit |
| Hold | On-ledger escrow, returnable only to payer until `settle` |
| In transit | Leg of a `SETTLED` trade not yet credited to payee — determined, not at risk |
| `acceptBy` | Deadline for counterparty to accept; bounds the proposer's free-option exposure |
| `cutoffAt` | Deadline for `settle`; after it anyone can expire |
| Minor units | Paise / cents as `int64` |
