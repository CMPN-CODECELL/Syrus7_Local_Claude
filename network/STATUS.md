# STATUS.md — Network Agent Deliverables & Verification Tracking

| id | task | exit test | depends on | state | proof |
|---|---|---|---|---|---|
| NET-01 | Environment doctor check (`make doctor`) | `make doctor` | - | DONE | `make doctor` -> SUCCESS: Environment prerequisites satisfied |
| NET-02 | Cryptographic configuration (`network/crypto-config.yaml` & `generate-crypto.sh`) | `test -f network/crypto-config.yaml && grep -q 'EnableNodeOUs: true' network/crypto-config.yaml && grep -q 'Count: 2' network/crypto-config.yaml` | NET-01 | DONE | crypto-config.yaml and generate-crypto.sh validated with 5 orgs, NodeOUs, 2 users |
| NET-03 | Channel genesis & participation config (`network/configtx.yaml` & `create-channel.sh`) | `test -f network/configtx.yaml && grep -q 'SettlementChannel' network/configtx.yaml && grep -q 'V2_5' network/configtx.yaml` | NET-02 | TODO | - |
| NET-04 | Core consortium compose layout (`docker-compose.yml`) | `docker compose config \| grep -q 'peer0.rega' && docker compose config \| grep -q 'orderer.consortium'` | NET-03 | TODO | - |
| NET-05 | Channel join & Anchor peer setup (`network/scripts/join-peers.sh` & `network/scripts/set-anchors.sh`) | `test -f network/scripts/join-peers.sh && test -f network/scripts/set-anchors.sh` | NET-04 | TODO | - |
| NET-06 | Private data collections specification (`network/collections.json`) | `jq 'length' network/collections.json \| grep -q '^4$' && jq '.[].requiredPeerCount' network/collections.json \| grep -q '^0$'` | NET-03 | TODO | - |
| NET-07 | CCAAS chaincode packaging (`network/ccaas/` metadata & literal connection.json per org & package.sh) | `test -f network/ccaas/metadata.json && test -f network/ccaas/package.sh && for o in rega regb banka1 bankb1 auditor; do test -f network/ccaas/$$o/connection.json \|\| exit 1; done` | NET-05 | TODO | - |
| NET-08 | CCAAS compose services (`docker-compose-cc.yml`) | `docker compose --env-file network/ccaas/package-ids.env -f docker-compose-cc.yml config \| grep -q 'cc.rega' && docker compose --env-file network/ccaas/package-ids.env -f docker-compose-cc.yml config \| grep -q 'cc.auditor'` | NET-07 | TODO | - |
| NET-09 | Chaincode deployment orchestrator (`network/scripts/deploy-cc.sh`) | `test -f network/scripts/deploy-cc.sh && grep -q 'checkcommitreadiness' network/scripts/deploy-cc.sh && grep -q 'InitLedger' network/scripts/deploy-cc.sh` | NET-08, NET-06 | TODO | - |
| NET-10 | Chaincode redeployment sequence bumping (`network/scripts/redeploy-cc.sh` & `make redeploy-cc`) | `test -f network/scripts/redeploy-cc.sh && grep -q 'redeploy-cc:' Makefile` | NET-09 | TODO | - |
| NET-11 | API member node integration & Wallets (`docker-compose-app.yml` & `network/scripts/setup-wallets.sh`) | `test -f docker-compose-app.yml && test -f network/scripts/setup-wallets.sh && grep -q 'up-app:' Makefile` | NET-02, NET-04 | TODO | - |
| NET-12 | High-availability jurisdiction failure controls (`make stop-jurb` & `make start-jurb`) | `grep -q 'stop-jurb:' Makefile && grep -q 'start-jurb:' Makefile` | NET-08, NET-11 | TODO | - |
| NET-13 | Full lifecycle orchestration & clean teardown (`Makefile` `make up`, `make down`) | `make doctor && grep -q 'deploy-network.sh up' Makefile && grep -q 'deploy-network.sh down' Makefile` | NET-09, NET-10, NET-11, NET-12 | TODO | - |
| NET-14 | End-to-end network deployment, commitment & resilience verification | `bash C:/Users/Vedant/.gemini/antigravity-ide/brain/2e763d19-1fd1-496f-bb64-c1ed4ab3b7fb/scratch/check_committed.sh && docker inspect peer0.banka1 \| grep -q 'ORGLEADER=true'` | NET-13 | TODO | - |
