#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

MODE="${1:-up}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"

if [ "$MODE" = "up" ]; then
  echo "============================================================"
  echo ">>> [Step 1/5] Generating cryptographic material..."
  echo "============================================================"
  "${BASH}" "${SCRIPT_DIR}/generate-crypto.sh"

  echo ""
  echo "============================================================"
  echo ">>> [Step 2/5] Starting Docker containers (Orderer + 5 Peers)..."
  echo "============================================================"
  cd "${ROOT_DIR}"
  docker compose up -d orderer.consortium peer0.rega peer0.regb peer0.banka1 peer0.bankb1 peer0.auditor

  echo "Polling orderer until osnadmin channel list returns 200 (max 60s)..."
  HOST_DIR="${ROOT_DIR}"
  if pwd -W >/dev/null 2>&1; then
    HOST_DIR="$(pwd -W)"
  fi
  docker run --rm \
    -v "${HOST_DIR}/network:/work" \
    -w /work \
    --network consortium \
    hyperledger/fabric-tools:2.5 \
    bash -c '
      set -euo pipefail
      . scripts/envVar.sh
      START_TIME=$(date +%s)
      TIMEOUT=60
      while true; do
        set +e
        osnadmin channel list \
          -o orderer.consortium.local:7053 \
          --ca-file "${ORDERER_CA}" \
          --client-cert "${ORDERER_ADMIN_TLS_SIGN_CERT}" \
          --client-key "${ORDERER_ADMIN_TLS_PRIVATE_KEY}" >/dev/null 2>&1
        RES=$?
        set -e
        if [ $RES -eq 0 ]; then
          echo "Orderer is ready (osnadmin HTTP 200)."
          break
        fi
        NOW=$(date +%s)
        if [ $((NOW - START_TIME)) -ge ${TIMEOUT} ]; then
          echo "ERROR: Timed out waiting for orderer after ${TIMEOUT}s"
          exit 1
        fi
        sleep 1
      done
    '

  echo ""
  echo "============================================================"
  echo ">>> [Step 3/5] Creating channel 'settlement' & joining orderer..."
  echo "============================================================"
  "${BASH}" "${SCRIPT_DIR}/create-channel.sh" settlement

  echo ""
  echo "============================================================"
  echo ">>> [Step 4/5] Joining all 5 peers to channel 'settlement'..."
  echo "============================================================"
  "${BASH}" "${SCRIPT_DIR}/join-peers.sh" settlement

  echo ""
  echo "============================================================"
  echo ">>> [Step 5/5] Verifying / Setting anchor peers..."
  echo "============================================================"
  "${BASH}" "${SCRIPT_DIR}/set-anchors.sh" settlement all

  echo ""
  echo "============================================================"
  echo ">>> Consortium network is UP (Phase 1 complete)!"
  echo "============================================================"

elif [ "$MODE" = "down" ]; then
  echo "============================================================"
  echo ">>> Tearing down consortium network & removing volumes..."
  echo "============================================================"
  cd "${ROOT_DIR}"
  docker compose down -v --remove-orphans || true

  echo "Cleaning up generated crypto and channel artifacts..."
  rm -rf "${ROOT_DIR}/network/organizations"
  rm -rf "${ROOT_DIR}/network/channel-artifacts"

  echo "Verifying cleanup..."
  REMAINING_CONTAINERS=$(docker ps -a --filter "name=orderer.consortium" --filter "name=peer0." -q)
  if [ -n "$REMAINING_CONTAINERS" ]; then
    echo "Removing residual containers..."
    docker rm -f $REMAINING_CONTAINERS || true
  fi

  REMAINING_VOLUMES=$(docker volume ls --filter "name=syrus70" --filter "name=consortium" --filter "name=peer0" -q)
  if [ -n "$REMAINING_VOLUMES" ]; then
    echo "Removing residual volumes: $REMAINING_VOLUMES"
    docker volume rm -f $REMAINING_VOLUMES || true
  fi

  echo "============================================================"
  echo ">>> Network down: all containers and volumes removed cleanly."
  echo "============================================================"

else
  echo "Usage: $0 [up|down]"
  exit 1
fi
