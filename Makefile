.DEFAULT_GOAL := doctor

export MSYS_NO_PATHCONV=1

ifeq ($(OS),Windows_NT)
    SHELL := C:/Program Files/Git/bin/bash.exe
    .SHELLFLAGS := -c
else
    SHELL := /bin/bash
    .SHELLFLAGS := -c
endif

.PHONY: doctor up down redeploy-cc stop-jurb start-jurb logs smoke demo test-cc

doctor:
	@echo "Checking environment prerequisites..."
	@which docker >/dev/null 2>&1 || (echo "ERROR: docker is not installed or not in PATH"; exit 1)
	@docker compose version >/dev/null 2>&1 || (echo "ERROR: docker compose is not available"; exit 1)
	@which go >/dev/null 2>&1 || (echo "ERROR: go is not installed"; exit 1)
	@which node >/dev/null 2>&1 || (echo "ERROR: node is not installed"; exit 1)
	@which jq >/dev/null 2>&1 || (echo "ERROR: jq is not installed"; exit 1)
	@(test "$$(uname -s)" = "Linux" || wsl.exe -e uname -s 2>/dev/null | grep -q "Linux" || (echo "ERROR: Linux kernel / WSL2 environment required"; exit 1))
	@echo "SUCCESS: Environment prerequisites satisfied (Linux/WSL2 kernel, Docker, Docker Compose, Go, Node, JQ)."

up:
	@echo "Starting consortium network (Phase 1: Orderer + 5 Peers)..."
	@"$(SHELL)" ./network/scripts/deploy-network.sh up

down:
	@echo "Tearing down consortium network..."
	@"$(SHELL)" ./network/scripts/deploy-network.sh down

redeploy-cc:
	@echo "Redeploying chaincode..."
	@"$(SHELL)" ./network/scripts/deploy-cc.sh

stop-jurb:
	docker stop peer0.regb cc.regb api.regb peer0.bankb1 cc.bankb1 api.bankb1

start-jurb:
	docker start peer0.regb cc.regb api.regb peer0.bankb1 cc.bankb1 api.bankb1

logs:
	docker compose logs -f peer0.$(ORG) cc.$(ORG) api.$(ORG)

smoke:
	@"$(SHELL)" ./api/scripts/smoke.sh

demo: smoke

test-cc:
	cd chaincode && go test -v ./...
