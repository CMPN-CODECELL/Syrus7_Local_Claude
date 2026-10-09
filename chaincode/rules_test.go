package main

import (
	"testing"

	"github.com/stretchr/testify/require"

	"settlement-cc/internal/fakestub"
)

func TestRulesCheck(t *testing.T) {
	fake := fakestub.NewFakeStub()
	mockStub := &fakestub.MockChaincodeStub{FakeStub: fake}
	ctx := &mockContext{stub: mockStub}
	contract := &SmartContract{}

	// Initialize ledger
	_, err := contract.InitLedger(ctx)
	require.NoError(t, err)

	// 1. Verify computeLocalMinute
	// UTC 00:00 + offset 330 (+05:30) = 05:30 -> 330 mins
	require.Equal(t, 330, computeLocalMinute(86400*10, 330))
	// UTC 20:00 + offset 330 (+05:30) = next day 01:30 -> 90 mins
	require.Equal(t, 90, computeLocalMinute(86400*10+20*3600, 330))

	// Setup funds for BankA1MSP in INR:
	// Attest reserve of 100,000,000 paise
	fake.CallerMSP = "RegAMSP"
	fake.Transient["approver2"] = []byte("approver-rega-sec")
	_, err = contract.AttestReserve(ctx, "INR", "100000000", "STMT-001")
	require.NoError(t, err)

	// Mint 50,000,000 paise
	_, err = contract.Mint(ctx, "INR", "BankA1MSP", "50000000", "RTGS-MINT-1")
	require.NoError(t, err)

	// Set txTs to 10:00 local in JUR-A (offset +330):
	// local 10:00 is 600 min -> UTC is 600 - 330 = 270 min = 16200 sec
	utc10amLocal := int64(86400*1000 + 16200)
	fake.SetTxTimestamp(utc10amLocal)

	// 2. Pass check
	res, err := contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 20000000)
	require.NoError(t, err)
	require.False(t, res.Refused)
	require.Equal(t, 1, res.RuleVersion)

	// 3. Insufficient Available Balance refusal
	res, err = contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 60000000)
	require.NoError(t, err)
	require.True(t, res.Refused)
	require.Equal(t, "INSUFFICIENT_AVAILABLE", res.ReasonCode)

	// 4. Exceeds Max Transaction Limit refusal (MaxTxAmount is 50,000,000,00 paise = 500M)
	// Give sufficient balance first
	_, err = contract.AttestReserve(ctx, "INR", "1000000000000", "STMT-002")
	require.NoError(t, err)
	_, err = contract.Mint(ctx, "INR", "BankA1MSP", "900000000000", "RTGS-MINT-2")
	require.NoError(t, err)

	res, err = contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 60000000000)
	require.NoError(t, err)
	require.True(t, res.Refused)
	require.Equal(t, "EXCEEDS_TX_LIMIT", res.ReasonCode)

	// 5. Outside Operating Hours (set to 23:00 local: UTC 23:00 - 05:30 = 17:30 = 1050 min = 63000 sec)
	utc11pmLocal := int64(86400*1000 + 63000)
	fake.SetTxTimestamp(utc11pmLocal)
	res, err = contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 1000000)
	require.NoError(t, err)
	require.True(t, res.Refused)
	require.Equal(t, "OUTSIDE_OPERATING_HOURS", res.ReasonCode)

	// Reset time back to 10:00 local
	fake.SetTxTimestamp(utc10amLocal)

	// 6. Account Frozen refusal
	_, err = contract.Freeze(ctx, "INR", "BankA1MSP", "true")
	require.NoError(t, err)
	res, err = contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 1000000)
	require.NoError(t, err)
	require.True(t, res.Refused)
	require.Equal(t, "ACCOUNT_FROZEN", res.ReasonCode)

	// Unfreeze
	_, err = contract.Freeze(ctx, "INR", "BankA1MSP", "false")
	require.NoError(t, err)

	// 7. Jurisdiction Halted refusal
	haltRulesPayload := `{
		"opStartMin": 540,
		"opEndMin": 1020,
		"utcOffsetMin": 330,
		"maxTxAmount": 50000000000,
		"maxDailyMint": 1000000000000,
		"halted": true
	}`
	_, err = contract.UpdateRules(ctx, "JUR-A", haltRulesPayload)
	require.NoError(t, err)
	res, err = contract.checkBusinessRules(ctx, "INR", "BankA1MSP", 1000000)
	require.NoError(t, err)
	require.True(t, res.Refused)
	require.Equal(t, "JURISDICTION_HALTED", res.ReasonCode)
	require.Equal(t, 2, res.RuleVersion)
}
