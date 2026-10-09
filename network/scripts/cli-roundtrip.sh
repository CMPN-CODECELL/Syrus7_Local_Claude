#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NETWORK_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ROOT_DIR="$(cd "${NETWORK_DIR}/.." && pwd)"

FROM_STEP="${FROM_STEP:-0}"

# If not running inside docker container /work, re-exec inside hyperledger/fabric-tools:2.5
if [ ! -f "/work/scripts/envVar.sh" ]; then
  HOST_DIR="${ROOT_DIR}"
  if pwd -W >/dev/null 2>&1; then
    HOST_DIR="$(pwd -W)"
  fi
  docker run --rm \
    -e FROM_STEP="${FROM_STEP}" \
    -v "${HOST_DIR}/network:/work" \
    -w /work \
    --network consortium \
    hyperledger/fabric-tools:2.5 \
    bash /work/scripts/cli-roundtrip.sh "$@"
  EXIT_CODE=$?
  exit $EXIT_CODE
fi

# We are inside fabric-tools:2.5 container
. /work/scripts/envVar.sh

b64() {
  printf '%s' "$1" | base64 | tr -d '\r\n'
}

echo "============================================================"
echo "=== FABRIC CLI ROUND-TRIP TEST SUITE (STEPS 0 - 9)       ==="
echo "=== Starting from Step: ${FROM_STEP}                     ==="
echo "============================================================"

# Step 0 — rules
if [ "${FROM_STEP}" -le 0 ]; then
  echo ""
  echo "=== Step 0 — rules (24h windows) ==="

  echo "--- [Step 0.1] Invoking UpdateRules for JUR-A as RegA ---"
  setGlobals rega
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"UpdateRules","Args":["JUR-A","{\"jurisdiction\":\"JUR-A\",\"version\":0,\"opStartMin\":0,\"opEndMin\":1440,\"utcOffsetMin\":330,\"maxTxAmount\":50000000000,\"maxDailyMint\":1000000000000,\"halted\":false,\"eligibleMsps\":[],\"approvedBy\":[]}"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 0.2] Invoking UpdateRules for JUR-B as RegB ---"
  setGlobals regb
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"UpdateRules","Args":["JUR-B","{\"jurisdiction\":\"JUR-B\",\"version\":0,\"opStartMin\":0,\"opEndMin\":1440,\"utcOffsetMin\":480,\"maxTxAmount\":1000000000,\"maxDailyMint\":100000000000,\"halted\":false,\"eligibleMsps\":[],\"approvedBy\":[]}"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 0.3] Verifying GetRules JUR-A ---"
  setGlobals rega
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetRules","Args":["JUR-A"]}'

  echo "--- [Step 0.4] Verifying GetRules JUR-B ---"
  setGlobals regb
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetRules","Args":["JUR-B"]}'
fi

# Step 1 — reserves
if [ "${FROM_STEP}" -le 1 ]; then
  echo ""
  echo "=== Step 1 — reserves ==="

  echo "--- [Step 1.1] Invoking AttestReserve for INR as RegA ---"
  setGlobals rega
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"AttestReserve","Args":["INR","1000000000000","STMT-A-1"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 1.2] Invoking AttestReserve for SGD as RegB ---"
  setGlobals regb
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"AttestReserve","Args":["SGD","100000000000","STMT-B-1"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 1.3] Verifying GetReserve INR ---"
  setGlobals rega
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetReserve","Args":["INR"]}'
fi

# Step 2 — mint
if [ "${FROM_STEP}" -le 2 ]; then
  echo ""
  echo "=== Step 2 — mint ==="

  echo "--- [Step 2.1] Invoking Mint INR to BankA1MSP (50000000000) as RegA ---"
  setGlobals rega
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"Mint","Args":["INR","BankA1MSP","50000000000","RTGS-A-001"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 2.2] Invoking Mint INR to BankB1MSP (10000000000) as RegA ---"
  setGlobals rega
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"Mint","Args":["INR","BankB1MSP","10000000000","RTGS-A-002"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 2.3] Invoking Mint SGD to BankB1MSP (50000000000) as RegB ---"
  setGlobals regb
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"Mint","Args":["SGD","BankB1MSP","50000000000","RTGS-B-001"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent

  echo "--- [Step 2.4] Invoking Mint SGD to BankA1MSP (5000000000) as RegB ---"
  setGlobals regb
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"Mint","Args":["SGD","BankA1MSP","5000000000","RTGS-B-002"]}' \
    --transient "{\"approver2\":\"$(b64 approver-2)\"}" \
    --waitForEvent
fi

# Step 3 — balances
if [ "${FROM_STEP}" -le 3 ]; then
  echo ""
  echo "=== Step 3 — balances ==="

  echo "--- [Step 3.1] Verifying GetAccount INR BankA1MSP as banka1 ---"
  setGlobals banka1
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankA1MSP"]}'

  echo "--- [Step 3.2] Verifying GetAccount SGD BankB1MSP as bankb1 ---"
  setGlobals bankb1
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["SGD","BankB1MSP"]}'

  echo "--- [Step 3.3] Verifying GetAccount INR BankA1MSP as bankb1 (MUST FAIL) ---"
  setGlobals bankb1
  set +e
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankA1MSP"]}'
  FAIL_RES=$?
  set -e
  if [ $FAIL_RES -ne 0 ]; then
    echo "PASS: Query correctly failed (bankb1 not in coll_INR_A1)"
  else
    echo "ERROR: Query succeeded when it should have failed!"
    exit 1
  fi
fi

# Step 4 — propose
if [ "${FROM_STEP}" -le 4 ]; then
  echo ""
  echo "=== Step 4 — propose ==="
  NOW=$(date +%s)
  ACCEPT_BY=$((NOW+600))
  CUTOFF=$((NOW+1200))
  DETAIL='{"tradeId":"T-CLI1","ccyA":"INR","amountA":10000000000,"ccyB":"SGD","amountB":160000000,"proposer":"BankA1MSP","cparty":"BankB1MSP","fxRate":"0.016","reference":"cli","salt":"0123456789abcdef0123456789abcdef"}'

  echo "--- [Step 4.1] Invoking ProposeTrade for T-CLI1 as BankA1 ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c "{\"function\":\"ProposeTrade\",\"Args\":[\"T-CLI1\",\"INR\",\"10000000000\",\"SGD\",\"160000000\",\"BankB1MSP\",\"${ACCEPT_BY}\",\"${CUTOFF}\"]}" \
    --transient "{\"detail\":\"$(b64 "${DETAIL}")\",\"salt\":\"$(b64 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa)\"}" \
    --waitForEvent

  echo "--- [Step 4.2] Verifying GetAccount INR BankA1MSP as banka1 ---"
  setGlobals banka1
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankA1MSP"]}'

  echo "--- [Step 4.3] Verifying GetTrade T-CLI1 as banka1 ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetTrade","Args":["T-CLI1"]}'
fi

# Step 5 — accept
if [ "${FROM_STEP}" -le 5 ]; then
  echo ""
  echo "=== Step 5 — accept ==="
  DETAIL='{"tradeId":"T-CLI1","ccyA":"INR","amountA":10000000000,"ccyB":"SGD","amountB":160000000,"proposer":"BankA1MSP","cparty":"BankB1MSP","fxRate":"0.016","reference":"cli","salt":"0123456789abcdef0123456789abcdef"}'

  echo "--- [Step 5.1] Invoking AcceptTrade for T-CLI1 as BankB1 ---"
  setGlobals bankb1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"AcceptTrade","Args":["T-CLI1"]}' \
    --transient "{\"detail\":\"$(b64 "${DETAIL}")\",\"salt\":\"$(b64 bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb)\"}" \
    --waitForEvent

  echo "--- [Step 5.2] Verifying GetTrade T-CLI1 as bankb1 ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetTrade","Args":["T-CLI1"]}'

  echo "--- [Step 5.3] Verifying GetAccount SGD BankB1MSP as bankb1 ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["SGD","BankB1MSP"]}'
fi

# Step 6 — settle + SBE negative check
if [ "${FROM_STEP}" -le 6 ]; then
  echo ""
  echo "=== Step 6 — settle ==="

  echo "--- [Step 6.1] Invoking Settle for T-CLI1 as BankA1 endorsed by BOTH regulators ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses peer0.rega.consortium.local:7051 --tlsRootCertFiles "${PEER0_REGA_CA}" \
    --peerAddresses peer0.regb.consortium.local:8051 --tlsRootCertFiles "${PEER0_REGB_CA}" \
    -c '{"function":"Settle","Args":["T-CLI1"]}' \
    --waitForEvent

  echo "--- [Step 6.2] Verifying GetTrade T-CLI1 after Settle ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetTrade","Args":["T-CLI1"]}'

  echo ""
  echo "=== Step 6 Negative Check — SBE Enforcement with T-CLI3 ==="
  NOW3=$(date +%s)
  ACCEPT_BY3=$((NOW3+600))
  CUTOFF3=$((NOW3+1200))
  DETAIL3='{"tradeId":"T-CLI3","ccyA":"INR","amountA":1000000000,"ccyB":"SGD","amountB":16000000,"proposer":"BankA1MSP","cparty":"BankB1MSP","fxRate":"0.016","reference":"cli3","salt":"0123456789abcdef0123456789abcdef"}'

  echo "--- [Step 6.neg.1] Invoking ProposeTrade for T-CLI3 as BankA1 ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c "{\"function\":\"ProposeTrade\",\"Args\":[\"T-CLI3\",\"INR\",\"1000000000\",\"SGD\",\"16000000\",\"BankB1MSP\",\"${ACCEPT_BY3}\",\"${CUTOFF3}\"]}" \
    --transient "{\"detail\":\"$(b64 "${DETAIL3}")\",\"salt\":\"$(b64 33333333333333333333333333333333)\"}" \
    --waitForEvent

  echo "--- [Step 6.neg.2] Invoking AcceptTrade for T-CLI3 as BankB1 ---"
  setGlobals bankb1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"AcceptTrade","Args":["T-CLI3"]}' \
    --transient "{\"detail\":\"$(b64 "${DETAIL3}")\",\"salt\":\"$(b64 44444444444444444444444444444444)\"}" \
    --waitForEvent

  echo "--- [Step 6.neg.3] Invoking Settle for T-CLI3 with RegA ONLY (MUST FAIL ENDORSEMENT_POLICY_FAILURE) ---"
  setGlobals banka1
  set +e
  FAIL_OUT=$(peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses peer0.rega.consortium.local:7051 --tlsRootCertFiles "${PEER0_REGA_CA}" \
    -c '{"function":"Settle","Args":["T-CLI3"]}' \
    --waitForEvent 2>&1)
  FAIL_RC=$?
  set -e
  echo "${FAIL_OUT}"

  if [ $FAIL_RC -ne 0 ] || echo "${FAIL_OUT}" | grep -qi "ENDORSEMENT_POLICY_FAILURE"; then
    echo "PASS: Settle with RegA only correctly failed (status: ENDORSEMENT_POLICY_FAILURE)"
  else
    echo "ERROR: Settle should have failed endorsement policy check but succeeded!"
    exit 1
  fi

  echo "--- [Step 6.neg.4] Invoking Settle for T-CLI3 correctly endorsed by BOTH RegA and RegB ---"
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses peer0.rega.consortium.local:7051 --tlsRootCertFiles "${PEER0_REGA_CA}" \
    --peerAddresses peer0.regb.consortium.local:8051 --tlsRootCertFiles "${PEER0_REGB_CA}" \
    -c '{"function":"Settle","Args":["T-CLI3"]}' \
    --waitForEvent

  echo "--- [Step 6.neg.5] Verifying GetTrade T-CLI3 is SETTLED (not left dangling) ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetTrade","Args":["T-CLI3"]}'

  echo "--- [Step 6.neg.6] Bookkeeping on T-CLI3: releasing holds ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"SettleDebit","Args":["T-CLI3","A"]}' \
    --waitForEvent

  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"CreditPayee","Args":["T-CLI3","B"]}' \
    --waitForEvent

  setGlobals bankb1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"SettleDebit","Args":["T-CLI3","B"]}' \
    --waitForEvent

  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"CreditPayee","Args":["T-CLI3","A"]}' \
    --waitForEvent
fi

# Step 7 — credit by payee alone
if [ "${FROM_STEP}" -le 7 ]; then
  echo ""
  echo "=== Step 7 — credit by payee alone ==="

  echo "--- [Step 7.1] Invoking CreditPayee T-CLI1 leg B as BankA1 ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"CreditPayee","Args":["T-CLI1","B"]}' \
    --waitForEvent

  echo "--- [Step 7.2] Verifying GetAccount SGD BankA1MSP as banka1 ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["SGD","BankA1MSP"]}'

  echo "--- [Step 7.3] Verifying GetTrade T-CLI1 after CreditPayee B ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetTrade","Args":["T-CLI1"]}'
fi

# Step 8 — remaining bookkeeping
if [ "${FROM_STEP}" -le 8 ]; then
  echo ""
  echo "=== Step 8 — remaining bookkeeping ==="

  echo "--- [Step 8.1] as BankB1: SettleDebit T-CLI1 leg B ---"
  setGlobals bankb1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"SettleDebit","Args":["T-CLI1","B"]}' \
    --waitForEvent

  echo "--- [Step 8.2] Verifying GetAccount SGD BankB1MSP (held 0) ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["SGD","BankB1MSP"]}'

  echo "--- [Step 8.3] as BankB1: CreditPayee T-CLI1 leg A ---"
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"CreditPayee","Args":["T-CLI1","A"]}' \
    --waitForEvent

  echo "--- [Step 8.4] Verifying GetAccount INR BankB1MSP ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankB1MSP"]}'

  echo "--- [Step 8.5] as BankA1: SettleDebit T-CLI1 leg A ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"SettleDebit","Args":["T-CLI1","A"]}' \
    --waitForEvent

  echo "--- [Step 8.6] Verifying GetAccount INR BankA1MSP (held 0) ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankA1MSP"]}'

  echo "--- [Step 8.7] as BankA1: CreditPayee T-CLI1 leg B again (idempotent) ---"
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"CreditPayee","Args":["T-CLI1","B"]}' \
    --waitForEvent

  echo "--- [Step 8.8] Verifying GetAccount SGD BankA1MSP (balance unchanged) ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["SGD","BankA1MSP"]}'
fi

# Step 9 — expiry path (quick)
if [ "${FROM_STEP}" -le 9 ]; then
  echo ""
  echo "=== Step 9 — expiry path ==="
  NOW2=$(date +%s)
  ACCEPT_BY2=$((NOW2+5))
  CUTOFF2=$((NOW2+600))
  DETAIL2='{"tradeId":"T-CLI2","ccyA":"INR","amountA":10000000000,"ccyB":"SGD","amountB":160000000,"proposer":"BankA1MSP","cparty":"BankB1MSP","fxRate":"0.016","reference":"cli2","salt":"0123456789abcdef0123456789abcdef"}'

  echo "--- [Step 9.1] as BankA1: ProposeTrade T-CLI2 with acceptBy=${ACCEPT_BY2} ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c "{\"function\":\"ProposeTrade\",\"Args\":[\"T-CLI2\",\"INR\",\"10000000000\",\"SGD\",\"160000000\",\"BankB1MSP\",\"${ACCEPT_BY2}\",\"${CUTOFF2}\"]}" \
    --transient "{\"detail\":\"$(b64 "${DETAIL2}")\",\"salt\":\"$(b64 22222222222222222222222222222222)\"}" \
    --waitForEvent

  echo "Sleeping 8 seconds for acceptBy window to expire..."
  sleep 8

  echo "--- [Step 9.2] as Auditor: invoke ExpireTrade T-CLI2 ---"
  setGlobals auditor
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"ExpireTrade","Args":["T-CLI2"]}' \
    --waitForEvent

  echo "--- [Step 9.3] as BankA1: invoke ReturnHold T-CLI2 leg A ---"
  setGlobals banka1
  peer chaincode invoke \
    -o orderer.consortium.local:7050 --ordererTLSHostnameOverride orderer.consortium.local \
    --tls --cafile "${ORDERER_CA}" \
    -C settlement -n settlement-cc \
    --peerAddresses "${CORE_PEER_ADDRESS}" --tlsRootCertFiles "${CORE_PEER_TLS_ROOTCERT_FILE}" \
    -c '{"function":"ReturnHold","Args":["T-CLI2","A"]}' \
    --waitForEvent

  echo "--- [Step 9.4] Verifying GetAccount INR BankA1MSP (held 0, available restored) ---"
  peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetAccount","Args":["INR","BankA1MSP"]}'
fi

echo ""
echo "============================================================"
echo "=== CLI ROUND-TRIP COMPLETED SUCCESSFULLY!                ==="
echo "============================================================"
