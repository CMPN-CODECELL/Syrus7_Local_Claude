# AtomicBridge React.js Interface

Exact conversion of the Stitch UI screens in `ui-stitch/` into a React 18 + TypeScript + Vite + Tailwind CSS application, with live backend connectivity to the Hyperledger Fabric member node APIs.

## 1. Converted Screens & Components

| Screen / View | Stitch Source | React Component | Live Backend Integration |
|---|---|---|---|
| **Bank Trader Desk** | `ui-stitch/trader_desk_atomicbridge/` | [`TraderDesk.tsx`](src/components/TraderDesk.tsx) | Live balance floats (`/accounts`), twin-lane settlement rails (`/trades`), action queue |
| **New Propose Form** | `ui-stitch/new_trade_atomicbridge/` | [`NewTrade.tsx`](src/components/NewTrade.tsx) | `POST /trades`, pre-flight corridor checks, 1-click bilateral share box |
| **Trade Detail & Actions** | `ui-stitch/trade_t_1042_atomicbridge/` | [`TradeDetail.tsx`](src/components/TradeDetail.tsx) | `POST /trades/:id/accept`, `POST /trades/:id/settle`, leg credits/debits, ledger history |
| **Active Commitments** | `ui-stitch/active_settlements/` | [`ActiveSettlements.tsx`](src/components/ActiveSettlements.tsx) | Filterable master queue table, twin-lane progress meters, in-transit status |
| **Execution Rail Desk** | `ui-stitch/execution_desk/` | [`ExecutionDesk.tsx`](src/components/ExecutionDesk.tsx) | Deal construction, direction switch, live FX spread |
| **Dual-Key Approval Queue** | `ui-stitch/approval_queue/` | [`ApprovalQueue.tsx`](src/components/ApprovalQueue.tsx) | Dual authorization threshold validation, co-signing |
| **Regulator Console** | `ui-stitch/regulator_console/` | [`RegulatorConsole.tsx`](src/components/RegulatorConsole.tsx) | 1:1 RTGS solvency parity meters (`/reserve`, `/supply`), minting (`/regulator/mint`), corridor rules (`/regulator/rules/:jur`), sanctions freeze (`/regulator/freeze`), refusals audit table |
| **Auditor Portal** | `ui-stitch/auditor_trade_reconstruction_t_1042/` | [`AuditorPortal.tsx`](src/components/AuditorPortal.tsx) | Trade reconstruction (`/trades/:id`), Merkle tree verification modal, dossier export |

## 2. Multi-Node Consortium Switching

The top bar ([`ConsortiumBar.tsx`](src/components/ConsortiumBar.tsx)) connects to all 5 consortium member node APIs:
- 🏛️ **RegA** (`:3001` - RBI INR Issuer)
- 🏛️ **RegB** (`:3002` - MAS SGD Issuer)
- 🏦 **Bank A1** (`:3003` - Mumbai Treasury Desk)
- 🏦 **Bank B1** (`:3004` - Singapore Treasury Desk)
- 🔍 **Auditor** (`:3005` - Read-only Audit Observer)

Selecting any node immediately queries `GET /me` on that port, binds available operator identities, sets the `X-Operator` header for subsequent requests, and shows the relevant screen.

## 3. How to Run

### Development Mode (Vite HMR)
```bash
cd ui
npm run dev
```
Launches at `http://localhost:5173/` with Vite proxying API requests to member nodes.

### Production Build
```bash
cd ui
npm run build
```
Compiles to `dist/`, which is also mirrored into `api/public/react/` and served at `http://localhost:3003/react/` (and all member node containers).
