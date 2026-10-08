# NETWORK.md — Fabric network, Compose, Makefile

Owner: network agent. Directories: `network/`, root `Makefile`, `docker-compose.yml`.
Base everything on `fabric-samples` v2.5 `test-network` conventions (compose file
shapes, `scripts/envVar.sh` pattern, `configtx.yaml` structure), **generalised to 5 peer orgs**.
Clone `fabric-samples` at tag `v2.5.x` into `network/_ref/` for reference only; do not vendor it.

## 1. Topology

| Container | MSP | Ports (host) | Notes |
|---|---|---|---|
| `orderer.consortium` | `OrdererMSP` | 7050, 7053 (admin) | Raft, single node. Narrative: operated by RegA. |
| `peer0.rega` | `RegAMSP` | 7051 | |
| `peer0.regb` | `RegBMSP` | 8051 | |
| `peer0.banka1` | `BankA1MSP` | 9051 | |
| `peer0.bankb1` | `BankB1MSP` | 10051 | |
| `peer0.auditor` | `AuditorMSP` | 11051 | |
| `cc.rega`, `cc.regb`, `cc.banka1`, `cc.bankb1`, `cc.auditor` | — | none | ccaas chaincode containers, one per org, same image |
| `api.rega` … `api.auditor` | — | 3001–3005 | from `api/` (api agent builds image; you wire it) |

Domain: `consortium.local`. Peer DNS names: `peer0.rega.consortium.local` etc.
All peers: LevelDB, TLS enabled, gossip bootstrap to themselves, `CORE_PEER_GOSSIP_ORGLEADER=true`, `CORE_PEER_GOSSIP_USELEADERELECTION=false`.

## 2. Crypto — `network/crypto-config.yaml`

```yaml
OrdererOrgs:
  - Name: Orderer
    Domain: consortium.local
    EnableNodeOUs: true
    Specs: [{ Hostname: orderer }]
PeerOrgs:
  - { Name: RegA,    Domain: rega.consortium.local,    EnableNodeOUs: true, Template: { Count: 1 }, Users: { Count: 2 } }
  - { Name: RegB,    Domain: regb.consortium.local,    EnableNodeOUs: true, Template: { Count: 1 }, Users: { Count: 2 } }
  - { Name: BankA1,  Domain: banka1.consortium.local,  EnableNodeOUs: true, Template: { Count: 1 }, Users: { Count: 2 } }
  - { Name: BankB1,  Domain: bankb1.consortium.local,  EnableNodeOUs: true, Template: { Count: 1 }, Users: { Count: 2 } }
  - { Name: Auditor, Domain: auditor.consortium.local, EnableNodeOUs: true, Template: { Count: 1 }, Users: { Count: 2 } }
```

Identity mapping for the API wallet (User1 = operator, User2 = approver):
`rega-operator=User1@rega`, `rega-approver=User2@rega`, `regb-*` likewise,
`a1-trader=User1@banka1`, `a1-approver=User2@banka1`, `b1-*` likewise,
`aud-reader=User1@auditor`.

## 3. Channel — `network/configtx.yaml`

- Orgs: `OrdererOrg` + 5 peer orgs, each with `AnchorPeers` and NodeOU policies (`Readers`/`Writers`/`Admins`/`Endorsement`) as in `test-network`.
- Orderer: `OrdererType: etcdraft`, one consenter, `BatchTimeout: 1s`, `MaxMessageCount: 50`.
- Application capabilities `V2_5`. Channel capabilities `V2_0`.
- Application policies: `LifecycleEndorsement: MAJORITY Endorsement`, `Endorsement: MAJORITY Endorsement`.
- Profile `SettlementChannel` with all 5 orgs. Use channel participation API (`osnadmin`) — no system channel.

## 4. Collections — `network/collections.json`

```json
[
 {"name":"coll_INR_A1","policy":"OR('RegAMSP.member','BankA1MSP.member','AuditorMSP.member')","requiredPeerCount":0,"maxPeerCount":3,"blockToLive":0,"memberOnlyRead":true,"memberOnlyWrite":true,
  "endorsementPolicy":{"signaturePolicy":"OR('RegAMSP.member','BankA1MSP.member','AuditorMSP.member')"}},
 {"name":"coll_INR_B1","policy":"OR('RegAMSP.member','BankB1MSP.member','AuditorMSP.member')","requiredPeerCount":0,"maxPeerCount":3,"blockToLive":0,"memberOnlyRead":true,"memberOnlyWrite":true,
  "endorsementPolicy":{"signaturePolicy":"OR('RegAMSP.member','BankB1MSP.member','AuditorMSP.member')"}},
 {"name":"coll_SGD_A1","policy":"OR('RegBMSP.member','BankA1MSP.member','AuditorMSP.member')","requiredPeerCount":0,"maxPeerCount":3,"blockToLive":0,"memberOnlyRead":true,"memberOnlyWrite":true,
  "endorsementPolicy":{"signaturePolicy":"OR('RegBMSP.member','BankA1MSP.member','AuditorMSP.member')"}},
 {"name":"coll_SGD_B1","policy":"OR('RegBMSP.member','BankB1MSP.member','AuditorMSP.member')","requiredPeerCount":0,"maxPeerCount":3,"blockToLive":0,"memberOnlyRead":true,"memberOnlyWrite":true,
  "endorsementPolicy":{"signaturePolicy":"OR('RegBMSP.member','BankB1MSP.member','AuditorMSP.member')"}}
]
```

`requiredPeerCount: 0` is deliberate: scene 5 commits a write to `coll_SGD_A1` while RegB is down; the Auditor peer will receive it, but even if nobody did, the tx must commit.

## 5. Chaincode deployment — ccaas

- Package: `network/ccaas/metadata.json` `{"type":"ccaas","label":"settlement_1"}` and `connection.json` `{"address":"{{.peername}}_settlement_ccaas:9999","dial_timeout":"10s","tls_required":false}` — simpler: one `connection.json` per org with the literal address `cc.<org>:9999`, packaged per org (package IDs will then differ per org — that is allowed as long as `approveformyorg` uses each org's own package ID; or use the `{{.peername}}` template form with `CORE_PEER_ID` set accordingly. Pick the template form; it's what `deployCCAAS.sh` does).
- Peer `core.yaml`: copy test-network `compose/docker/peercfg/core.yaml` (has `externalBuilders` with `ccaas_builder`). Mount at `/etc/hyperledger/peercfg`.
- Chaincode container env: `CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999`, `CORE_CHAINCODE_ID_NAME=<packageId>`.
- Lifecycle: install on all 5 peers → `approveformyorg` ×5 with
`--signature-policy "OR('RegAMSP.peer','RegBMSP.peer','BankA1MSP.peer','BankB1MSP.peer','AuditorMSP.peer')" --collections-config network/collections.json --init-required=false` → `checkcommitreadiness` → commit with all 5 peer addresses → invoke `InitLedger` once from RegA.
- Script: `network/scripts/deploy-cc.sh` with `CC_VERSION` and `CC_SEQUENCE` env for redeploys.

## 6. Makefile targets (root)

### Runtime Environment Rule (CRITICAL)
**Hard Rule:** `cryptogen`, `configtxgen`, `osnadmin`, and `peer` are Linux binaries and must **never** be run directly on Windows host.
The build and execution environment must run under **WSL2** (Ubuntu/Debian with Docker Desktop WSL2 integration enabled). Clone/run inside the WSL filesystem (`~/repo`, avoiding `/mnt/c/...` for 5–10× faster Docker bind mount performance). If running outside WSL2, CLI generation steps must execute inside `hyperledger/fabric-tools:2.5` containers via `docker run --rm -v $(pwd)/network:/work -w /work --network consortium ...`.

| Target | Does |
|---|---|
| `make doctor` | **First target run**: checks `docker`, `docker compose`, `go`, `node`, `jq`, and verifies `uname -s` is `Linux` (WSL2 environment) — fails fast with a clear message otherwise. |
| `make up` | cryptogen → configtxgen genesis → compose up (orderer, peers) → create channel via osnadmin → join 5 peers → set anchor peers → build chaincode image → start cc containers → deploy-cc.sh → InitLedger → compose up api + ui → print URLs. Must finish < 5 min on a laptop. |
| `make down` | compose down -v, remove crypto, channel artifacts, cc images |
| `make redeploy-cc` | bump sequence, re-install/approve/commit |
| `make stop-jurb` / `make start-jurb` | docker stop/start peer0.regb cc.regb api.regb peer0.bankb1 cc.bankb1 api.bankb1 — used by scene 5 |
| `make logs ORG=banka1` | tail peer + cc + api logs for one org |
| `make smoke` | api/scripts/smoke.sh (all scenes) |
| `make demo` | api/scripts/smoke.sh or demo runbook |
| `make test-cc` | cd chaincode && go test ./... |

## 7. Compose layout
`docker-compose.yml` (orderer, 5 peers), `docker-compose-cc.yml` (5 ccaas), `docker-compose-app.yml` (5 APIs + UI static). Network name `consortium`. Volumes for peer ledgers so docker stop/start preserves state.

## 8. Checkpoint H4 — exit criteria
`make up` completes; `peer channel getinfo` on every peer shows the same height; `peer chaincode query -C settlement -n settlement-cc -c '{"function":"GetRules","Args":["JUR-A"]}'` from `peer0.rega` returns version 1.
Fallback if not met by H4: drop Auditor (4 orgs). Change collections to 2 members each, lifecycle MAJORITY = 3 of 4. Update `MSPToCode` in chaincode accordingly. Nothing else changes.
