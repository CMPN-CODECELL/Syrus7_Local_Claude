package main

import (
	"encoding/json"
	"fmt"
	"strconv"

	"github.com/hyperledger/fabric-chaincode-go/pkg/cid"
	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// getInvokerID extracts unique invoker ID from transaction certificate
func getInvokerID(ctx contractapi.TransactionContextInterface) (string, error) {
	stub := ctx.GetStub()
	if stub != nil {
		id, err := cid.GetID(stub)
		if err == nil && id != "" {
			return id, nil
		}
	}
	if ci := ctx.GetClientIdentity(); ci != nil {
		id, err := ci.GetID()
		if err == nil && id != "" {
			return id, nil
		}
	}
	return "", fmt.Errorf("getInvokerID: unable to determine invoker ID")
}

// getApprover2 extracts and validates dual-authorization from transient data
func getApprover2(ctx contractapi.TransactionContextInterface, invokerID string) (string, error) {
	stub := ctx.GetStub()
	transient, err := stub.GetTransient()
	if err != nil {
		return "", fmt.Errorf("getApprover2: error getting transient data: %w", err)
	}
	rawApprover2, ok := transient["approver2"]
	if !ok || len(rawApprover2) == 0 {
		return "", fmt.Errorf("getApprover2: missing transient approver2")
	}
	approver2 := string(rawApprover2)
	if approver2 == invokerID {
		return "", fmt.Errorf("getApprover2: approver2 must differ from invoker")
	}
	return approver2, nil
}

// AttestReserve updates central bank reserve attestation with dual authorization
func (s *SmartContract) AttestReserve(ctx contractapi.TransactionContextInterface, ccy, balance, stmtRef string) (*Result, error) {
	stub := ctx.GetStub()

	expectedMSP, ok := IssuerOf[ccy]
	if !ok {
		return nil, fmt.Errorf("AttestReserve: unsupported currency %s", ccy)
	}

	callerMSP, err := getCallerMSP(ctx)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: %w", err)
	}
	if callerMSP != expectedMSP {
		return nil, fmt.Errorf("AttestReserve: caller %s unauthorized to attest %s (expected %s)", callerMSP, ccy, expectedMSP)
	}

	invokerID, err := getInvokerID(ctx)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: %w", err)
	}

	approver2, err := getApprover2(ctx, invokerID)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: %w", err)
	}

	bal, err := strconv.ParseInt(balance, 10, 64)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: invalid balance %s: %w", balance, err)
	}
	if bal < 0 {
		return nil, fmt.Errorf("AttestReserve: balance cannot be negative: %d", bal)
	}

	txTs, err := getTxTime(stub)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: %w", err)
	}

	reserve := Reserve{
		Ccy:          ccy,
		RtgsBalance:  bal,
		StatementRef: stmtRef,
		AsOf:         txTs,
		ApprovedBy:   []string{invokerID, approver2},
	}
	reserveBytes, err := json.Marshal(reserve)
	if err != nil {
		return nil, fmt.Errorf("AttestReserve: marshal error: %w", err)
	}

	key := ReserveKey(ccy)
	if err := stub.PutState(key, reserveBytes); err != nil {
		return nil, fmt.Errorf("AttestReserve: put state error: %w", err)
	}

	if err := setSBE(stub, key, expectedMSP); err != nil {
		return nil, fmt.Errorf("AttestReserve: set SBE error: %w", err)
	}

	return &Result{
		Status: "OK",
		TxID:   stub.GetTxID(),
	}, nil
}
