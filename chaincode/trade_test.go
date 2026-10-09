package main

import (
	"encoding/json"
	"strconv"
	"testing"

	"github.com/stretchr/testify/require"

	"settlement-cc/internal/fakestub"
)

func TestProposeTrade(t *testing.T) {
	fake := fakestub.NewFakeStub()
	mockStub := &fakestub.MockChaincodeStub{FakeStub: fake}
	ctx := &mockContext{stub: mockStub}
	contract := &SmartContract{}

	// Initialize ledger
	_, err := contract.InitLedger(ctx)
	require.NoError(t, err)

	// Set timestamp to 10:00 local JUR-A (offset 330 -> UTC 270 min = 16200 sec)
	txTs := int64(86400*1000 + 16200)
	fake.SetTxTimestamp(txTs)

	// Attest reserve and mint funds for BankA1MSP
	fake.CallerMSP = "RegAMSP"
	fake.Transient["approver2"] = []byte("approver-rega-sec")
	_, err = contract.AttestReserve(ctx, "INR", "100000000", "STMT-001")
	require.NoError(t, err)

	_, err = contract.Mint(ctx, "INR", "BankA1MSP", "50000000", "RTGS-MINT-01")
	require.NoError(t, err)

	// 1. Valid ProposeTrade
	salt := "0123456789abcdef0123456789abcdef"
	tradeID := "T-01"
	amtA := int64(10000000)
	amtB := int64(200000)
	acceptBy := txTs + 100
	cutoffAt := txTs + 200

	detail := TradeDetail{
		TradeID:   tradeID,
		CcyA:      "INR",
		AmountA:   amtA,
		CcyB:      "SGD",
		AmountB:   amtB,
		Proposer:  "BankA1MSP",
		Cparty:    "BankB1MSP",
		FxRate:    "0.02",
		Reference: "REF-001",
		Salt:      salt,
	}
	detailBytes, _ := json.Marshal(detail)

	fake.CallerMSP = "BankA1MSP"
	fake.Transient["salt"] = []byte(salt)
	fake.Transient["detail"] = detailBytes

	res, err := contract.ProposeTrade(ctx, tradeID, "INR", "10000000", "SGD", "200000", "BankB1MSP", strconv.FormatInt(acceptBy, 10), strconv.FormatInt(cutoffAt, 10))
	require.NoError(t, err)
	require.Equal(t, "OK", res.Status)
	require.Equal(t, tradeID, res.TradeID)

	// Verify Account balance: Available 50M -> 40M, Held 0 -> 10M
	acctRaw, err := fake.GetPrivateData(CollName("INR", "BankA1MSP"), AccountKey("INR", "BankA1MSP"))
	require.NoError(t, err)
	var acct Account
	require.NoError(t, json.Unmarshal(acctRaw, &acct))
	require.Equal(t, int64(40000000), acct.Available)
	require.Equal(t, int64(10000000), acct.Held)

	// Verify Hold in coll_INR_A1
	holdRaw, err := fake.GetPrivateData(CollName("INR", "BankA1MSP"), HoldKey("INR", tradeID))
	require.NoError(t, err)
	var hold Hold
	require.NoError(t, json.Unmarshal(holdRaw, &hold))
	require.Equal(t, "HELD", hold.Status)
	require.Equal(t, amtA, hold.Amount)
	require.Equal(t, salt, hold.Salt)

	// Verify TradeDetail in implicit collection
	detRaw, err := fake.GetPrivateData(ImplicitColl("BankA1MSP"), TradeDetailKey(tradeID))
	require.NoError(t, err)
	require.NotEmpty(t, detRaw)

	// Verify Trade in public state
	tradeRaw, err := fake.GetState(TradeKey(tradeID))
	require.NoError(t, err)
	var trade Trade
	require.NoError(t, json.Unmarshal(tradeRaw, &trade))
	require.Equal(t, "PROPOSED", trade.Status)
	require.NotEmpty(t, trade.DetailHash)

	// Verify Legs
	legARaw, err := fake.GetState(TradeLegKey(tradeID, "A"))
	require.NoError(t, err)
	var legA TradeLeg
	require.NoError(t, json.Unmarshal(legARaw, &legA))
	require.Equal(t, "HELD", legA.HoldStatus)
	require.NotEmpty(t, legA.HoldHash)

	legBRaw, err := fake.GetState(TradeLegKey(tradeID, "B"))
	require.NoError(t, err)
	var legB TradeLeg
	require.NoError(t, json.Unmarshal(legBRaw, &legB))
	require.Equal(t, "NONE", legB.HoldStatus)

	// Verify Settle & SBE
	settleRaw, err := fake.GetState(TradeSettleKey(tradeID))
	require.NoError(t, err)
	var settle TradeSettle
	require.NoError(t, json.Unmarshal(settleRaw, &settle))
	require.Equal(t, "PENDING", settle.Status)

	sbe, err := fake.GetStateValidationParameter(TradeSettleKey(tradeID))
	require.NoError(t, err)
	require.NotEmpty(t, sbe)

	// 2. Precondition: Duplicate trade -> error
	_, err = contract.ProposeTrade(ctx, tradeID, "INR", "10000000", "SGD", "200000", "BankB1MSP", "86416300", "86416400")
	require.Error(t, err)
	require.Contains(t, err.Error(), "already exists")

	// 3. Precondition: acceptBy <= txTs -> error
	_, err = contract.ProposeTrade(ctx, "T-02", "INR", "10000000", "SGD", "200000", "BankB1MSP", "86416100", "86416400")
	require.Error(t, err)

	// 4. Refusal: Insufficient available balance -> REFUSED
	tradeID2 := "T-03"
	detail2 := TradeDetail{
		TradeID:   tradeID2,
		CcyA:      "INR",
		AmountA:   45000000, // Available is only 40M
		CcyB:      "SGD",
		AmountB:   amtB,
		Proposer:  "BankA1MSP",
		Cparty:    "BankB1MSP",
		Salt:      salt,
	}
	detail2Bytes, _ := json.Marshal(detail2)
	fake.Transient["detail"] = detail2Bytes

	resRefused, err := contract.ProposeTrade(ctx, tradeID2, "INR", "45000000", "SGD", "200000", "BankB1MSP", "86416300", "86416400")
	require.NoError(t, err)
	require.Equal(t, "REFUSED", resRefused.Status)
	require.Equal(t, "INSUFFICIENT_AVAILABLE", resRefused.ReasonCode)

	// Verify account balance was NOT touched on refusal
	acctRaw3, _ := fake.GetPrivateData(CollName("INR", "BankA1MSP"), AccountKey("INR", "BankA1MSP"))
	var acct3 Account
	_ = json.Unmarshal(acctRaw3, &acct3)
	require.Equal(t, int64(40000000), acct3.Available)
	require.Equal(t, int64(10000000), acct3.Held)
}
