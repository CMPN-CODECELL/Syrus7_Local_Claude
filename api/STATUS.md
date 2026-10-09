# STATUS.md — API Agent Deliverables & Verification Tracking

| id | task | exit test | depends on | state | proof |
|---|---|---|---|---|---|
| A1 | Scaffold + Dockerfile | `docker build -t settlement-api:local api/` | - | DONE | `docker build -t settlement-api:local api/` succeeded with node:20-alpine and npm ci |
| A2 | Gateway initialization (`src/gateway.js`) | `make up-app && docker logs api.banka1 \| grep "gateway ready"` | A1 | DONE | All 5 member nodes booted; api.banka1 logged gateway ready with identities [a1-trader, a1-approver] |
| A3 | Read routes (`src/index.js`) | `curl -s -H 'X-Operator: a1-trader' localhost:3003/accounts \| jq && curl -s -H 'X-Operator: a1-trader' localhost:3003/trades \| jq` | A2 | DONE | GET /health, /me, /accounts, /trades, /refusals, /rules, /reserve, /supply return live JSON from Fabric; 403 on invalid identity |
| A4 | Write routes & trade lifecycle | Propose, Accept, Settle, Credit curl sequence on live network | A3 | DONE | Propose (T-01M4FDJJ4BENNZ2FQJZ175PEXE) -> Accept -> Settle -> CreditPayee B -> GetTrade confirmed SETTLED and CREDITED |
| A5 | Automation loop (`src/automation.js`) | Propose+accept via curl; auto-settled & all legs credited/debited <= 30s | A4 | DONE | Trade T-01M4FDM2RW16JJSJDDJJ7RD2S6 proposed on A1, accepted on B1, untouched: auto-settled and both legs CREDITED/DEBITED in 28s |
| A8 | End-to-end regression smoke script (`api/scripts/smoke.sh`) | `make smoke` PASS for bootstrap + scenes 2, 3, 4, 5 | A5 | DONE | `make smoke` passed twice consecutively against live network covering bootstrap + scenes 1, 2, 3, 4, 5 including unilateral credit during JUR-B dark |
| A6 | UI pages vendoring & structure | Copy 5 screens from ui-stitch/, vendor Tailwind to public/vendor/tailwind.js, add data hooks | A8 | DONE | 5 screens vendored (index, new-trade, trade, regulator, auditor) with Tailwind locally vendored, semantic data hooks, templates and forms |
| A7 | Frontend logic (`public/app.js`) | Polling, formatting, toast alerts, action binding, end-to-end browser trade | A6 | DONE | All 5 screens served with HTTP 200; app.js binds /me, /accounts, /trades, /refusals, /reserve, /supply, /history; end-to-end propose->accept->settle->history verified live |
| A9 | Demo-only shortcuts documentation in README.md | `grep -q "Demo-only shortcuts" README.md` | A7 | DONE | `git grep "Demo-only shortcuts" README.md` matches; 7 architectural shortcuts documented in README.md §4 |

