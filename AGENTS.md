# AGENTS.md — rules for every agent working in this repo

You are building a 48-hour hackathon prototype of a cross-border PvP settlement
consortium on Hyperledger Fabric 2.5. Read this file, then the doc for your
directory. Do not read or modify directories you do not own.

## 1. What we are building (one paragraph)
Five organisations (RegA, RegB, BankA1, BankB1, Auditor) share one Fabric channel
and one Go chaincode. Regulators mint currency tokens (INR, SGD) into per-bank
private collections. Two banks swap currencies with a three-step protocol:
`proposeTrade` (proposer's hold placed in the same tx) → `acceptTrade`
(counterparty's hold placed in the same tx) → `settle` (one public tx endorsed by
BOTH regulators). After settle, each leg is credited by `creditPayee`, which
writes only the payee's own collection and can be endorsed by the payee's own
peer — so a trade completes even if the counterparty AND its regulator are
offline. Rule violations are committed to the ledger as REFUSED records.

## 2. Directory ownership — one agent per directory, never cross
| Dir | Owner agent | Spec |
|---|---|---|
| `network/`, `Makefile`, `docker-compose*.yml` | network agent | `docs/NETWORK.md` |
| `chaincode/` | chaincode agent | `docs/SPEC.md` |
| `api/` **including `api/public/` (the UI)** | api agent | `docs/API.md` + `docs/UI_INTEGRATION.md` |
| `api/scripts/smoke.sh` | api agent | `docs/DEMO.md` §7 |
| `ui-stitch/` | **humans only** — raw Stitch export, read-only reference for the api agent | — |

There is no UI agent and no demo agent. The UI already exists as static Stitch
screens in `ui-stitch/`; the api agent binds them to live data per
`docs/UI_INTEGRATION.md`. The demo is run by humans per `docs/DEMO.md`.

Order of work and checkpoints: `docs/TASKS.md`.
No agent edits `docs/*.md` **except appending to `docs/QUESTIONS.md`**.

## 3. Hard constraints — violating any of these is a bug
1. Fabric **2.5.x** images. Go **1.21+**. Node **20**. `fabric-contract-api-go` v1.2+. `@hyperledger/fabric-gateway` v1.5+.
2. All amounts are `int64` **minor units** (paise, cents). Never `float`. Never `number` in JS for amounts — strings over the wire, `BigInt` if you must compute.
3. Chaincode time = `ctx.GetStub().GetTxTimestamp()` **only**. Never `time.Now()` in any logic path.
4. No randomness in chaincode. Salts come from the client in transient data.
5. No `map` iteration anywhere in chaincode that affects written state. Use slices or sort keys.
6. Rule violations return `nil` error with `{"status":"REFUSED",...}` and **write** a `REFUSAL~` key. Precondition/caller errors return a Go `error` (tx fails, nothing written). See SPEC §6.
7. Every write to private data goes to **exactly one** named collection per function call, except `proposeTrade`/`acceptTrade` which write one hold collection plus the caller's implicit collection.
8. Public keys never contain account IDs, amounts, or PII. Only hashes, MSPs, statuses, timestamps.
9. The API only signs with identities from its own org's wallet.
10. Anything off-chain **proposes**; chaincode **decides**. The API's automation loop never computes balances.

## 4. DO NOT ADD — the agent will be tempted; the answer is no
- CouchDB or rich queries (`GetQueryResult`). LevelDB + range queries only.
- Postgres, SQLite, Redis, Kafka, RabbitMQ, BullMQ, any database or queue.
- Keycloak, OAuth, JWT, passport, sessions. Identity = `X-Operator` header (demo-only, disclosed).
- NestJS, Next.js, GraphQL. Express + React/Vite only.
- Fabric CA, Fabric Token SDK, HSM, Vault.
- Kubernetes, Helm. Docker Compose only.
- Prometheus/Grafana unless every TASKS.md checkpoint through H18 is green.
- Any chaincode function not in SPEC §4. Any API route not in API.md §3.
- A second orderer, a second peer per org, CouchDB — no.
- "Improvements" to the protocol. If you think the design is wrong, write it in `docs/QUESTIONS.md` and continue as specified.
- Redesigning, restyling, or "improving" the Stitch screens. Bind data to them; do not touch layout, colours, or copy except to insert `data-*` hooks.

## 5. Conventions
- Go: `gofmt`, errors wrapped with `fmt.Errorf("fn: %w", err)`, every exported chaincode fn has a test.
- Node: ESM, `async/await`, no callbacks, `pino` for logs, one file per route group.
- JSON on the ledger: Go structs with explicit `json:"..."` tags; **field order in the struct is the canonical order**; no `omitempty` on fields that participate in hashes.
- Key separator is `~`. Composite keys are plain strings, not `CreateCompositeKey` (range queries on `TRADE~` prefix must work with `GetStateByRange("TRADE~", "TRADE~\uffff")`).
- MSP IDs: `RegAMSP`, `RegBMSP`, `BankA1MSP`, `BankB1MSP`, `AuditorMSP`, `OrdererMSP`.
- Short org codes used in collection names and keys: `RegA`, `RegB`, `A1`, `B1`, `Aud`.
- Currencies: `INR`, `SGD`. Jurisdictions: `JUR-A`, `JUR-B`.

## 6. When blocked
Paste full logs (`docker logs <container> 2>&1 | tail -200`). Do not paraphrase.
Do not work around a failing endorsement policy by loosening it — report it.
If a checkpoint in TASKS.md is missed, apply the fallback listed there, nothing else.

## 7. Definition of done for the whole repo
`make down && make up && make smoke` passes from a clean machine in under 10
minutes, and a human can run every step of `docs/DEMO.md` §2–§5 in the browser.
