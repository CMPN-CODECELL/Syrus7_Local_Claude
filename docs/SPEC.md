# SPEC.md — `settlement-cc` chaincode specification

Owner: chaincode agent. Directory: `chaincode/`. Language: Go 1.21, module
`settlement-cc`, framework `github.com/hyperledger/fabric-contract-api-go/contractapi`.
Deployed as chaincode-as-a-service (ccaas); `main.go` must start a
`contractapi.NewChaincode` server reading `CHAINCODE_SERVER_ADDRESS` and
`CORE_CHAINCODE_ID_NAME` from env.

## 1. Organisations and collections

```go
var MSPToCode = map[string]string{
  "RegAMSP":"RegA","RegBMSP":"RegB","BankA1MSP":"A1","BankB1MSP":"B1","AuditorMSP":"Aud"}
var IssuerOf   = map[string]string{"INR":"RegAMSP","SGD":"RegBMSP"}
var JurOf      = map[string]string{"INR":"JUR-A","SGD":"JUR-B"}
var BankMSPs   = []string{"BankA1MSP","BankB1MSP"}            // slice, not map — ordering matters
func collName(ccy, bankMSP string) string { return "coll_"+ccy+"_"+MSPToCode[bankMSP] } // coll_INR_A1
func implicitColl(msp string) string      { return "_implicit_org_"+msp }
```

Four named collections exist (defined in `network/collections.json`):
`coll_INR_A1`, `coll_INR_B1`, `coll_SGD_A1`, `coll_SGD_B1`.
Members: issuing regulator of ccy, the bank, AuditorMSP.

## 2. Ledger keys and exact JSON shapes
Field order below is canonical. Amounts int64. Times int64 Unix seconds.

### 2.1 Private — in coll_<ccy>_<bank>

```go
// key: ACCT~<ccy>~<bankCode>          e.g. ACCT~INR~A1
type Account struct {
  Ccy       string `json:"ccy"`
  Bank      string `json:"bank"`      // MSP ID
  Available int64  `json:"available"`
  Held      int64  `json:"held"`
  Status    string `json:"status"`    // ACTIVE | FROZEN
}

// key: HOLD~<ccy>~<ref>               ref = tradeId    e.g. HOLD~INR~T-01HXYZ
type Hold struct {
  Ccy         string `json:"ccy"`
  Ref         string `json:"ref"`
  Payer       string `json:"payer"`       // MSP
  Payee       string `json:"payee"`       // MSP
  Amount      int64  `json:"amount"`
  ExpiresAt   int64  `json:"expiresAt"`   // = trade cutoffAt
  RuleVersion int    `json:"ruleVersion"`
  Status      string `json:"status"`      // HELD | DEBITED | RETURNED
  Salt        string `json:"salt"`        // 32 hex bytes, from transient
}

// key: ISSUANCE~<ccy>~<rtgsRef>
type Issuance struct {
  Type       string   `json:"type"`       // MINT
  Ccy        string   `json:"ccy"`
  Bank       string   `json:"bank"`
  Amount     int64    `json:"amount"`
  RtgsRef    string   `json:"rtgsRef"`
  ApprovedBy []string `json:"approvedBy"` // exactly 2 distinct strings (cert serial or operator ref)
  Ts         int64    `json:"ts"`
}
```

### 2.2 Private — in caller's implicit collection

```go
// key: TRADEDETAIL~<T>
type TradeDetail struct {
  TradeID   string `json:"tradeId"`
  CcyA      string `json:"ccyA"`      // proposer pays this
  AmountA   int64  `json:"amountA"`
  CcyB      string `json:"ccyB"`      // counterparty pays this
  AmountB   int64  `json:"amountB"`
  Proposer  string `json:"proposer"`  // MSP
  Cparty    string `json:"cparty"`    // MSP
  FxRate    string `json:"fxRate"`    // decimal string, informational
  Reference string `json:"reference"`
  Salt      string `json:"salt"`      // 32 hex bytes
}
// detailHash = hex(sha256(json.Marshal(TradeDetail)))  — computed by chaincode from transient

// key: REFUSALDETAIL~<txId>
type RefusalDetail struct {
  TxID    string `json:"txId"`
  Fn      string `json:"fn"`
  Args    []string `json:"args"`
  Account string `json:"account"`
  Amount  int64  `json:"amount"`
}
```

### 2.3 Public

```go
// key: TRADE~<T>
type Trade struct {
  TradeID    string `json:"tradeId"`
  Status     string `json:"status"`     // PROPOSED | ACCEPTED | SETTLED | EXPIRED | CANCELLED
  Proposer   string `json:"proposer"`
  Cparty     string `json:"cparty"`
  CcyA       string `json:"ccyA"`
  CcyB       string `json:"ccyB"`
  AcceptBy   int64  `json:"acceptBy"`
  CutoffAt   int64  `json:"cutoffAt"`
  DetailHash string `json:"detailHash"`
  CreatedAt  int64  `json:"createdAt"`
}

// key: TRADELEG~<T>~A   and   TRADELEG~<T>~B
type TradeLeg struct {
  TradeID      string `json:"tradeId"`
  Leg          string `json:"leg"`          // A | B
  Ccy          string `json:"ccy"`
  Payer        string `json:"payer"`        // MSP
  Payee        string `json:"payee"`        // MSP
  HoldColl     string `json:"holdColl"`     // coll_<ccy>_<payerCode>
  HoldHash     string `json:"holdHash"`     // hex sha256 of Hold bytes as written
  HoldStatus   string `json:"holdStatus"`   // NONE | HELD | DEBITED | RETURNED
  CreditStatus string `json:"creditStatus"` // NONE | CREDITED
  RuleVersion  int    `json:"ruleVersion"`
}

// key: TRADESETTLE~<T>      — created in proposeTrade as PENDING with SBE AND(RegA,RegB); rewritten once by settle
type TradeSettle struct {
  TradeID   string `json:"tradeId"`
  Status    string `json:"status"`     // PENDING | SETTLED
  SettledAt int64  `json:"settledAt"`
}

// key: RULES~<jur>          — SBE: owning regulator
type Rules struct {
  Jurisdiction   string   `json:"jurisdiction"`
  Version        int      `json:"version"`
  OpStartMin     int      `json:"opStartMin"`     // minutes after local midnight, e.g. 540 = 09:00
  OpEndMin       int      `json:"opEndMin"`       // exclusive, e.g. 1020 = 17:00
  UtcOffsetMin   int      `json:"utcOffsetMin"`   // 330 for +05:30, 480 for +08:00
  MaxTxAmount    int64    `json:"maxTxAmount"`
  MaxDailyMint   int64    `json:"maxDailyMint"`
  Halted         bool     `json:"halted"`
  ApprovedBy     []string `json:"approvedBy"`
}

// key: RESERVE~<ccy>        — SBE: issuing regulator
type Reserve struct {
  Ccy          string   `json:"ccy"`
  RtgsBalance  int64    `json:"rtgsBalance"`
  StatementRef string   `json:"statementRef"`
  AsOf         int64    `json:"asOf"`
  ApprovedBy   []string `json:"approvedBy"`
}

// key: SUPPLY~<ccy>         — public running total; written by mint only (burn is out of 48h scope)
type Supply struct {
  Ccy         string `json:"ccy"`
  Total       int64  `json:"total"`
  MintedToday int64  `json:"mintedToday"`
  DayStart    int64  `json:"dayStart"`
}

// key: REFUSAL~<txId>
type Refusal struct {
  TxID         string `json:"txId"`
  Jurisdiction string `json:"jurisdiction"`
  RuleVersion  int    `json:"ruleVersion"`
  ReasonCode   string `json:"reasonCode"`
  InvokerMSP   string `json:"invokerMsp"`
  AcctRef      string `json:"acctRef"`   // hex HMAC-SHA256(demoKey[jur], "ACCT~ccy~bank")
  TradeID      string `json:"tradeId"`   // "" if not trade-related
  Ts           int64  `json:"ts"`
}
```

DECISION: `SUPPLY~<ccy>` is public so mint can check reserve headroom without reading every bank's private collection. It leaks only total supply per currency, which the reserve attestation already makes public.
DECISION: HMAC key per jurisdiction is a constant in `chaincode/internal/demo_keys.go` (`"demo-key-JUR-A"`, `"demo-key-JUR-B"`). Documented shortcut.

## 3. Transient data contracts

| Function | Transient key | Value |
|---|---|---|
| `proposeTrade`, `acceptTrade` | `detail` | JSON `TradeDetail` (acceptor must supply byte-identical fields; chaincode re-marshals and hashes) |
| `proposeTrade`, `acceptTrade` | `salt` | 32 hex chars, used as `Hold.Salt` |
| `mint`, `attestReserve`, `updateRules` | `approver2` | string — second approver reference; must differ from invoker's cert serial |

Invoker reference = `cid.GetID(stub)` (base64 of cert subject+issuer). Store that string in `ApprovedBy[0]`, `approver2` in `ApprovedBy[1]`.

## 4. Functions
Signatures are `(ctx contractapi.TransactionContextInterface, ...string args) (*Result, error)` unless a query. All args arrive as strings; parse `int64` with `strconv.ParseInt`.

```go
type Result struct {
  Status      string `json:"status"`        // OK | REFUSED
  ReasonCode  string `json:"reasonCode,omitempty"`
  RuleVersion int    `json:"ruleVersion,omitempty"`
  TxID        string `json:"txId"`
  TradeID     string `json:"tradeId,omitempty"`
}
```

### 4.1 Regulator functions

| Fn | Args | Caller | Logic |
|---|---|---|---|
| `InitLedger()` | — | any (once) | if `RULES~JUR-A` absent: write both `RULES~` (defaults below, version 1, ApprovedBy `["genesis","genesis"]`), set SBE on each to its regulator; write `SUPPLY~INR`, `SUPPLY~SGD` = 0; write `RESERVE~*` = 0 with SBE; create `ACCT~<ccy>~<bank>` = 0 ACTIVE in all four collections (this is the only function allowed to write to multiple collections). Idempotent. |
| `AttestReserve(ccy, balance, stmtRef)` | balance, stmtRef | `IssuerOf[ccy]` | require transient `approver2 != invoker`; write `RESERVE~ccy`; ensure SBE set |
| `UpdateRules(jur, rulesJSON)` | jur, rulesJSON | regulator owning jur | parse Rules; `Version = old+1`; `ApprovedBy=[invoker, approver2]`; write; ensure SBE |
| `Freeze(ccy, bankMSP, frozen)` | frozen = "true"/"false" | `IssuerOf[ccy]` | read `ACCT~` from `collName(ccy,bank)`; set Status; write |
| `Mint(ccy, bankMSP, amount, rtgsRef)` | bankMSP, amount, rtgsRef | `IssuerOf[ccy]` | refusal checks in order: `rules.Halted` → `JURISDICTION_HALTED`; `ISSUANCE~ccy~rtgsRef` exists → return error duplicate rtgsRef; `supply.Total+amount > reserve.RtgsBalance` → `EXCEEDS_RESERVE`; `mintedToday+amount > MaxDailyMint` → `EXCEEDS_DAILY_MINT`. Then: `acct.Available += amount`; write `ISSUANCE~` with ApprovedBy; `SUPPLY~` update (roll DayStart at jurisdiction-local midnight). |

Default rules:
- JUR-A: `{540, 1020, 330, 500_000_000_00, 10_000_000_000_00, false}`
- JUR-B: `{480, 1080, 480, 10_000_000_00, 100_000_000_00, false}` (amounts in paise/cents).

### 4.2 Trade functions

| Fn | Args | Caller | Logic |
|---|---|---|---|
| `ProposeTrade(T, ccyA, amountA, ccyB, amountB, cpartyMSP, acceptBy, cutoffAt)` | T, ccyA, amountA, ccyB, amountB, cpartyMSP, acceptBy, cutoffAt | any bank | `TRADE~T` must not exist (error). `acceptBy < cutoffAt`, both `> txTs` (error). Caller is `detail.Proposer`, args match detail fields (error). Compute `detailHash`. Rules check on leg A (§5) → may REFUSE (write `REFUSAL~`, return REFUSED, write nothing else). Else: write Hold to `collName(ccyA, caller)`; `acct.Available -= amountA`; `acct.Held += amountA` (insufficient → `INSUFFICIENT_AVAILABLE` refusal); write `TRADEDETAIL~T` to `implicitColl(caller)`; write `TRADE~T` PROPOSED; write `TRADELEG~T~A` HELD with HoldHash; write `TRADELEG~T~B` NONE (payer = cparty, holdColl = `collName(ccyB,cparty)`); write `TRADESETTLE~T` PENDING and `SetStateValidationParameter` to `AND(RegAMSP.peer, RegBMSP.peer)` via `statebased.NewStateEP(nil).AddOrgs(statebased.RoleTypePeer,"RegAMSP","RegBMSP")`. |
| `AcceptTrade(T)` | T | `trade.Cparty` | status PROPOSED (error). `txTs < AcceptBy` else error `ACCEPT_WINDOW_CLOSED` (precondition, not refusal). Transient `detail` → hash must equal `trade.DetailHash` (error `DETAIL_MISMATCH`). Verify leg A hold: `GetPrivateDataHash(legA.HoldColl, "HOLD~ccyA~T")` equals `legA.HoldHash` (error `HOLD_HASH_MISMATCH`). Rules check on leg B → may REFUSE. Else: hold in `collName(ccyB, caller)`, balance move, `TRADEDETAIL~T` to own implicit, `TRADELEG~T~B` HELD + hash, `TRADE~T` ACCEPTED. |
| `CancelTrade(T)` | T | `trade.Proposer` | status PROPOSED (error) → CANCELLED |
| `Settle(T)` | T | any | status ACCEPTED (error); `txTs < CutoffAt` (error `CUTOFF_PASSED`); both legs `HoldStatus == HELD`; `GetPrivateDataHash` of each hold equals recorded hash; write `TRADESETTLE~T` SETTLED and `TRADE~T` SETTLED. Reads only public state + private hashes — must execute identically on RegA and RegB peers. |
| `ExpireTrade(T)` | T | any | if PROPOSED and `txTs >= AcceptBy` → EXPIRED; if ACCEPTED and `txTs >= CutoffAt` → EXPIRED; else error `NOT_EXPIRABLE`. |
| `SettleDebit(T, leg)` | T, leg (A/B) | any member of payer coll | `TRADESETTLE~T.Status == SETTLED` (error); read hold from `legX.HoldColl`; if already DEBITED → return OK (idempotent); `acct.Held -= amount`; hold DEBITED; TRADELEG HoldStatus DEBITED. Ignores `acct.Status`. |
| `CreditPayee(T, leg)` | T, leg (A/B) | any member of payee coll | `TRADESETTLE~T.Status == SETTLED` (error); if `legX.CreditStatus == CREDITED` → OK; read `ACCT~ccy~payeeCode` from `collName(ccy, payee)`; `Available += amount` where amount is taken from `TRADEDETAIL~T` in caller's implicit collection (caller must be payee or regulator; regulator fallback uses amount from the hold in payer's coll — it is a member there too). TRADELEG CreditStatus CREDITED. Ignores `acct.Status`. |
| `ReturnHold(T, leg)` | T, leg (A/B) | any member of payer coll | `TRADE~T.Status ∈ {EXPIRED, CANCELLED}` (error); hold `HELD → RETURNED`; `Held -= amount`; `Available += amount`; TRADELEG HoldStatus RETURNED. Idempotent. Ignores `acct.Status`. |

DECISION on CreditPayee amount source: the payee knows the amount from its own `TRADEDETAIL~T`; the regulator and auditor know it from the hold in the payer's collection (they're members). Implement `amountForLeg(ctx, trade, leg)` that tries caller's implicit `TRADEDETAIL~T` first, then the hold in `legX.HoldColl`, and errors if neither readable. Never pass amount as an argument.

### 4.3 Queries (evaluate, not submit)

| Fn | Returns |
|---|---|
| `GetAccount(ccy, bankMSP)` | Account from collName — errors if caller not member |
| `GetTrade(T)` | `{trade, legA, legB, settle}` |
| `ListTrades()` | all `TRADE~*` via `GetStateByRange("TRADE~","TRADE~\uffff")`, each with legs |
| `GetRules(jur)`, `GetReserve(ccy)`, `GetSupply(ccy)` | the structs |
| `ListRefusals()` | all `REFUSAL~*` |
| `GetTradeHistory(T)` | array of `{txId, ts, key, value}` from `GetHistoryForKey` over `TRADE~T`, `TRADESETTLE~T`, `TRADELEG~T~A/B`, plus `GetPrivateData` for holds/details the caller can read (swallow permission errors per collection) |

## 5. Rules check (used by ProposeTrade leg A, AcceptTrade leg B)

```go
rules := GetRules(JurOf[ccy])
acct  := read ACCT~ccy~payerCode from collName(ccy, payer)
if rules.Halted                                     → REFUSE JURISDICTION_HALTED
if acct.Status == FROZEN                            → REFUSE ACCOUNT_FROZEN
localMin := ((txTs + rules.UtcOffsetMin*60) mod 86400) / 60   // mod must be non-negative
if !(rules.OpStartMin <= localMin && localMin < rules.OpEndMin) → REFUSE OUTSIDE_OPERATING_HOURS
if amount > rules.MaxTxAmount                       → REFUSE EXCEEDS_TX_LIMIT
if acct.Available < amount                          → REFUSE INSUFFICIENT_AVAILABLE
```

Record `rules.Version` on the hold and the leg.

## 6. Refusal vs error — exact rule

| Situation | Behaviour |
|---|---|
| Business rule violation (§5 list, `EXCEEDS_RESERVE`, `EXCEEDS_DAILY_MINT`) | Write `REFUSAL~<txId>` (public) + `REFUSALDETAIL~<txId>` (caller's implicit). Return `Result{Status:"REFUSED",...}`, nil error. Write nothing else. |
| Precondition failure (wrong state, wrong caller, not found, window closed, hash mismatch, duplicate) | Return Go error. Nothing written. |

Reason codes (closed set): `JURISDICTION_HALTED`, `ACCOUNT_FROZEN`, `OUTSIDE_OPERATING_HOURS`, `EXCEEDS_TX_LIMIT`, `INSUFFICIENT_AVAILABLE`, `EXCEEDS_RESERVE`, `EXCEEDS_DAILY_MINT`.
`REFUSAL~` writes go to public state even when the refused function is otherwise private-only. That is intentional.

## 7. Hard rules — each is a test in chaincode/rules_test.go

| # | Test name | Assertion |
|---|---|---|
| 1 | `TestNoFloatsInAmounts` | grep-style test: no float token in `*.go` except tests |
| 2 | `TestTimeOnlyFromTxTimestamp` | no `time.Now` in non-test files |
| 3 | `TestRefusalCommits` | refused `ProposeTrade` writes exactly 2 keys (REFUSAL, REFUSALDETAIL) and no ACCT change |
| 4a | `TestNoCreditBeforeSettled` | `CreditPayee` on ACCEPTED trade → error, no write |
| 4b | `TestNoReturnAfterSettled` | `ReturnHold` on SETTLED trade → error |
| 5 | `TestBalancesNonNegative` | fuzz 200 random op sequences; `Available>=0 && Held>=0` always |
| 6 | `TestConservation` | after any sequence: `Σavail + Σheld + Σin-transit == SUPPLY.Total` per ccy |
| 7 | `TestSaltRequired` | `ProposeTrade` without transient salt → error |
| 8 | `TestFreezeDoesNotBlockTerminal` | FROZEN payee still gets `CreditPayee`; FROZEN payer still gets `ReturnHold` |
| 9 | `TestSettleDoesNotRevalidateRules` | change rules to halted between accept and settle → settle succeeds |
| 10 | `TestMintRespectsReserve` | mint beyond RESERVE → REFUSED `EXCEEDS_RESERVE` |
| 11 | `TestSettleWritesOnlyPublic` | Settle produces zero private writes |
| 12 | `TestCreditWritesOnePrivateCollection` | `CreditPayee` writes exactly one named collection |

## 8. Failure-matrix tests — chaincode/matrix_test.go
Use an in-memory fake stub (map per collection + public map, settable txTs, settable caller MSP, `GetPrivateDataHash` = sha256 of stored bytes). Model it on the fake stub pattern from `fabric-samples/asset-transfer-private-data/chaincode-go`.

| Row | Test | Sequence | Assert |
|---|---|---|---|
| 1 | `TestRow1_NeverAccepted` | propose(A1); ts→acceptBy; expire; returnHold(A) | A1.avail restored, held 0, TRADE EXPIRED |
| 2 | `TestRow2_BothHeldNoSettle` | propose; accept; ts→cutoff; expire; returnHold A,B | both restored |
| 3 | `TestRow3_SettledThenCreditByPayeeOnly` | propose; accept; settle; creditPayee(B) with caller=A1 | A1 SGD avail += amountB; written coll == `coll_SGD_A1` only |
| 5 | `TestRow5_FreezeAfterSettle` | …settle; freeze(SGD,A1,true); creditPayee(B) | succeeds |
| 6 | `TestRow6_InsufficientSecondHold` | propose T1 (uses 60 of 100); propose T2 for 60 | T2 REFUSED `INSUFFICIENT_AVAILABLE` |
| 7 | `TestRow7_DuplicateRtgsRef` | mint ref R twice | second → error |
| 8 | `TestRow8_MintBeyondReserve` | reserve 100; mint 60; mint 60 | second REFUSED `EXCEEDS_RESERVE` |
| — | `TestAcceptAfterWindow` | propose; ts→acceptBy; accept | error `ACCEPT_WINDOW_CLOSED` |
| — | `TestAcceptDetailMismatch` | accept with different amountB in transient | error `DETAIL_MISMATCH` |
| — | `TestIdempotentCredit` | creditPayee twice | second OK, balance unchanged |
| — | `TestRefusalOutsideHours` | set txTs so JUR-B local = 23:04; accept | REFUSED `OUTSIDE_OPERATING_HOURS`, ruleVersion recorded |

## 9. File layout

```
chaincode/
  main.go                 // ccaas server
  contract.go             // SmartContract struct, InitLedger
  regulator.go            // AttestReserve, UpdateRules, Freeze, Mint
  trade.go                // ProposeTrade, AcceptTrade, CancelTrade, Settle, ExpireTrade
  bookkeeping.go          // SettleDebit, CreditPayee, ReturnHold, amountForLeg
  queries.go
  rules.go                // rulesCheck, localMinute, refuse()
  keys.go                 // key builders, collName, MSP maps, demo HMAC keys
  types.go                // all structs from §2
  internal/fakestub/      // test stub
  rules_test.go  matrix_test.go  trade_test.go  regulator_test.go
  go.mod  go.sum  Dockerfile  META-INF/ (empty; no CouchDB indexes)
```

## 10. Gotchas the agent must handle
- `GetPrivateDataHash` works on non-member peers; `GetPrivateData` does not. Settle must use only the former.
- `SetStateValidationParameter` applies to subsequent writes of the key; the write in the same tx is governed by the chaincode-level policy. That is exactly what we want for `TRADESETTLE~`.
- Hash of a hold = sha256(bytes passed to `PutPrivateData`). Marshal once, store the bytes, hash the same bytes.
- Negative modulo in Go: use `((x % 86400) + 86400) % 86400`.
- `contractapi` returns `*Result` as JSON; make sure every function returns a non-nil `*Result` on success.
- Do not use `GetQueryResult` (CouchDB only).
