# API.md — per-org member-node API

Owner: api agent. Directory: `api/`. Node 20, Express, ESM, `@hyperledger/fabric-gateway`, `@grpc/grpc-js`, `pino`.
One image, five containers; behaviour driven by env.

## 1. Env

| Var | Example | Notes |
|---|---|---|
| `ORG` | `banka1` | one of rega, regb, banka1, bankb1, auditor |
| `MSP_ID` | `BankA1MSP` | |
| `PEER_ENDPOINT` | `peer0.banka1.consortium.local:9051` | |
| `PEER_TLS_CA` | path to peer TLS CA cert | |
| `WALLET_DIR` | `/wallet` | contains `<identity>/cert.pem` and `<identity>/key.pem` copied from cryptogen users |
| `IDENTITIES` | `a1-trader,a1-approver` | comma list present in wallet |
| `DEFAULT_IDENTITY` | `a1-trader` | used when `X-Operator` header is absent |
| `AUTOMATION` | `true` | enable the 10 s loop |
| `PORT` | `3000` | |

## 2. Identity selection (demo-only, disclosed)
Header `X-Operator: <identity>`; must be in `IDENTITIES` else 403. One Gateway connection per identity, created at boot and cached. **This is not authentication**; the README says so.

## 3. Routes — exactly these

All responses JSON. Chaincode `Result` is returned as-is on 200. Go errors → 409 `{error: "<message>"}`. Gateway/endorsement errors → 502 with the gRPC details string.

| Method | Path | Body | Submit/Evaluate | `endorsingOrganizations` |
|---|---|---|---|---|
| GET | `/health` | | | |
| GET | `/me` | | | returns `{org, msp, identities, default}` |
| GET | `/accounts` | | evaluate `GetAccount` for each ccy where this org is a member (banks: both ccys for self; regulators: both banks in own ccy; auditor: all 4) | own |
| GET | `/trades` | | evaluate `ListTrades` | own |
| GET | `/trades/:id` | | evaluate `GetTrade` | own |
| GET | `/trades/:id/history` | | evaluate `GetTradeHistory` | own |
| GET | `/refusals` | | evaluate `ListRefusals` | own |
| GET | `/rules/:jur`, `/reserve/:ccy`, `/supply/:ccy` | | evaluate | own |
| POST | `/trades` | `{tradeId?, ccyA, amountA, ccyB, amountB, cparty, acceptBySec, cutoffSec, fxRate, reference}` | submit `ProposeTrade`; generate `tradeId` as `T-<ulid>` if absent; `acceptBy = now+acceptBySec`, `cutoffAt = now+cutoffSec`; transient `detail` (build `TradeDetail` with `salt`), `salt` = 32 hex random | **[own MSP]** |
| POST | `/trades/:id/accept` | `{amountA, amountB, ccyA, ccyB, proposer, fxRate, reference, salt}` — the bilateral details; `salt` is the proposer's detail salt shared off-platform (in demo, `scenes.sh` / `smoke.sh` passes it; UI has a paste box) | submit `AcceptTrade` with transient `detail` + fresh hold `salt` | **[own MSP]** |
| POST | `/trades/:id/cancel` | | submit | own |
| POST | `/trades/:id/settle` | | submit `Settle` | **`["RegAMSP","RegBMSP"]`** |
| POST | `/trades/:id/expire` | | submit `ExpireTrade` | own |
| POST | `/trades/:id/legs/:leg/debit` | | submit `SettleDebit` | **[own MSP]** |
| POST | `/trades/:id/legs/:leg/credit` | | submit `CreditPayee` | **[own MSP]** |
| POST | `/trades/:id/legs/:leg/return` | | submit `ReturnHold` | **[own MSP]** |
| POST | `/regulator/reserve` | `{ccy, balance, statementRef}` | submit `AttestReserve`; transient `approver2` = cert serial-ish of `<org>-approver` identity (read its cert, use SHA-256 of DER as the string) | own |
| POST | `/regulator/rules/:jur` | full `Rules` body minus version/approvedBy | submit `UpdateRules` with `approver2` | own |
| POST | `/regulator/freeze` | `{ccy, bank, frozen}` | submit `Freeze` | own |
| POST | `/regulator/mint` | `{ccy, bank, amount, rtgsRef}` | submit `Mint` with `approver2` | own |

Regulator routes return 403 unless `ORG` is rega/regb. Debit/credit/return routes
are open to any org (chaincode enforces membership).

**Why `endorsingOrganizations` matters:** private writes must be endorsed by a
member of the written collection, and in scene 5 discovery must not route to a
dead RegB. Pinning to own MSP guarantees the local peer endorses. `Settle` is
pinned to both regulators because of the SBE on `TRADESETTLE~`.

## 4. Automation loop (`AUTOMATION=true`)
Every 10 s, `ListTrades()` then, for each trade, in this order, catching and logging every error, never throwing:

| Trade state | Condition | This org submits |
|---|---|---|
| `PROPOSED` | `now >= acceptBy` | `ExpireTrade` (any org) |
| `ACCEPTED` | `now >= cutoffAt` | `ExpireTrade` |
| `ACCEPTED` | `now < cutoffAt` and this org is `proposer` | `Settle` |
| `SETTLED` | this org is a leg's **payer** and `holdStatus == HELD` | `SettleDebit(leg)` |
| `SETTLED` | this org is a leg's **payee** and `creditStatus == NONE` | `CreditPayee(leg)` |
| `SETTLED` | this org is a **regulator** of the leg's ccy, `creditStatus == NONE`, and trade `SETTLED` for > 60 s | `CreditPayee(leg)` (fallback) |
| `EXPIRED`/`CANCELLED` | this org is a leg's payer and `holdStatus == HELD` | `ReturnHold(leg)` |

Idempotent by construction — chaincode returns OK on repeats. Log each submit at info with `{fn, tradeId, leg, txId, status}`.

## 5. Project layout

```
api/
  src/index.js  src/gateway.js (connect per identity)  src/routes/{read,trade,regulator}.js
  src/automation.js  src/ids.js (ulid, salt)  src/approver.js (approver2 derivation)
  Dockerfile  package.json  README.md (states: header identity is not auth; approver2 is held by same process — T1)
```

## 6. Checkpoint H12 — exit criteria
From host: `curl -H 'X-Operator: a1-trader' localhost:3003/accounts` returns A1's INR and SGD accounts. `POST /trades` → `GET /trades/:id` shows PROPOSED with legA HELD.

## 7. Static UI
`app.use(express.static('public'))` — serves `api/public/` at `/`. No CORS needed (same origin). If humans run the Stitch page from a file:// or another port during development, enable `cors()` only when `DEV_CORS=true`.

## 8. `POST /trades` response shape (for UI_INTEGRATION §5)
`{ result: <chaincode Result>, tradeId, details: <TradeDetail incl. salt> }`.

## 9. `api/scripts/smoke.sh` (replaces the demo agent's scenes.sh)
Bash + curl + jq. `make smoke` runs it. Non-interactive, asserts, exits non-zero on failure:
1. Bootstrap: attest both reserves; mint INR→A1 ₹500M, INR→B1 ₹100M, SGD→B1 S$500M, SGD→A1 S$50M; set both rules to 0–1440 window; assert balances.
2. Happy path: A1 propose (300 s / 600 s) → B1 accept with details → wait SETTLED ≤ 40 s → wait both legs CREDITED/DEBITED ≤ 30 s → assert four balances → assert B1 `/accounts` has no INR/A1 entry.
3. Refusal: RegB narrows JUR-B window to exclude now → A1 propose → B1 accept → assert `REFUSED OUTSIDE_OPERATING_HOURS` with new `ruleVersion` → RegB restores window → A1 cancel.
4. Silent counterparty: A1 propose (45 s / 120 s) → wait EXPIRED ≤ 90 s → wait legA RETURNED ≤ 30 s → assert restored.
5. **JUR-B dark**: propose+accept → wait SETTLED → `make stop-jurb` → A1 `POST /trades/:id/legs/B/credit` → assert OK and A1 SGD increased → `make start-jurb` → wait ≤ 60 s → assert legB DEBITED via B1.
Print `PASS`/`FAIL` per scene. This is the regression gate at H18, not the demo.
