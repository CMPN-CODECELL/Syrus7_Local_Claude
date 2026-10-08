# UI.md — one page per org

Owner: ui agent (reference specification; UI implementation bound to Stitch per `docs/UI_INTEGRATION.md`). Directory: `ui/`.
React 18 + Vite + TypeScript, served as static files by each API container under `/`. The page reads `VITE_API_BASE` = same origin.

## 1. Layout (single route `/`)
Header: org name + MSP (from `/me`), identity selector (dropdown of `/me.identities`, sets `X-Operator` on all requests), **"all reads are live ledger queries"** badge.

Columns:
1. **Accounts** — table: ccy, available, held, status, with amounts formatted from minor units (₹ / S$ 2 decimals). Refresh every 3 s.
2. **Trades** — table: tradeId, status, proposer→cparty, ccyA/ccyB, acceptBy/cutoffAt countdowns (red when passed), leg A/B chips: `holdStatus / creditStatus`. Row expands to `GetTrade` JSON. Status pill colours: PROPOSED grey, ACCEPTED blue, SETTLED green, EXPIRED/CANCELLED red. **"In transit"** badge when SETTLED and any leg `creditStatus == NONE`.
3. **Actions** — depends on org:
   - Bank: *Propose* form (ccyA, amountA, ccyB, amountB, cparty, acceptBy s, cutoff s, fxRate, reference) → shows returned `tradeId` **and the detail salt** with a copy button. *Accept* form (tradeId, paste details JSON incl. salt). Buttons per trade: Settle, Expire, Debit A/B, Credit A/B, Return A/B.
   - Regulator: *Attest reserve*, *Update rules* (prefilled from `/rules/:jur`, editable, shows current version), *Freeze/Unfreeze*, *Mint*. Shows `/reserve` vs `/supply` headroom bar.
   - Auditor: trade picker → `/trades/:id/history` timeline (txId, ts, key, value), collapsible.
4. **Refusals** — list from `/refusals`: ts, reasonCode, ruleVersion, jurisdiction, invokerMsp, tradeId. New ones flash.

## 2. Behaviour
- After any POST, show the raw `Result` JSON in a toast (status OK/REFUSED, reasonCode, txId). REFUSED toasts are amber, not red — it's a committed outcome, not an error.
- 409/502 responses show the error string in a red toast.
- No client-side state is authoritative; every table re-fetches after any action.
- Amount inputs are strings; validate `^\d+$`.

## 3. Build
`npm run build` → `dist/`. API agent's Dockerfile copies `ui/dist` into the image at `/app/public`. Keep the bundle dependency-light; build time < 60 s.

## 4. Checkpoint H15 — exit criteria
Open `localhost:3003` (A1) and `localhost:3004` (B1) side by side; propose on A1, accept on B1, watch both accounts change within 15 s with no manual refresh.
