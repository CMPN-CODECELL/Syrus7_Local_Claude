# STATUS.md — Chaincode Agent Deliverables & Verification Tracking

| id | task | exit test | depends on | state | proof |
|---|---|---|---|---|---|
| CC-01 | Go module setup (`go.mod`, `go.sum` with fabric-contract-api-go v1.2+) | `cd chaincode && go mod verify` | - | DONE | `go mod verify` -> all modules verified |
| CC-02 | Core ledger types (`types.go` from SPEC §2) | `cd chaincode && go vet types.go` | CC-01 | DONE | `go vet types.go` passes; canonical JSON tags and int64 minor units |
| CC-03 | Composite keys, constants, & MSP maps (`keys.go`) | `cd chaincode && go test -v -run TestKeys ./...` | CC-02 | DONE | `go test -v -run TestKeys` PASS (0.00s); keys, collections, and HMAC refs verified |
| CC-04 | In-memory test fake stub (`internal/fakestub/fakestub.go`) | `cd chaincode && go test -v ./internal/fakestub/...` | CC-02 | DONE | `go test -v ./internal/fakestub/...` PASS; in-memory public/private states and hashes verified |
| CC-05 | Contract struct and InitLedger (`contract.go`) | `cd chaincode && go test -v -run TestInitLedger ./...` | CC-03, CC-04 | DONE | `go test -v -run TestInitLedger` PASS (0.00s); rules, SBE, supplies, reserves, and accounts initialized |
| CC-06 | Read & ledger query functions (`queries.go`) | `cd chaincode && go test -v -run TestQueries ./...` | CC-05 | DONE | `go test -v -run TestQueries` PASS (0.00s); GetRules, GetReserve, GetSupply, GetAccount auth, GetTrade, ListTrades, ListRefusals, GetTradeHistory verified |
| CC-07 | Regulator AttestReserve (`regulator.go`) | `cd chaincode && go test -v -run TestAttestReserve ./...` | CC-05 | DONE | `go test -v -run TestAttestReserve` PASS (0.00s); dual auth approver2, balance validation, reserve key write, SBE verified |
| CC-08 | Regulator UpdateRules (`regulator.go`) | `cd chaincode && go test -v -run TestUpdateRules ./...` | CC-07 | DONE | `go test -v -run TestUpdateRules` PASS (0.00s); version increment, dual auth, operating hours validation, SBE verified |
| CC-09 | Regulator Freeze account (`regulator.go`) | `cd chaincode && go test -v -run TestFreeze ./...` | CC-05 | DONE | `go test -v -run TestFreeze` PASS (0.00s); freeze, unfreeze, authorization, single collection write verified |
| CC-10 | Regulator Mint currency with reserve checks (`regulator.go`) | `cd chaincode && go test -v -run TestMint ./...` | CC-07, CC-08 | DONE | `go test -v -run TestMint` PASS (0.00s); mint, duplicate rtgsRef error, reserve check refusal, issuance and supply tracking verified |
| CC-11 | Business rules check, localMinute, & refusal semantics (`rules.go`) | `cd chaincode && go test -v -run TestRulesCheck ./...` | CC-08 | DONE | `go test -v -run TestRulesCheck` PASS (0.00s); non-negative local minute, halted, frozen, operating hours, tx limit, available balance refusals verified |
| CC-12 | Trade ProposeTrade with SBE AND(RegA,RegB) (`trade.go`) | `cd chaincode && go test -v -run TestProposeTrade ./...` | CC-11 | DONE | `go test -v -run TestProposeTrade` PASS (0.00s); proposal creation, dual-regulator SBE on settle key, leg A hold & hash, balance movement, refusal verified |
| CC-13 | Trade AcceptTrade with bilateral detail and hold hash checks (`trade.go`) | `cd chaincode && go test -v -run TestAcceptTrade ./...` | CC-12 | DONE | `go test -v -run TestAcceptTrade` PASS (0.00s); bilateral detail and hold hash verification, counterparty hold, balance locking, state transition verified |
| CC-14 | Trade Settle with dual regulator endorsement (`trade.go`) | `cd chaincode && go test -v -run TestSettle ./...` | CC-13 | DONE | `go test -v -run TestSettle` PASS (0.00s); dual regulator endorsement public transition to SETTLED, zero private writes, cutoff enforcement verified |
| CC-15 | Trade CancelTrade & ExpireTrade (`trade.go`) | `cd chaincode && go test -v -run TestCancelExpire ./...` | CC-12, CC-13 | DONE | `go test -v -run TestCancelExpire` PASS (0.00s); CancelTrade authorization, ExpireTrade on PROPOSED (accept window) and ACCEPTED (cutoff window) verified |
| CC-16 | Bookkeeping amountForLeg & SettleDebit (`bookkeeping.go`) | `cd chaincode && go test -v -run TestSettleDebit ./...` | CC-14 | DONE | `go test -v -run TestSettleDebit` PASS (0.00s); settle status guard, held debit, hold DEBITED, idempotent verified |
| CC-17 | Bookkeeping CreditPayee with single collection write (`bookkeeping.go`) | `cd chaincode && go test -v -run TestCreditPayee ./...` | CC-16 | DONE | `go test -v -run TestCreditPayee` PASS (0.00s); single collection write, payee credit, amount derived from detail, idempotent verified |
| CC-18 | Bookkeeping ReturnHold for cancelled/expired trades (`bookkeeping.go`) | `cd chaincode && go test -v -run TestReturnHold ./...` | CC-15, CC-16 | DONE | `go test -v -run TestReturnHold` PASS (0.00s); cancelled/expired return hold, settle guard, balance restored, idempotent verified |
| CC-19 | CCAAS server entrypoint and container Dockerfile (`main.go`, `Dockerfile`) | `cd chaincode && go build -v -o /dev/null .` | CC-05, CC-10, CC-14, CC-17, CC-18 | TODO | - |
| CC-20 | Hard Rule 1: TestNoFloatsInAmounts (no float in non-test files) | `cd chaincode && go test -v -run TestNoFloatsInAmounts ./...` | CC-02, CC-19 | TODO | - |
| CC-21 | Hard Rule 2: TestTimeOnlyFromTxTimestamp (no time.Now in logic) | `cd chaincode && go test -v -run TestTimeOnlyFromTxTimestamp ./...` | CC-05, CC-11, CC-14, CC-18 | TODO | - |
| CC-22 | Hard Rule 3: TestRefusalCommits (refused ProposeTrade writes REFUSAL) | `cd chaincode && go test -v -run TestRefusalCommits ./...` | CC-11, CC-12 | TODO | - |
| CC-23 | Hard Rule 4: TestTerminalSafety (4a NoCreditBeforeSettled & 4b NoReturnAfterSettled) | `cd chaincode && go test -v -run TestTerminalSafety ./...` | CC-14, CC-17, CC-18 | TODO | - |
| CC-24 | Hard Rule 5: TestBalancesNonNegative (fuzz 200 random ops >= 0) | `cd chaincode && go test -v -run TestBalancesNonNegative ./...` | CC-10, CC-12, CC-17, CC-18 | TODO | - |
| CC-25 | Hard Rule 6: TestConservation (sum balances equals total supply) | `cd chaincode && go test -v -run TestConservation ./...` | CC-10, CC-12, CC-16, CC-17 | TODO | - |
| CC-26 | Hard Rule 7: TestSaltRequired (ProposeTrade requires salt) | `cd chaincode && go test -v -run TestSaltRequired ./...` | CC-12, CC-13 | TODO | - |
| CC-27 | Hard Rule 8: TestFreezeDoesNotBlockTerminal (terminal payout on frozen) | `cd chaincode && go test -v -run TestFreezeDoesNotBlockTerminal ./...` | CC-09, CC-17, CC-18 | TODO | - |
| CC-28 | Hard Rule 9: TestSettleDoesNotRevalidateRules (halt after accept) | `cd chaincode && go test -v -run TestSettleDoesNotRevalidateRules ./...` | CC-08, CC-13, CC-14 | TODO | - |
| CC-29 | Hard Rule 10: TestMintRespectsReserve (mint beyond reserve refused) | `cd chaincode && go test -v -run TestMintRespectsReserve ./...` | CC-07, CC-10 | TODO | - |
| CC-30 | Hard Rule 11: TestSettleWritesOnlyPublic (Settle produces 0 private writes) | `cd chaincode && go test -v -run TestSettleWritesOnlyPublic ./...` | CC-14 | TODO | - |
| CC-31 | Hard Rule 12: TestCreditWritesOnePrivateCollection (CreditPayee 1 coll) | `cd chaincode && go test -v -run TestCreditWritesOnePrivateCollection ./...` | CC-17 | TODO | - |
| CC-32 | Matrix Row 1: TestRow1_NeverAccepted (expire restores proposer) | `cd chaincode && go test -v -run TestRow1_NeverAccepted ./...` | CC-12, CC-15, CC-18 | TODO | - |
| CC-33 | Matrix Row 2: TestRow2_BothHeldNoSettle (cutoff expire restores both) | `cd chaincode && go test -v -run TestRow2_BothHeldNoSettle ./...` | CC-12, CC-13, CC-15, CC-18 | TODO | - |
| CC-34 | Matrix Row 3: TestRow3_SettledThenCreditByPayeeOnly (payee credit) | `cd chaincode && go test -v -run TestRow3_SettledThenCreditByPayeeOnly ./...` | CC-14, CC-16, CC-17 | TODO | - |
| CC-35 | Matrix Row 5: TestRow5_FreezeAfterSettle (settled credit succeeds) | `cd chaincode && go test -v -run TestRow5_FreezeAfterSettle ./...` | CC-09, CC-14, CC-17 | TODO | - |
| CC-36 | Matrix Row 6: TestRow6_InsufficientSecondHold (refuse insufficient) | `cd chaincode && go test -v -run TestRow6_InsufficientSecondHold ./...` | CC-10, CC-12 | TODO | - |
| CC-37 | Matrix Row 7: TestRow7_DuplicateRtgsRef (mint duplicate ref error) | `cd chaincode && go test -v -run TestRow7_DuplicateRtgsRef ./...` | CC-10 | TODO | - |
| CC-38 | Matrix Row 8: TestRow8_MintBeyondReserve (mint beyond reserve refused) | `cd chaincode && go test -v -run TestRow8_MintBeyondReserve ./...` | CC-07, CC-10 | TODO | - |
| CC-39 | Matrix Window: TestAcceptAfterWindow (accept past window error) | `cd chaincode && go test -v -run TestAcceptAfterWindow ./...` | CC-12, CC-13 | TODO | - |
| CC-40 | Matrix Detail: TestAcceptDetailMismatch (detail mismatch error) | `cd chaincode && go test -v -run TestAcceptDetailMismatch ./...` | CC-12, CC-13 | TODO | - |
| CC-41 | Matrix Idempotency: TestIdempotentCredit (credit payee twice safe) | `cd chaincode && go test -v -run TestIdempotentCredit ./...` | CC-14, CC-17 | TODO | - |
| CC-42 | Matrix Operating Hours: TestRefusalOutsideHours (refusal recorded outside hours) | `cd chaincode && go test -v -run TestRefusalOutsideHours ./...` | CC-11, CC-13 | TODO | - |
