# UI_INTEGRATION.md — binding the Stitch screens to the API

Owner: api agent. Source of truth for look: `ui-stitch/` (read-only). Output:
`api/public/` served by Express at `/` from every org's API container. One bundle,
five orgs — the page asks `/me` and shows/hides panels by org type.

## 0. Export facts (from `ui-stitch/` inventory)

| Question | Fact / Ruling |
|---|---|
| **Screens & files** | 8 HTML screens in `ui-stitch/`: `trader_desk_atomicbridge/code.html` (Bank Trader Desk), `new_trade_atomicbridge/code.html` (New Propose Form), `active_settlements/code.html` (Active Commitments), `trade_t_1042_atomicbridge/code.html` (Trade Detail View), `execution_desk/code.html` (Execution Rail Desk), `approval_queue/code.html` (Approver Queue), `regulator_console/code.html` (Central Bank / Regulator Console), `auditor_trade_reconstruction_t_1042/code.html` (Auditor Proof Reconstruction). `atomic_settlement_infrastructure/DESIGN.md` defines tokens and styling rules. |
| **CSS / Styling** | Tailwind CSS loaded via CDN `<script src="https://cdn.tailwindcss.com"></script>` with an embedded `<script id="tailwind-config">` theme config in the `<head>` of each file. Custom styles and SVG patterns (`hatch-inr`, `hatch-sgd`) are in inline `<style>` and `<svg>` blocks. |
| **Existing scripts** | Only Tailwind CDN and config scripts. Zero application logic or libraries present. |
| **Accept area** | Trader/trade view has actions; for bilateral accept, insert one `<textarea name="details" placeholder="Paste bilateral TradeDetail JSON (including salt)..."></textarea>` plus an Accept button (`data-action="accept"`) into the trade actions container. |
| **Repeated rows** | Accounts, active trades, approvals, and history use repeated `<tr>` / `<div>` elements with sample mockup data. The agent retains the first row wrapped in `<template>` with data bindings and deletes dummy duplicates. |
| **Images & Fonts** | Google Fonts (`Space Grotesk`, `Atkinson Hyperlegible Next`, `Material Symbols Outlined`) are loaded via `<link>` from Google CDN. Inline SVGs are used for hatch patterns and icons. No local binary image assets are required. |
| **Static / Unconnected elements** | 24-hour visualizer ribbon, Merkle tree diagram, latency badges, and decorative KPI charts that lack an API route are marked with `data-static="true"`. |

## 1. What Stitch gave us and what it didn't
Stitch exports static HTML + Tailwind (or CSS) per screen. There is **no** data
binding, routing, or state. Your job is to add exactly that, with the smallest
possible footprint: one `app.js` (vanilla ES modules, no framework, no build
step) plus `data-*` attributes inserted into the existing markup.

## 2. Files

```
ui-stitch/                 # raw export — never edited
api/public/index.html      # merged from Stitch screens: one page, panels toggled by org
api/public/app.js          # all logic
api/public/styles.css      # Stitch CSS as-is (or Tailwind CDN tag if that's what Stitch emitted)
```

If Stitch produced separate screens (trader, regulator, auditor), merge them
into `index.html` as sibling `<section data-panel="bank|regulator|auditor">`
blocks. Keep each screen's markup byte-for-byte except for inserted hooks.

## 3. Identity & org detection
On load: `GET /me` → `{org, msp, identities, default}`.
- Fill `[data-bind="org-name"]`, `[data-bind="msp"]`.
- Populate `<select data-role="identity">` with `identities`; selected value is sent as `X-Operator` on **every** request.
- Show `section[data-panel="bank"]` if org ∈ {banka1, bankb1}; `regulator` if ∈ {rega, regb}; `auditor` if auditor. Hide the rest.

## 4. Data binding contract (exact shapes from API.md)

| Hook in HTML | Source | Render rule |
|---|---|---|
| `[data-list="accounts"]` with a `<template>` row | `GET /accounts` → `Account[]` | `ccy`, `available`, `held`, `status`; format minor units → `₹`/`S$` with 2 decimals using `BigInt` division; never `parseFloat` |
| `[data-list="trades"]` + row template | `GET /trades` → `{trade, legA, legB, settle}[]` | columns: `tradeId`, `status` pill, `proposer → cparty`, `ccyA/ccyB`, `acceptBy`/`cutoffAt` countdown (red when past), leg chips `A: holdStatus/creditStatus`, `B: …`; badge **IN TRANSIT** when `settle.status==SETTLED` and any `creditStatus==NONE` |
| `[data-list="refusals"]` | `GET /refusals` → `Refusal[]` | `ts`, `reasonCode`, `ruleVersion`, `jurisdiction`, `invokerMsp`, `tradeId`; newest first; flash new rows |
| `[data-bind="rules"]` | `GET /rules/:jur` for own jurisdiction | prefill the rules form; show `version` |
| `[data-bind="reserve"]`, `[data-bind="supply"]`, `[data-bind="headroom"]` | `GET /reserve/:ccy`, `GET /supply/:ccy` | headroom = `rtgsBalance − total`; bar width = total/rtgsBalance |
| `[data-list="history"]` | `GET /trades/:id/history` | timeline rows `txId`, `ts`, `key`, pretty `value` |

Polling: accounts/trades/refusals every 3 s; pause while a form is focused.

## 5. Actions — forms and buttons

Every form/button carries `data-action` and the handler maps 1:1 to API.md §3:

| `data-action` | Method/path | Body fields from inputs (`name=`) |
|---|---|---|
| `propose` | `POST /trades` | `ccyA, amountA, ccyB, amountB, cparty, acceptBySec, cutoffSec, fxRate, reference` |
| `accept` | `POST /trades/:id/accept` | `tradeId` + textarea `details` (JSON pasted from proposer) |
| `settle` / `expire` / `cancel` | `POST /trades/:id/{settle|expire|cancel}` | row's `tradeId` |
| `debit-A`, `debit-B`, `credit-A`, `credit-B`, `return-A`, `return-B` | `POST /trades/:id/legs/:leg/{debit|credit|return}` | row's `tradeId` |
| `attest` | `POST /regulator/reserve` | `ccy, balance, statementRef` |
| `rules` | `POST /regulator/rules/:jur` | `opStartMin, opEndMin, utcOffsetMin, maxTxAmount, maxDailyMint, halted` |
| `freeze` | `POST /regulator/freeze` | `ccy, bank, frozen` |
| `mint` | `POST /regulator/mint` | `ccy, bank, amount, rtgsRef` |
| `history` | `GET /trades/:id/history` | `tradeId` |

After **propose** succeeds, render the response's `tradeId` and the **`details` JSON (including `salt`)** into `[data-bind="share-box"]` with a copy button — the counterparty pastes it into `accept`. (API.md: make `POST /trades` return `{result, tradeId, details}` so the UI doesn't reconstruct it.)

## 6. Result display
One toast element `[data-toast]`. After any POST:
- 200 with `status: "OK"` → green, show `txId`.
- 200 with `status: "REFUSED"` → **amber** (committed outcome, not an error), show `reasonCode`, `ruleVersion`.
- 409 → red, show `error`. 502 → red, show gRPC detail, first 200 chars.
Then refresh all lists immediately.

## 7. Rules
- No framework, no bundler, no npm in `api/public/`.
- Amounts are strings end-to-end; `BigInt` only for formatting.
- Don't change Stitch markup beyond: `data-*` attributes, `<template>` wrappers around repeated rows, `name=` on inputs, and the three `<section data-panel>` wrappers.
- If a Stitch screen has an element with no API source (e.g. a chart), leave it static and add `data-static="true"` so humans can decide later.

## 8. Checkpoint H15 — exit criteria
A1 page (`:3003`) and B1 page (`:3004`) side by side: propose on A1, copy share-box, paste into B1 accept, both accounts update within 15 s without manual refresh; refusal from scene 3 appears amber on B1.
