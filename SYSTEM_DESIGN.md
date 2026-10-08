# SYSTEM_DESIGN.md — Cross-Border PvP Settlement Consortium on Hyperledger Fabric
### v2.0 — consolidated after two external reviews

| Field | Value |
|---|---|
| Status | Target design locked; 48h build profile marked per section |
| Companion | `PRD.md` (v1.1 + v1.2 deltas), `SPEC.md` (agent-facing, derived from §4–§6 here) |
| Scope markers | **[FULL]** target design · **[48h]** what is built in the hackathon · **[V2]** deferred with reason |

**Framing rule that drives everything:** the ledger is the system of record for value. API, Postgres, UI are per-institution convenience layers and must never be trusted for settlement truth. If the convenience layer is wrong, the ledger is still right. If the convenience layer is gone, the ledger is still right.

---

## 0. Assumptions & Defaults

| ID | Assumption | Consequence |
|---|---|---|
| A1 | Wholesale only; participants are licensed institutions | Low volume (≤ 20 TPS), privacy and finality > throughput |
| A2 | Two jurisdictions: JUR-A (INR, UTC+05:30), JUR-B (SGD, UTC+08:00) | Operating-hour rules differ; overlap window ≈ 03:30–09:30 UTC |
| A3 | Token = tokenised central-bank reserves; each regulator is sole issuer of its currency, 1:1 backed in its RTGS | Removes inter-bank credit risk from the token itself |
| A4 | Cash leg = RTGS, external to the ledger | **The guarantee ends at the ledger boundary** — §8, §9 R1 |
| A5 | Banks may hold foreign-currency tokens as approved participants | Makes single-platform PvP possible |
| A6 | One consortium auditor org | Simpler; auditor is also a stated risk (§9 R13) |
| A7 | FX rate is agreed off-platform and recorded in the trade | No oracle, no matching engine |
| A8 | Go chaincode | Determinism; `int64` minor units |

---

## 1. Requirements (summary — authoritative list in PRD §5)

| ID | Requirement |
|---|---|
| F1 | Consortium ≥ 5 orgs, own MSP each; no org changes config, deploys code, mints, or settles alone |
| F2 | Regulators mint/burn against RTGS movements, with on-ledger approval evidence and reserve headroom |
| F3 | Per-currency holder eligibility, regulator-controlled |
| F4 | Atomic PvP: both token legs or neither; completion never depends on counterparty's or counterparty-regulator's liveness after settle |
| F5 | Per-jurisdiction rules enforced on-ledger; every refusal committed with reason and rule version, unconditionally |
| F6 | Deterministic timeout: any party can read from the ledger what it committed, can recover, and lost |
| F7 | No double-use of held value |
| F8 | Bank sees **only its own** accounts/holds; regulator sees all of its currency; auditor sees all |
| F9 | Explicit cash leg with reconciliation; redemption never leaves a bank with neither tokens nor cash |
| F10 | Operator UI per institution |
| F11 | Maker-checker for mint/burn/rules/attestation, evidenced on-ledger |
| F12 | Per-jurisdiction circuit breaker |
| F13 | No PII on-ledger |

---

## 2. Core Pattern — Commit-at-Accept → Atomic Settle → Independent Credit

### 2.1 The problem
Fabric gives atomicity within one tx on one channel. Naive single-tx PvP needs endorsers that can read both currencies' private state, which violates F8. HTLCs give the secret-holder a free option. Separate channels per currency have no cross-channel atomicity.

### 2.2 The pattern

```
proposeTrade(T)    proposer's hold placed in the SAME tx    writes coll_<ccy>_<payer>, TRADE~T, TRADELEG~T~A
acceptTrade(T)     counterparty's hold placed in the SAME tx writes coll_<ccy>_<payer>, TRADE~T, TRADELEG~T~B
settle(T)          ONE public tx, endorsed by AND(RegA, RegB) writes TRADE~T = SETTLED ← the only irreversible point
creditPayee(T,L)   credits payee, endorsed by ANY member of the payee's collection  writes payee's own collection only
settleDebit(T,L)   debits payer, endorsed by ANY member of the payer's collection   writes payer's own collection only
returnHold(T,L)    on EXPIRED/CANCELLED, any member of payer's coll                 writes payer's own collection only
```

### 2.3 Why each property holds

| Property | Mechanism |
|---|---|
| Nobody gives anything up before `settle` | Holds can only move to `available` of the **payer** while `TRADE~T ∉ {SETTLED}` |
| `settle` is atomic | Single tx, single key, dual-regulator endorsement |
| Completion doesn't depend on counterparty **or its regulator** | `creditPayee` writes only the payee's collection; the payee's own peer is a member and can endorse. *(Fix from review 2, flaw 2.)* |
| No stand-off / reduced free option | Hold is inside propose and accept; acceptance **is** commitment. Separate `acceptBy` bounds the proposer's option exposure. *(Review 2, flaw 10.)* |
| Both sides don't collide on the same key | Per-leg public keys `TRADELEG~T~A/B`. *(Review 2, flaw 9.)* |
| Freeze can't cause "paid without being paid" | `freeze` blocks new holds only; `creditPayee`/`returnHold` ignore account status for terminal trades. *(Review 2, flaw 2.)* |

### 2.4 Rejected alternatives

| Alternative | Why not |
|---|---|
| HTLC | Secret-holder option window; asymmetric |
| Single-tx two-collection settle | Endorsers would need to read both currencies' private data → breaks F8 |
| Channel per currency | No cross-channel atomicity |
| Per-currency collections | Every bank sees every other bank's balances → breaks F8 *(review 2, flaw 3)* |
| Single `TRADE~` key with `A_HELD/B_HELD` | Self-conflicting MVCC on every trade |

**[48h]** Pattern built in full — it is the thesis.

---

## 3. Network Topology

### 3.1 Organisations

| Org | MSP | Jurisdiction | Peers | Orderer | Notes |
|---|---|---|---|---|---|
| Regulator A | `RegAMSP` | JUR-A | 2 [FULL] / 1 [48h] | ✓ | INR issuer; owns `RULES~JUR-A`, `RESERVE~INR` |
| Regulator B | `RegBMSP` | JUR-B | 2 / 1 | ✓ | SGD issuer |
| Bank A1 | `BankA1MSP` | JUR-A | 2 / 1 | [FULL] | |
| Bank B1 | `BankB1MSP` | JUR-B | 2 / 1 | [FULL] | |
| Auditor | `AuditorMSP` | Consortium | 2 / 1 | ✓ | Member of every collection; no write authority except fallback endorser for fully-determined releases |

Ordering: Raft. **[FULL]** 5 orderers (RegA, RegB, Auditor, A1, B1) tolerating 2 failures. **[48h]** 1 orderer. **[V2]** SmartBFT when Fabric 3 matures (§9 R14).

### 3.2 Channel & chaincode
- One channel `settlement`, one chaincode `settlement-cc` (Go, chaincode-as-a-service).
- Lifecycle policy: `MAJORITY Endorsement` — 3 of 5 orgs must approve a definition.
- Chaincode-level endorsement policy: `OR(any org)` — authority is enforced by **state-based endorsement (SBE) on keys** plus chaincode MSP checks, not by the blanket policy.
- Chaincode package hash pinned in each org's deployment; mismatch fails that org's readiness probe.

### 3.3 Collections — per bank per currency *(review 2, flaw 3)*

| Collection | Members | Contents |
|---|---|---|
| `coll_INR_A1` | RegA, A1, Auditor | `ACCT~INR~A1`, `HOLD~INR~*` where A1 is payer, `ISSUANCE~INR~*` for A1 |
| `coll_INR_B1` | RegA, B1, Auditor | … |
| `coll_SGD_A1` | RegB, A1, Auditor | … |
| `coll_SGD_B1` | RegB, B1, Auditor | … |
| `_implicit_org_<MSP>` | that org | `TRADEDETAIL~T`, refusal detail records |

Config: `requiredPeerCount: 0` [48h] / `1` [FULL]; `maxPeerCount: 3`; `blockToLive: 0`; `memberOnlyRead: true`; `memberOnlyWrite: true`; `endorsementPolicy: OR(members)`.

Growth: O(banks × currencies), not O(n²). Onboarding a bank to a currency = new collection = chaincode definition upgrade = MAJORITY vote. That is a governance event and should be.

### 3.4 Topology diagram

```mermaid
flowchart TB
  subgraph JURA["JUR-A"]
    RA[RegA peer + orderer]
    A1[BankA1 peer]
  end
  subgraph JURB["JUR-B"]
    RB[RegB peer + orderer]
    B1[BankB1 peer]
  end
  AU[Auditor peer + orderer]
  CH{{channel: settlement / settlement-cc}}
  RA & A1 & RB & B1 & AU --- CH
  cINRA1[(coll_INR_A1: RegA,A1,Aud)]
  cINRB1[(coll_INR_B1: RegA,B1,Aud)]
  cSGDA1[(coll_SGD_A1: RegB,A1,Aud)]
  cSGDB1[(coll_SGD_B1: RegB,B1,Aud)]
  CH --- cINRA1 & cINRB1 & cSGDA1 & cSGDB1
```

---

## 4. Ledger Data Model
All amounts `int64` minor units. All times are the tx timestamp in Unix seconds. All private payloads carry a 32-byte random salt.

| Key | Location | SBE (who may write) | Fields |
|---|---|---|---|
| `ACCT~<ccy>~<bank>` | `coll_<ccy>_<bank>` | any member (chaincode gates by fn) | `available`, `held`, `status` (ACTIVE/FROZEN), `dailyOutflow`, `dailyWindowStart`, `salt` |
| `HOLD~<ccy>~<ref>` | payer's `coll_<ccy>_<bank>` | any member | `ref` (tradeId or redemptionId), `kind` (TRADE/REDEMPTION), `amount`, `payeeMsp`, `expiresAt`, `ruleVersion`, `status` (HELD/RETURNED/DEBITED), `salt` |
| `ISSUANCE~<ccy>~<rtgsRef>` | `coll_<ccy>_<bank>` | issuing regulator | `type` (MINT/BURN), `bank`, `amount`, `rtgsRef`, `approvedBy[2]` (cert serials — on-ledger, not transient), `ts` |
| `TRADE~<T>` | public | `AND(RegA, RegB)` after creation | `status`, `proposerMsp`, `counterpartyMsp`, `acceptBy`, `cutoffAt`, `legA{ccy,payerMsp,payeeMsp,holdHash}`, `legB{…}`, `version` |
| `TRADELEG~<T>~<A\|B>` | public | `OR(leg regulator, leg payer, auditor)` | `holdStatus` (NONE/HELD/DEBITED/RETURNED), `creditStatus` (NONE/CREDITED), `ruleVersion` |
| `TRADEDETAIL~<T>` | implicit colls of payer, payee, auditor | that org | `amountA`, `amountB`, `fxRate`, `reference`, `operatorRefs`, `salt` |
| `RULES~<jur>` | public | owning regulator | `version`, `opHoursStartMin`, `opHoursEndMin`, `utcOffsetMin` (fixed offset, never IANA), `maxTxAmount`, `maxDailyPerAcct`, `maxDailyMint`, `eligibleMsps[]`, `halted`, `approvedBy[2]` |
| `RESERVE~<ccy>` | public | issuing regulator | `rtgsBalance`, `statementRef`, `asOf`, `approvedBy[2]` |
| `REFUSAL~<txId>` | public (compact) | any | `jurisdiction`, `ruleVersion`, `reasonCode`, `invokerMsp`, `acctRef` = HMAC(regKey, acctId), `ts` |
| `REFUSALDETAIL~<txId>` | invoker's implicit coll + auditor | invoker | full args, account, amount |
| `HALT~<jur>` | — | — | (folded into `RULES~.halted`) |

No PII anywhere on-ledger. `operatorRefs` are opaque OIDC subjects. (Review 3, #10.) No `frozenAccts[]` in public rules — freeze is `ACCT.status` inside the bank's own collection. (Review 2, flaw 8.)

---

## 5. Chaincode `settlement-cc`

### 5.1 Function catalogue

| Function | Caller MSP check | Endorsement effectively required | Writes | Notes |
|---|---|---|---|---|
| `attestReserve(ccy, balance, stmtRef, approver2)` | issuing regulator | regulator (SBE on RESERVE~) | `RESERVE~` | 2 distinct cert serials; `approver2` is a second regulator identity's cert serial — [FULL] verified via signature in transient; [48h] trusted from API (T1) |
| `updateRules(jur, rules, approver2)` | owning regulator | regulator (SBE) | `RULES~` | `version++` |
| `setEligibility(ccy, msp, bool)` | issuing regulator | regulator | `RULES~.eligibleMsps` | [V2] — [48h] eligibility = collection membership |
| `freeze(ccy, bank, bool)` | issuing regulator | regulator + member of that coll | `ACCT~.status` | Affects new holds only |
| `mint(ccy, bank, amount, rtgsRef, approver2)` | issuing regulator | regulator | `ACCT~`, `ISSUANCE~` | `ISSUANCE~` must not exist; eligible; Σsupply + amount ≤ `RESERVE.rtgsBalance` else `REFUSED(EXCEEDS_RESERVE)`; `maxDailyMint` |
| `requestBurn(ccy, bank, amount) → redId` | bank | bank's coll member | `HOLD~ccy~RED-id` (kind=REDEMPTION), `ACCT~` | Redemption via hold (review 3, #4) |
| `confirmBurn(redId, rtgsRef, approver2)` | issuing regulator | regulator | `HOLD~ → DEBITED`, `ACCT~.held -=`, `ISSUANCE~ BURN` | after RTGS payout webhook |
| `cancelBurn(redId)` | anyone in coll | member | `HOLD~ → RETURNED`, `ACCT~.available +=` | payout failed/timed out; also auto after `expiresAt` |
| `proposeTrade(T, legA, legB, acceptBy, cutoffAt)` | proposer = legA payer | proposer's coll member for hold + public writes | `HOLD~`, `ACCT~`, `TRADE~`, `TRADELEG~T~A`, `TRADEDETAIL~`; sets SBE on `TRADE~` to `AND(RegA,RegB)` | rules check on proposer's leg → or `REFUSAL~` |
| `acceptTrade(T)` | counterparty = legB payer | counterparty's coll member | `HOLD~`, `ACCT~`, `TRADE~ → ACCEPTED`, `TRADELEG~T~B` | rejected if `ts ≥ acceptBy`; rules check → or `REFUSAL~` |
| `cancelTrade(T)` | proposer | — | `TRADE~ → CANCELLED` | only while `PROPOSED` |
| `settle(T)` | anyone | `AND(RegA, RegB)` via SBE | `TRADE~ → SETTLED` | asserts both `TRADELEG.holdStatus = HELD`, hashes match, `ts < cutoffAt`, not halted-at-settle? No — settle ignores halted (terminal completion always allowed) |
| `expireTrade(T)` | anyone | per SBE — see §5.4 | `TRADE~ → EXPIRED` | iff `ts ≥ cutoffAt`, or `ts ≥ acceptBy ∧ status = PROPOSED` |
| `settleDebit(T, leg)` | anyone | any member of payer's coll | `HOLD~ → DEBITED`, `ACCT~.held -=`, `TRADELEG.holdStatus` | iff `TRADE~ = SETTLED`; idempotent |
| `creditPayee(T, leg)` | anyone | any member of payee's coll | `ACCT~.available +=`, `TRADELEG.creditStatus` | iff `TRADE~ = SETTLED ∧ hash matches`; idempotent; ignores `ACCT.status` |
| `returnHold(T, leg)` | anyone | any member of payer's coll | `HOLD~ → RETURNED`, `ACCT~.available +=`, `TRADELEG` | iff `TRADE~ ∈ {EXPIRED, CANCELLED}`; idempotent; ignores `ACCT.status` |
| `getAccount`, `getTrade`, `listTrades`, `getRefusals`, `getTradeHistory` | per visibility | — | — | `getTradeHistory` = `GetHistoryForKey` across public + every PDC the caller is in |

### 5.2 State machine

```mermaid
stateDiagram-v2
  [*] --> PROPOSED: proposeTrade (proposer's hold placed)
  PROPOSED --> ACCEPTED: acceptTrade (counterparty's hold placed) [ts < acceptBy]
  PROPOSED --> CANCELLED: cancelTrade (proposer)
  PROPOSED --> EXPIRED: expireTrade [ts ≥ acceptBy]
  ACCEPTED --> SETTLED: settle [AND(RegA,RegB), ts < cutoffAt]
  ACCEPTED --> EXPIRED: expireTrade [ts ≥ cutoffAt]
  SETTLED --> [*]: settleDebit + creditPayee per leg — bookkeeping, any single collection member
  EXPIRED --> [*]: returnHold per held leg — any single collection member
  CANCELLED --> [*]: returnHold for proposer's leg
```

Leg bookkeeping (`DEBITED`, `CREDITED`, `RETURNED`) lives on `TRADELEG~`, never on `TRADE~`. Terminal `TRADE~` states are never rewritten.

### 5.3 Hard rules (each has a Go unit test)
1. `int64` minor units; no floats; no map iteration in any path that writes state.
2. Time = `GetTxTimestamp()` only in logic. See §9 T3 for the wall-clock tolerance.
3. Refusals are committed successful txs returning `{status:"REFUSED", reasonCode, ruleVersion}` and writing `REFUSAL~` + `REFUSALDETAIL~`. No cap. (Review 2, flaw 7.)
4. No path credits a payee unless `TRADE~T = SETTLED`. No path returns funds to a payer unless `TRADE~T ∈ {EXPIRED, CANCELLED}` (or redemption hold cancelled).
5. `available ≥ 0 ∧ held ≥ 0` after every tx.
6. Conservation per currency: `Σ available + Σ held + Σ in-transit(settled, undebited/uncredited) == Σ mints − Σ burns`.
7. Private payloads salted; public `acctRef` is HMAC with a regulator-held key.
8. `freeze`, `halted`, and operating hours gate new holds only; `settle`, `expire`, `settleDebit`, `creditPayee`, `returnHold`, `cancelBurn` always run.
9. `settle` never re-validates rules; each hold records the `ruleVersion` it passed under.
10. `mint` refuses beyond attested reserve headroom.

### 5.4 Endorsement mechanics — why scene 5 is true
`TRADE~T` gets SBE `AND(RegA, RegB)` set inside `proposeTrade`. That governs subsequent writes: `settle`, `expire`, `cancel`. Problem: `expire` and `cancel` would then also need both regulators. Resolution: split the settle flag off.
- `TRADE~T` — SBE `OR(RegA, RegB, Auditor, proposer, counterparty)` — status transitions except `SETTLED`
- `TRADESETTLE~T` — SBE `AND(RegA, RegB)` — written once by `settle`; existence = settled
- `settleDebit`/`creditPayee`/`returnHold` read `TRADESETTLE~T` / `TRADE~T.status` and write only their one collection; collection policy `OR(members)` → the payee's own peer suffices.

**[48h] fallback if SBE fights you past H14:** chaincode-level policy `OR(any)`; `settle` verifies two signatures over `hash(T)` from RegA and RegB identities passed in transient. Weaker (signature check in chaincode vs. endorsement), demoable, and stated on the shortcuts slide.

### 5.5 Refusal pattern

```go
func refuse(ctx, jur string, code string, acct string, detail any) (Result, error) {
    rv := loadRules(jur).Version
    ref := hmacAcct(jur, acct)                 // key from regulator transient at rules time [FULL]; static per-jur demo key [48h]
    putState("REFUSAL~"+txID, {jur, rv, code, invokerMSP, ref, ts})
    putPrivate(implicitColl(invokerMSP), "REFUSALDETAIL~"+txID, detail)
    putPrivate(implicitColl(AuditorMSP), "REFUSALDETAIL~"+txID, detail)   // auditor copy
    return Result{Status:"REFUSED", Reason:code, RuleVersion:rv}, nil        // nil error → tx COMMITS
}
```

Spam economics: a refusal is ~200 B and requires a valid member identity. The remedy is the spammer's own regulator's `freeze`. API rate-limit is the org's own control. Alert at 20 refusals / 5 min / MSP.

### 5.6 Time handling
- All comparisons use `txTs = GetTxTimestamp()`.
- Operating hours: `localMin = ((txTs + utcOffsetMin*60) mod 86400) / 60`; in-window iff `start ≤ localMin < end`.
- Daily window: midnight at `utcOffsetMin`.
- Rules store fixed offsets; no tzdata in chaincode. Holiday calendars [V2].
- Wall-clock tolerance (§9 T3): endorser compares `txTs` to `time.Now()` with 120 s tolerance; mismatch near boundary → endorsement failure → client retry. Not deterministic by construction; deliberately tolerated.
- **[48h]** Scene 3 narrows the JUR-B rule window to exclude "now" (which also demonstrates rule versioning) — clean, zero hacks.

---

## 6. Privacy & Visibility Model

| Data | A1 | B1 | RegA | RegB | Auditor | Public channel |
|---|---|---|---|---|---|---|
| A1's INR balance/holds | ✓ | ✗ | ✓ | ✗ | ✓ | ✗ |
| A1's SGD balance/holds | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ |
| Trade amounts, FX, reference | parties | parties | ✗* | ✗* | ✓ | ✗ |
| Trade existence, parties' MSPs, status, deadlines, hashes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ — accepted metadata leak (R7) |
| Rules per jurisdiction | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (deliberate — counterparty must be able to verify) |
| Refusal: reason, rule version, HMAC'd acct ref | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (R5) |
| Refusal detail | invoker | — | — | — | ✓ | ✗ |
| Freeze status | that bank | — | its regulator | — | ✓ | ✗ |
| Mint/burn approvals | that bank | — | its regulator | — | ✓ | ✗ |
| Reserve attestation | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

*\* Regulators see hold amounts in their currency's collections, so they can infer leg amounts for their own currency. They cannot see the other currency's amount or the FX rate.*

---

## 7. Per-Organisation Stack ("member-node")

| Component | [FULL] | [48h] |
|---|---|---|
| **API** | NestJS, `@hyperledger/fabric-gateway`, OIDC JWT (Keycloak), RBAC, `Idempotency-Key`, rate limits, maker-checker | Express, Gateway SDK, identity selected by `X-Operator` header, POST /invoke/:fn, GET /query/:fn passthrough |
| **Worker** | Separate process: block indexer → Postgres; jobs table SKIP LOCKED; expiry scanner; auto-settle/credit/return | `setInterval` (10 s) inside API: `listTrades` → submit settle/settleDebit/creditPayee/expireTrade/returnHold/cancelBurn as applicable |
| **Read model** | Postgres 16 — rebuildable from block 0; `as_of_block` on every row; periodic index-vs-ledger reconciler | None — all reads hit chaincode queries. Demo volume is tens of records |
| **Wallet** | Vault Transit / HSM PKCS#11 for regulator identities | Encrypted filesystem wallet with cryptogen identities (`a1-trader`, `a1-approver`, `regA-operator`, `regA-approver`, …) |
| **Identity** | Fabric CA per org; per-operator X.509; approver-side signing | Pre-generated; operator ref in tx args, unauthenticated (T2) |
| **Audit log** | Postgres `audit_log`: login, approve/reject, every submit with operator sub + tx_id | API stdout JSON log per submit |
| **UI** | React/Vite; trader, approver, regulator, auditor screens; "verify against ledger" | Static Vanilla JS + Tailwind served by API (`api/public/`) bound to Stitch screens; accounts, trades, actions, refusal reasons, in-transit indicator. Every read is the ledger |
| **Observability** | Prometheus + Grafana + Loki; alert set in §12 | docker logs; optional Prometheus on peer `/metrics` |

Design rules that hold in both profiles: the API only signs with its own org's identities; the worker/interval proposes, chaincode decides; nothing off-chain is a source of truth.
Trust statement T1 applies: within an org, the API + wallet is a trusted component. See §9.

---

## 8. Cash Leg

### 8.1 Issuance (mint)

```mermaid
sequenceDiagram
  participant A1 as Bank A1
  participant RTGS as RTGS-A
  participant RA as RegA API
  participant RA2 as RegA approver
  participant CC as settlement-cc
  RA->>CC: attestReserve(INR, balance, stmtRef, approver2)  [2 sigs]
  A1->>RTGS: transfer ₹100M → TOKEN RESERVE, ref R
  RTGS-->>RA: webhook credit {R, A1, 100M}  [FULL: HMAC; 48h: typed in]
  A1->>RA: mint request {acct, 100M, R}
  RA->>RA: match → approval request
  RA2->>RA: approve
  RA->>CC: mint(INR, A1, 100M, R, approver2)
  CC->>CC: ISSUANCE~INR~R absent · eligible · Σsupply+100M ≤ RESERVE · daily cap
  CC-->>RA: VALID (or REFUSED(EXCEEDS_RESERVE))
```

Invariant (reconciler, [FULL] nightly / [48h] button): `Σ supply(INR) == RESERVE~INR.rtgsBalance == RTGS reserve account`. Any break → `reserve_vs_token_delta ≠ 0` → page; mint endpoints return 503 until cleared.

### 8.2 Redemption via hold (review 3, #4 — replaces burn-then-pay)

```
requestBurn(SGD, B1, 1.6M)        → HOLD~SGD~RED-7 (REDEMPTION), B1.available -= , B1.held +=
RegB pays out via RTGS-B           (off-chain)
  success → webhook → confirmBurn(RED-7, rtgsRef, approver2) → held -= , ISSUANCE~ BURN
  failure / timeout → cancelBurn(RED-7) → held → available
```

| Outcome | Bank has | Regulator has | Supply vs reserve |
|---|---|---|---|
| Payout ok, burn confirmed | cash | nothing extra | balanced |
| Payout ok, confirmBurn not yet run | cash + held tokens (unspendable) | paid | supply over-states by held amount — counted as "pending burn" in conservation |
| Payout failed, cancelBurn | tokens back | nothing paid | balanced |

Bank never ends with neither. Regulator never pays against unlocked tokens. Residual R1 exposure is now only the mint side (RTGS credit received, mint delayed) — the regulator's exposure, not the bank's.

### 8.3 Reserve attestation (T5)
`RESERVE~<ccy>` is the issuing regulator's 2-signature statement. It makes the backing claim on-ledger and auditable, not independently true. [V2] RTGS-signed attestation or auditor co-signature.
**[48h]** No RTGS simulator. `rtgsRef` is a typed string; `attestReserve` + `mint` + headroom refusal are built; `requestBurn`/`confirmBurn`/`cancelBurn` are cut (scene 6 shows the mint-side only).

---

## 9. Trust Model & Security

### 9.1 Trust statements (say these before judges ask)

| ID | Statement |
|---|---|
| **T1** | Each org's API + wallet is trusted within that org. A compromised bank API can act as any operator of that bank, including maker and checker. It cannot sign for another org, cannot write another org's collections, cannot satisfy `AND(RegA, RegB)`. Closing this needs approver-side signing + HSM [V2]. |
| **T2** | Operator identity in tx args is unauthenticated at ledger level. Auditor sees org-level truth; operator attribution is advisory and lives in the org's audit_log. |
| **T3** | Chaincode time is client-chosen `GetTxTimestamp()`, bounded by a 120 s wall-clock tolerance at endorsers that is not strictly deterministic. The only outcome-sensitive race — settle vs expire at `cutoffAt` — has two safe outcomes. Fabric has no trusted time. |
| **T4** | Trade maker-checker above threshold is the bank's own off-chain control. |
| **T5** | `RESERVE~` is the regulator's signed word, not independent proof. |
| **T6** | In MVP a stolen regulator wallet can attest any reserve and mint up to `maxDailyMint`. The daily cap and the auditor's comparison with the RTGS statement are the only controls. HSM + approver-side signing + RTGS-signed attestation close this [V2]. |
| **T7** | We require both regulators online to start finishing a trade and neither online to complete it. That asymmetry is the design: liveness traded for safety at settle, then independence. |

### 9.2 Authorization layers
1. API RBAC by role [FULL] / header [48h]
2. Org scoping — API signs only with its own org's identities
3. Chaincode MSP + attribute checks — the final authority
4. SBE on `TRADESETTLE~`, `RULES~`, `RESERVE~`, `ISSUANCE~`
5. Collection membership — write requires member endorsement; read requires membership
6. Lifecycle MAJORITY for chaincode/channel changes

### 9.3 Attack vectors

| Attack | Mitigation [FULL] | [48h] status |
|---|---|---|
| Stolen regulator key → unlimited mint | HSM; approver-side 2nd signature; `ISSUANCE~` tied to RTGS ref; `RESERVE~` headroom; `maxDailyMint`; auditor RTGS comparison | Cap + headroom + auditor only (T6) |
| Rogue org upgrades chaincode | MAJORITY lifecycle; package hash pinned; auditor alerts on definition change | MAJORITY only |
| API compromise forges approvers | Approvers sign on own device; chaincode verifies signatures against pre-registered approver certs | Not mitigated — T1 |
| Replay | Fabric nonce in tx ID | ✓ |
| Clock manipulation | 120 s tolerance; regulator always endorses holds in its currency; NTP | ✓ (tolerance) |
| MVCC double-spend | Validation invalidates second tx; retry re-reads balance | ✓ |
| Hash brute-force on small amounts | Salted private payloads; HMAC'd account refs | ✓ |
| Probing rule boundaries via refusals | Rules are public anyway; refusal detail private; HMAC'd refs; rate alert | ✓ (R5 residual: reason code public) |
| Auditor compromise | Hardened peer; read-only identities; no API exposed; [V2] per-jurisdiction auditors with hash-only consortium auditor | Hardened Compose profile (R13) |
| Index tampering | Index is cache; `as_of_block`; verify-against-ledger; reconciler | N/A — no index |
| Refusal spam | Unconditional refusals; regulator freeze; API rate limit; alert | ✓ |
| Freeze-to-grief after settle | `freeze` gates new holds only | ✓ |
| Orderer censorship / reorder | 5 orderers across 5 orgs; Raft is CFT not BFT; only sensitive race is settle vs expire, both safe; [V2] BFT | 1 orderer — stated (R14) |
| Chaincode bug | Unit + invariant tests; `RULES~.halted` per-jurisdiction circuit breaker; MAJORITY corrective upgrade; immutable history makes bugs attributable | halt + tests |

### 9.4 Privacy law
No PII on-ledger (F13). Operator identifiers are opaque OIDC subjects. Names, emails, IPs live in Keycloak and Postgres audit_log and are deletable. On-ledger records are institutional and subject to financial-record retention, not erasure rights. `blockToLive = 0` is therefore compatible.

---

## 10. Failure Handling

### 10.1 Party-level failure matrix (the deliverable)

| # | Failure moment | A1 determines on-ledger | A1 recovers | A1 loses |
|---|---|---|---|---|
| 1 | B1 never accepts; `acceptBy` passes | `TRADE~T = PROPOSED`, `TRADELEG~A = HELD` | ₹100M via `returnHold` from its own peer | Liquidity for the accept window |
| 2 | Both held, no settle before `cutoffAt` | `ACCEPTED`, both hashes, → `EXPIRED` | Own funds, own peer | Nothing |
| 3 | settle committed; B1 and RegB both dark | `TRADESETTLE~T` present, RegA + RegB signatures | S$1.6M via `creditPayee(SGD)` endorsed by its own peer | Nothing |
| 4 | RegB dark before settle | No RegB endorsement → `EXPIRED` | Own funds | Trade opportunity, never principal |
| 5 | RegB freezes A1's SGD between settle and credit | `FROZEN + SETTLED` | S$1.6M — freeze doesn't gate `creditPayee` | Nothing |
| 6 | Two proposals from one account in one block | Second = `MVCC_READ_CONFLICT` → retry → `REFUSED(INSUFFICIENT)` | n/a | Nothing |
| 7 | RTGS webhook duplicated | `ISSUANCE~` uniqueness | n/a | Nothing |
| 8 | Regulator mints beyond attested reserve | `REFUSED(EXCEEDS_RESERVE)` | n/a | Nothing (T5/T6 caveat) |
| 9 | Redemption payout fails | `HOLD~ RED` present | Tokens via `cancelBurn` | Nothing (was: cash-leg exposure) |
| 10 | Redemption paid, confirmBurn delayed | Tokens held, cash received | n/a — regulator runs `confirmBurn` | Nothing (regulator's exposure) |

### 10.2 Operational failure matrix

| Failure | Effect | Detection | Recovery | Corruption prevention |
|---|---|---|---|---|
| Postgres down (one org) [FULL] | That org's reads/writes 503; ledger unaffected | readiness | restart; resume from `index_checkpoint`; worst case `reindex` | index is derived |
| Peer down (org's only peer) | Org can't endorse/submit; its regulator's absence stalls new holds + settles in that currency → trades expire safely; already-settled legs still credit at other members | metrics | restart; gossip catch-up | expiry semantics |
| Orderer minority down [FULL] | none | Raft metrics | auto | Raft |
| Orderer majority down / sole orderer down [48h] | no blocks; writes hang | height stall alert | restore; expiries evaluated honestly on resume | no tx without quorum |
| MVCC conflict | second tx invalid | validation code | retry ×3 with jitter | double-spend guard |
| Endorsement mismatch (clock) | tx not submitted | gateway error | retry; alert if persistent | nothing written |
| Worker / interval crash | automation pauses | job age / alert | restart; all jobs idempotent; any member can trigger manually | ledger rejects re-settle/re-credit |
| API crash after submit | operator sees timeout | indexer / poll | idempotency replay or re-query | ledger truth wins |
| Settled, leg uncredited > 2 min | expected transitional | `legs_in_transit` alert | payee, its regulator, or auditor runs `creditPayee` | determined by `TRADESETTLE~` |
| Chaincode bug | wrong logic | invariant checker | `halted = true` per jurisdiction; MAJORITY corrective upgrade | immutable, attributable |
| Network partition between jurisdictions | settles fail; new holds in each currency continue locally | peer connectivity | trades expire; heal | both-regulator rule |
| Chaincode upgrade with in-flight trades | — | — | stop proposals (`halted`) → drain to terminal → upgrade; key schema preserved; no migration [MVP] | — |

---

## 11. Data Flows

### 11.1 PvP trade

```mermaid
sequenceDiagram
  participant A1 as Bank A1 (sells INR)
  participant CC as settlement-cc
  participant B1 as Bank B1 (sells SGD)
  participant RA as RegA
  participant RB as RegB
  A1->>CC: proposeTrade(T, legA 100M INR A1→B1, legB 1.6M SGD B1→A1, acceptBy, cutoffAt)
  Note over CC: rulesA ✓ → HOLD~INR~T in coll_INR_A1 · TRADE~T PROPOSED · TRADELEG~T~A HELD · TRADEDETAIL~T → implicit(A1,B1,Aud)
  B1->>CC: acceptTrade(T)
  Note over CC: ts<acceptBy · rulesB ✓ → HOLD~SGD~T in coll_SGD_B1 · TRADE~T ACCEPTED · TRADELEG~T~B HELD
  A1->>CC: settle(T)   [endorsed RegA ∧ RegB]
  Note over CC: both legs HELD · hashes ✓ · ts<cutoffAt → TRADESETTLE~T  ← ATOMIC
  par leg A (INR) — any member of each collection
    A1->>CC: settleDebit(T,A)  → coll_INR_A1: A1.held −= 100M
    B1->>CC: creditPayee(T,A)  → coll_INR_B1: B1.available += 100M
  and leg B (SGD)
    B1->>CC: settleDebit(T,B)  → coll_SGD_B1: B1.held −= 1.6M
    A1->>CC: creditPayee(T,B)  → coll_SGD_A1: A1.available += 1.6M
  end
```

### 11.2 Refusal
`acceptTrade` at tx-ts 23:04 SGT → `RULES~JUR-B` v3 → outside 08:00–18:00 → `REFUSAL~txid{JUR-B, v3, OUTSIDE_OPERATING_HOURS, BankB1MSP, HMAC(acct)}` + `REFUSALDETAIL~` to B1 implicit + auditor → return `{REFUSED}` → tx commits → UI shows reason + rule version; no balance change.

### 11.3 Scene 5 — settled, then JUR-B goes dark
`settle` commits (block N) → `docker stop RegB + B1` → A1 submits `creditPayee(T, B)` → A1's peer endorses (member of `coll_SGD_A1`), Auditor peer receives private data (`requiredPeerCount: 0` tolerates RegB absence) → `A1.available += 1.6M` → RegB/B1 restart, catch up via gossip, `settleDebit(T,B)` runs for B1's leg.

---

## 12. Observability
- **Metrics:** Fabric native (`ledger_blockchain_height`, `endorser_proposal_duration`, `gossip_privdata_*`); API `fabric_submit_duration_seconds{fn}`, `fabric_tx_validation_total{code}`, `refusals_total{reason,jur}`, `trades_by_status`, `legs_in_transit{ccy}`, `reserve_headroom{ccy}`, `redemption_holds_open{ccy}`, `index_lag_blocks` [FULL].
- **Alerts [FULL]:** height stall > 60 s (page); `reserve_vs_token_delta ≠ 0` (page regulator); settled-uncredited > 2 min; MVCC > 5 %/5 min; refusals > 20/5 min/MSP; redemption hold open > 1 h; any peer down.
- **Logs:** pino JSON, trace_id, never private amounts above debug. [FULL] Loki. [48h] stdout.

---

## 13. Deployment

| Dimension | [48h] | [FULL] |
|---|---|---|
| **Topology** | Docker Compose: 5 orgs × 1 peer, 1 orderer, cryptogen, ccaas, 5 API containers, 1 static UI served per API | Per-org VMs / k3s; 2 peers; Fabric CA; Vault; 5 orderers; managed Postgres |
| **Bring-up** | `make up` < 5 min; `make smoke` runs scenes | Helm/Bevel; CI: lint → unit → ephemeral network → integration → staging auto → prod manual per org |
| **Chaincode release** | script | CI builds package + hash; each org `approveformyorg` independently — governance, not CI |
| **Auditor** | separate Compose profile, no API port exposed | hardened enclave |

---

## 14. Performance & Scalability (brief)
Ordering ceiling ≈ 300–500 TPS with PDCs; wholesale volume ≈ 20 TPS. Hot keys: per-leg `TRADELEG~` removes the propose/accept collision; `ACCT~` is hot per bank — mitigate with multiple operating accounts per bank and API-side per-account serialisation [FULL]. `BatchTimeout` 500 ms–1 s. Scale triggers: MVCC > 2 %, index lag > 5 blocks, PG CPU > 60 %. Stage 2/3 unchanged from original design; Token SDK (UTXO) remains the V2 answer to hot keys.

---

## 15. Edge-Case Rulings

| Case | Ruling |
|---|---|
| Which functions obey operating hours / halted / freeze | Only the holds inside `proposeTrade`, `acceptTrade`, and `requestBurn`, plus `mint`. Everything terminal always runs |
| Timezones | Fixed UTC offsets in `RULES~`; never IANA |
| Daily window | Midnight at jurisdiction offset |
| Holidays | [V2] |
| Rule change mid-trade | Holds validate once; record version; `settle` never re-validates |
| Partial credit | Leg shows in-transit; alert at 2 min; payee / its regulator / auditor can credit |
| Collection membership vs whitelist | Onboarding = new collection = MAJORITY upgrade (correct). `eligibleMsps` governs existing members |
| Late joiners | No historical private data; auditor is continuity of record |
| Chaincode upgrade | Schema-preserving only; halted → drain → upgrade |
| `settle` vs `expire` at `cutoffAt` | Both legitimate; ordering decides; both safe |
| Operator ID in args | Advisory (T2) |
| Refusal spam | No cap; freeze; rate alert |
| PII | None on-ledger (§9.4) |

---

## 16. Known Gaps & V2 Roadmap

| ID | Gap | MVP posture | V2 |
|---|---|---|---|
| R1 | Mint-side cash lag (RTGS credit → mint) | Regulator's exposure; reconciler | Pre-funded / RTGS-side escrow |
| R2 | Reserve self-attested (T5, T6) | 2-sig on-ledger; cap; auditor compare | RTGS-signed or auditor co-sign |
| R3 | Both regulators run identical code | Own SBE state; settle needs both | Per-jurisdiction validation cc via cc-to-cc |
| R5 | Public refusal reason code | HMAC refs; private detail | Public = REFUSED only |
| R6 | Acceptor's free option in `acceptBy` window | Short acceptBy; accept = commit | Collateral |
| R7 | Public trade metadata | Accepted | Pairwise blinding |
| R8 | File wallet, cryptogen, shared org identity | T1, T2 | Fabric CA, per-operator X.509, HSM, approver-side signing |
| R9 | 1 peer / 1 orderer [48h] | Liveness only | 2 peers, 5 orderers |
| R10 | Legal finality | Out of scope | Legal workstream |
| R11 | Late joiners lack history | Auditor continuity | Snapshot attestation |
| R12 | `dailyOutflow` hot key | Accepted | Per-day bucket |
| R13 | Auditor = total read exposure | Hardened, read-only, no write authority | Per-jurisdiction auditors; hash-only consortium auditor |
| R14 | Raft CFT, orderer operators can delay/reorder | Only sensitive race is safe both ways | BFT |
| R15 | 48h timeline | H4/H12/H18 checkpoints; 4-org and transient-signature fallbacks | — |

**V2 order:** (1) redemption + reserve hardening, (2) Fabric CA + approver-side signing + HSM, (3) 2 peers / 5 orderers / BFT, (4) per-jurisdiction validation cc, (5) economic layer, (6) scale on metrics.

---

## 17. Build Profile Summary

| Area | [48h] builds | Deferred |
|---|---|---|
| **Network** | 5 orgs, 1 orderer, 4 collections, ccaas, MAJORITY | 5 orderers, Fabric CA, 2 peers |
| **Chaincode** | `attestReserve`, `updateRules`, `freeze`, `mint`, `proposeTrade`, `acceptTrade`, `cancelTrade`, `settle`, `expireTrade`, `settleDebit`, `creditPayee`, `returnHold`, queries, refusal pattern, SBE on `TRADESETTLE~`/`RULES~`/`RESERVE~`, `halted` | `requestBurn`/`confirmBurn`/`cancelBurn`, `setEligibility`, daily limits |
| **Off-chain** | Express passthrough API ×5, header identity, 10 s interval automation | Postgres, worker, Keycloak, idempotency, RTGS sims, webhooks, reconciler |
| **UI** | One page per org bound to Stitch screens (`api/public/`) | 4 separate full-stack role portals |
| **Tests** | Go unit tests for hard rules + matrix rows 1–6; `smoke.sh` for scenes 1–5 | CI, load, chaos |
| **Demo** | Scenes 2, 3, 4, 5 guaranteed; 1, 6 (mint-side), 7 if H18 passes | — |