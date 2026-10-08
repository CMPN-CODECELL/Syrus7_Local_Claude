# STACK.md — Consortium Architecture & Technology Stack

| Layer | Component | Version / Specification | Role |
|---|---|---|---|
| **Distributed Ledger** | Hyperledger Fabric | 2.5.x LTS | Channel `settlement`, LevelDB, Raft consensus |
| **Smart Contract** | Go | 1.21+ (`fabric-contract-api-go` v1.2+) | Chaincode-as-a-service (ccaas) `settlement-cc` |
| **Consensus / Orderers** | etcdraft | 3 nodes (RegA, RegB, Auditor) | Crash Fault Tolerant (CFT) ordering |
| **Data Privacy** | Private Data Collections | PDCs: `coll_INR_A1`, `coll_INR_B1`, `coll_SGD_A1`, `coll_SGD_B1` | Balance privacy, transient salting, SBE |
| **Member Node API** | Node.js | Node 20 LTS, Express, ESM, `@hyperledger/fabric-gateway` v1.5+ | Gateway SDK, route handlers, 10s automation loop |
| **User Interface** | Static Web / Vanilla JS | HTML5, Tailwind CSS, Space Grotesk, Atkinson Hyperlegible Next | Institutional PvP UI served directly by API containers |
| **Identity & Security** | Cryptogen & X.509 | Pre-generated org identities (`operator`, `approver`, `trader`) | `X-Operator` header identity routing (disclosed) |
| **External Systems** | RTGS Simulators | Node/Express | Simulated Reserve accounts, HMAC webhooks, chaos endpoints |
| **Dev / Runtime** | Docker Compose | Compose v2 under Linux / WSL2 | 5 orgs, 5 peers, 5 ccaas containers, 5 APIs |

## Port & Container Topology

| Container | Domain / Host | Ports | MSP ID |
|---|---|---|---|
| `orderer.consortium` | `orderer.consortium.local` | 7050, 7053 | `OrdererMSP` |
| `peer0.rega` | `peer0.rega.consortium.local` | 7051 | `RegAMSP` |
| `peer0.regb` | `peer0.regb.consortium.local` | 8051 | `RegBMSP` |
| `peer0.banka1` | `peer0.banka1.consortium.local` | 9051 | `BankA1MSP` |
| `peer0.bankb1` | `peer0.bankb1.consortium.local` | 10051 | `BankB1MSP` |
| `peer0.auditor` | `peer0.auditor.consortium.local` | 11051 | `AuditorMSP` |
| `api.rega` | `localhost:3001` | 3001 | RegA Member API & UI |
| `api.regb` | `localhost:3002` | 3002 | RegB Member API & UI |
| `api.banka1` | `localhost:3003` | 3003 | Bank A1 Member API & UI |
| `api.bankb1` | `localhost:3004` | 3004 | Bank B1 Member API & UI |
| `api.auditor` | `localhost:3005` | 3005 | Auditor Member API & UI |
