# QUESTIONS.md — Design queries & clarifications

Agents: If you believe any part of the design or specification needs clarification or contains an apparent issue, append your query here and proceed with the specified fallback or default behavior.

| ID | Date | Agent | Question / Observation | Proposed Resolution | Status |
|---|---|---|---|---|---|
| Q-001 | 2026-10-09 | network | `chaincode/Dockerfile` not yet provided by chaincode agent (directory contains only `.gitkeep`). Phase 2 built placeholder CCAAS image from `network/_ref/asset-transfer-basic/chaincode-external`. `InitLedger` invoked successfully; post-deploy query for `GetRules` returns function not found until chaincode agent delivers `chaincode/`. | Deployed placeholder for Phase 2 network verification; chaincode agent to provide `chaincode/Dockerfile` and Go implementation per SPEC.md. `make redeploy-cc` will build and deploy real chaincode once provided. | RESOLVED (`chaincode/Dockerfile` delivered and deployed) |
| Q-002 | 2026-10-09 | network | InitLedger bootstrap signed by Auditor because memberOnlyWrite requires a member of every collection written. | AuditorMSP is a member of all four named collections; InitLedger is invoked endorsed by peer0.auditor. | RESOLVED |

