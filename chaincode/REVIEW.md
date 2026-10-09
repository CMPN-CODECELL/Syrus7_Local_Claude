# Self-Review Artefact: Chaincode Balance Mutations & Endorsements in `chaincode/`

This file documents every file:line in `chaincode/` that mutates a balance (`Available`/`Held`/`Total`), sets an endorsement/validation parameter, or selects endorsing organizations. Each line includes a ≤10-word justification.

| File:Line | Mutation / Parameter | 10-Word Justification |
|---|---|---|
| `chaincode/contract.go:85` | `SetStateValidationParameter(RULES~JUR-A, RegAMSP)` | SBE restricts JUR-A rule updates strictly to RegAMSP peer. |
| `chaincode/contract.go:108` | `SetStateValidationParameter(RULES~JUR-B, RegBMSP)` | SBE restricts JUR-B rule updates strictly to RegBMSP peer. |
| `chaincode/contract.go:158` | `SetStateValidationParameter(RESERVE~INR, RegAMSP)` | SBE restricts INR reserve attestations strictly to RegAMSP peer. |
| `chaincode/contract.go:174` | `SetStateValidationParameter(RESERVE~SGD, RegBMSP)` | SBE restricts SGD reserve attestations strictly to RegBMSP peer. |
| `chaincode/regulator.go:104` | `SetStateValidationParameter(RESERVE~ccy, expectedMSP)` | SBE restricts reserve attestation updates to issuing regulator peer. |
| `chaincode/regulator.go:196` | `SetStateValidationParameter(RULES~jur, expectedMSP)` | SBE restricts jurisdictional rule updates to owning regulator peer. |
| `chaincode/contract.go:193-194` | `acct.Available = 0; acct.Held = 0` | Initializes zero balance accounts for banks in member collections. |
| `chaincode/regulator.go:Mint` | `acct.Available += amount; supply.Total += amount` | Credits newly minted currency after verified reserve check. |
| `chaincode/trade.go:ProposeTrade` | `acct.Available -= amountA; acct.Held += amountA` | Locks proposer funds into held balance after rules pass. |
| `chaincode/trade.go:ProposeTrade` | `SetStateValidationParameter(TRADESETTLE, AND(RegAMSP, RegBMSP))` | Requires dual regulator endorsement for subsequent settle transition. |
| `chaincode/trade.go:AcceptTrade` | `acct.Available -= amountB; acct.Held += amountB` | Locks counterparty funds into held balance after rules pass. |
| `chaincode/bookkeeping.go:SettleDebit` | `acct.Held -= amount` | Releases held balance on payer account after trade settled. |
| `chaincode/bookkeeping.go:CreditPayee` | `acct.Available += amount` | Credits payee account using amount from recorded trade detail. |
| `chaincode/bookkeeping.go:ReturnHold` | `acct.Held -= amount; acct.Available += amount` | Restores held funds to payer on expired or cancelled. |
