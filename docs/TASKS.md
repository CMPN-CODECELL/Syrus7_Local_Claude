# TASKS.md — 48h plan (net, cc, api agents; humans A and B)

## Phase 0 — H0–H1 (humans)
- Repo init with PRD.md, SYSTEM_DESIGN.md, AGENTS.md, docs/*.md; copy Stitch export into `ui-stitch/`.
- Human B: skim Stitch screens; list every element with a data source in `docs/UI_INTEGRATION.md` §4 table — add rows if Stitch has fields not listed; mark the rest `data-static`.
- Read SPEC.md end to end; fix ambiguities in the doc.
- Start agents: net, cc, api.

## Phase 1 — H1–H4
| Agent | Tasks |
|---|---|
| net | crypto-config, configtx, compose orderer+5 peers, channel scripts |
| cc | types, keys, fakestub, InitLedger, GetRules, ccaas main, Dockerfile |
| api | skeleton, gateway per identity, `/health`, `/me`, submit/evaluate helpers, `express.static('public')` |

**Checkpoint H4** — NETWORK.md §8. Fallback: 4 orgs.

## Phase 2 — H4–H8
| Agent | Tasks |
|---|---|
| net | ccaas packaging, deploy-cc.sh, `make up` end-to-end, api containers in compose |
| cc | regulator.go, rules.go, ProposeTrade + SBE; tests: regulator, TestRefusalCommits, TestMintRespectsReserve, rows 6–8 |
| api | read + regulator routes, approver2, `POST /trades` with `{result, tradeId, details}`; **begin UI_INTEGRATION: merge Stitch screens into `index.html`, add hooks, `app.js` with `/me` + accounts + trades polling** |

## Phase 3 — H8–H12
| Agent | Tasks |
|---|---|
| cc | AcceptTrade, Cancel, Settle, Expire, bookkeeping, queries; remaining tests |
| api | trade routes, automation loop; UI actions (propose/accept/share-box/toasts) |
| human A | line-by-line review of trade.go + bookkeeping.go |
| human B | eyeball bound UI against Stitch; file deviations as `docs/QUESTIONS.md` |

**Checkpoint H12** — `make test-cc` green; CLI round-trip propose→accept→settle→credit on live network. Fallback: transient-signature settle (see previous TASKS §Phase 3).

## Phase 4 — H12–H15 (integration)
- Humans + net: endorsement / PDC / discovery fixes with full logs.
- api: regulator + auditor panels bound; refusals list; `scripts/smoke.sh` scenes 1–2.

**Checkpoint H15** — UI_INTEGRATION §8.

## Phase 5 — H15–H18
- api: smoke scenes 3–5; `make reset-demo`; regulator fallback credit in automation.
- Human B: run DEMO.md §2–§5 manually in the browser once, end to end.

**Checkpoint H18** — `make smoke` PASS ×2 from clean `make up`; manual runbook completed once. If scene 5 fails: 2 h max, check `endorsingOrganizations`, `requiredPeerCount`, Auditor up.

## Phase 6 — H18–H21
- Human B: **record every scene** from the browser. Write `docs/slides.md`.
- api: README shortcuts list; `data-static` audit.
- Optional: scene 1 headroom polish, scene 7 history view.

## Phase 7 — H21–H23
- Code freeze. `make down && make up && make smoke` twice. Rehearse DEMO.md twice.

## Phase 8 — H23–H24
- Buffer.

## Standing rules
- No agent edits `docs/*.md` (or `ui-stitch/`) **except appending to `docs/QUESTIONS.md`**.
- Any `float`, `time.Now`, `GetQueryResult`, or new dependency in `chaincode/` is reverted first.
- Any layout/colour change in `api/public/` beyond hooks is reverted first.
