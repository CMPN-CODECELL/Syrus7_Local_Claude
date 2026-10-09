package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strconv"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// ProposeTrade creates a new bilateral trade proposal and places payer hold
func (s *SmartContract) ProposeTrade(ctx contractapi.TransactionContextInterface, tradeID, ccyA, amountA, ccyB, amountB, cpartyMSP, acceptBy, cutoffAt string) (*Result, error) {
	stub := ctx.GetStub()

	// Precondition: TRADE~T must not exist
	rawExistingTrade, err := stub.GetState(TradeKey(tradeID))
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: read trade: %w", err)
	}
	if len(rawExistingTrade) > 0 {
		return nil, fmt.Errorf("ProposeTrade: trade %s already exists", tradeID)
	}

	txTs, err := getTxTime(stub)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: get timestamp: %w", err)
	}

	// Parse timestamps
	acceptByTs, err := strconv.ParseInt(acceptBy, 10, 64)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: invalid acceptBy %s: %w", acceptBy, err)
	}
	cutoffAtTs, err := strconv.ParseInt(cutoffAt, 10, 64)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: invalid cutoffAt %s: %w", cutoffAt, err)
	}

	// Precondition: acceptBy < cutoffAt, both > txTs
	if acceptByTs <= txTs {
		return nil, fmt.Errorf("ProposeTrade: acceptBy (%d) must be greater than txTs (%d)", acceptByTs, txTs)
	}
	if cutoffAtTs <= acceptByTs {
		return nil, fmt.Errorf("ProposeTrade: cutoffAt (%d) must be greater than acceptBy (%d)", cutoffAtTs, acceptByTs)
	}

	// Parse amounts
	amtA, err := strconv.ParseInt(amountA, 10, 64)
	if err != nil || amtA <= 0 {
		return nil, fmt.Errorf("ProposeTrade: invalid amountA %s", amountA)
	}
	amtB, err := strconv.ParseInt(amountB, 10, 64)
	if err != nil || amtB <= 0 {
		return nil, fmt.Errorf("ProposeTrade: invalid amountB %s", amountB)
	}

	callerMSP, err := getCallerMSP(ctx)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: %w", err)
	}
	if _, ok := MSPToCode[callerMSP]; !ok {
		return nil, fmt.Errorf("ProposeTrade: invalid caller bank MSP %s", callerMSP)
	}
	if _, ok := MSPToCode[cpartyMSP]; !ok {
		return nil, fmt.Errorf("ProposeTrade: invalid cparty bank MSP %s", cpartyMSP)
	}

	// Transient checks: salt and detail
	transient, err := stub.GetTransient()
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: get transient: %w", err)
	}
	rawSalt, ok := transient["salt"]
	if !ok || len(rawSalt) != 32 {
		return nil, fmt.Errorf("ProposeTrade: transient salt must be 32 hex chars")
	}
	salt := string(rawSalt)

	rawDetail, ok := transient["detail"]
	if !ok || len(rawDetail) == 0 {
		return nil, fmt.Errorf("ProposeTrade: missing transient detail")
	}

	var detail TradeDetail
	if err := json.Unmarshal(rawDetail, &detail); err != nil {
		return nil, fmt.Errorf("ProposeTrade: unmarshal transient detail: %w", err)
	}

	// Verify detail fields match parameters
	if detail.Proposer != callerMSP {
		return nil, fmt.Errorf("ProposeTrade: caller %s does not match detail proposer %s", callerMSP, detail.Proposer)
	}
	if detail.TradeID != tradeID || detail.CcyA != ccyA || detail.AmountA != amtA ||
		detail.CcyB != ccyB || detail.AmountB != amtB || detail.Cparty != cpartyMSP || detail.Salt != salt {
		return nil, fmt.Errorf("ProposeTrade: arguments do not match detail fields")
	}

	// Canonical detailHash
	detailBytes, err := json.Marshal(detail)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal detail: %w", err)
	}
	dHash := sha256.Sum256(detailBytes)
	detailHash := hex.EncodeToString(dHash[:])

	// Evaluate business rules for Leg A
	jurA := JurOf[ccyA]
	ruleCheck, err := s.checkBusinessRules(ctx, ccyA, callerMSP, amtA)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: checkBusinessRules: %w", err)
	}

	// Refusal path: commits REFUSAL and REFUSALDETAIL, touches no balances
	if ruleCheck.Refused {
		acctKey := AccountKey(ccyA, callerMSP)
		argsList := []string{tradeID, ccyA, amountA, ccyB, amountB, cpartyMSP, acceptBy, cutoffAt}
		_ = recordRefusal(ctx, jurA, ruleCheck.RuleVersion, ruleCheck.ReasonCode, acctKey, tradeID, amtA, "ProposeTrade", argsList)
		return &Result{
			Status:      "REFUSED",
			ReasonCode:  ruleCheck.ReasonCode,
			RuleVersion: ruleCheck.RuleVersion,
			TxID:        stub.GetTxID(),
			TradeID:     tradeID,
		}, nil
	}

	// 1. Write Hold to coll_<ccyA>_<caller>
	collA := CollName(ccyA, callerMSP)
	holdA := Hold{
		Ccy:         ccyA,
		Ref:         tradeID,
		Payer:       callerMSP,
		Payee:       cpartyMSP,
		Amount:      amtA,
		ExpiresAt:   cutoffAtTs,
		RuleVersion: ruleCheck.RuleVersion,
		Status:      "HELD",
		Salt:        salt,
	}
	holdABytes, err := json.Marshal(holdA)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal hold: %w", err)
	}
	if err := stub.PutPrivateData(collA, HoldKey(ccyA, tradeID), holdABytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put hold: %w", err)
	}

	// Compute HoldHash of written bytes
	hA := sha256.Sum256(holdABytes)
	holdAHash := hex.EncodeToString(hA[:])

	// 2. Balance move: Available -= amountA; Held += amountA
	acct := ruleCheck.Account
	acct.Available -= amtA
	acct.Held += amtA
	acctBytes, err := json.Marshal(acct)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal account: %w", err)
	}
	if err := stub.PutPrivateData(collA, AccountKey(ccyA, callerMSP), acctBytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put account: %w", err)
	}

	// 3. Write TRADEDETAIL~T to caller's implicit collection
	if err := stub.PutPrivateData(ImplicitColl(callerMSP), TradeDetailKey(tradeID), detailBytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put trade detail: %w", err)
	}

	// 4. Write public TRADE~T in PROPOSED status
	trade := Trade{
		TradeID:    tradeID,
		Status:     "PROPOSED",
		Proposer:   callerMSP,
		Cparty:     cpartyMSP,
		CcyA:       ccyA,
		CcyB:       ccyB,
		AcceptBy:   acceptByTs,
		CutoffAt:   cutoffAtTs,
		DetailHash: detailHash,
		CreatedAt:  txTs,
	}
	tradeBytes, err := json.Marshal(trade)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal trade: %w", err)
	}
	if err := stub.PutState(TradeKey(tradeID), tradeBytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put trade: %w", err)
	}

	// 5. Write TRADELEG~T~A HELD with HoldHash
	legA := TradeLeg{
		TradeID:      tradeID,
		Leg:          "A",
		Ccy:          ccyA,
		Payer:        callerMSP,
		Payee:        cpartyMSP,
		HoldColl:     collA,
		HoldHash:     holdAHash,
		HoldStatus:   "HELD",
		CreditStatus: "NONE",
		RuleVersion:  ruleCheck.RuleVersion,
	}
	legABytes, err := json.Marshal(legA)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal legA: %w", err)
	}
	if err := stub.PutState(TradeLegKey(tradeID, "A"), legABytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put legA: %w", err)
	}

	// 6. Write TRADELEG~T~B NONE (holdColl reserved for cparty)
	collB := CollName(ccyB, cpartyMSP)
	legB := TradeLeg{
		TradeID:      tradeID,
		Leg:          "B",
		Ccy:          ccyB,
		Payer:        cpartyMSP,
		Payee:        callerMSP,
		HoldColl:     collB,
		HoldHash:     "",
		HoldStatus:   "NONE",
		CreditStatus: "NONE",
		RuleVersion:  0,
	}
	legBBytes, err := json.Marshal(legB)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal legB: %w", err)
	}
	if err := stub.PutState(TradeLegKey(tradeID, "B"), legBBytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put legB: %w", err)
	}

	// 7. Write TRADESETTLE~T PENDING with SBE AND(RegAMSP, RegBMSP)
	settleKey := TradeSettleKey(tradeID)
	settle := TradeSettle{
		TradeID:   tradeID,
		Status:    "PENDING",
		SettledAt: 0,
	}
	settleBytes, err := json.Marshal(settle)
	if err != nil {
		return nil, fmt.Errorf("ProposeTrade: marshal settle: %w", err)
	}
	if err := stub.PutState(settleKey, settleBytes); err != nil {
		return nil, fmt.Errorf("ProposeTrade: put settle: %w", err)
	}

	// Set SBE requiring dual regulator endorsement
	if err := setSBE(stub, settleKey, "RegAMSP", "RegBMSP"); err != nil {
		return nil, fmt.Errorf("ProposeTrade: set SBE on settle key: %w", err)
	}

	return &Result{
		Status:  "OK",
		TxID:    stub.GetTxID(),
		TradeID: tradeID,
	}, nil
}
