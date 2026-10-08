Cross-Border PvP Settlement Consortium on Hyperledger Fabric — System DesignBefore anything else, one framing point that drives every decision below:This is not a web app with a blockchain bolted on. The ledger is the system of record for value. Everything else (APIs, Postgres, UI) is a per-institution convenience layer that must never be trusted for settlement truth.Several items in your 22-step template (CDN, Redis, password hashing, CSRF) are either irrelevant or secondary here. I'll cover them honestly — including saying "don't build this" where that's the right answer.STEP 0 — Assumptions I'm Making (please correct me)# Assumption Why it matters A1Wholesale, not retail: participants are licensed institutions, not consumers.Volume is low (thousands/day, not millions), privacy &amp; finality matter more than TPS.A2Two jurisdictions: JUR-A (INR, Asia/Kolkata) and JUR-B (SGD, Asia/Singapore). Names are placeholders.Different time zones make operating-hour rules non-trivial, which is the point.A3Token model = tokenised central-bank reserves ("wholesale CBDC-like"). Each jurisdiction's regulator org is the sole issuer of its currency token, backed 1:1 by reserves in that jurisdiction's RTGS.Commercial-bank-issued tokens (tokenised deposits) introduce credit risk between banks — exactly the Herstatt problem. Issuer = central bank removes it. This is a deliberate design choice, not the only option.A4Cash leg: simulated RTGS per jurisdiction, exposed as a REST service with accounts, transfers, and webhooks.Required to be explicit. See §8 (Cash Leg).A5Hackathon/internship timeline: MVP in ~6–8 weeks by 2–4 developers.Rules out Fabric Token SDK + ZK, Kubernetes operators, etc. for MVP.A6Team is comfortable with TypeScript; Go is acceptable for chaincode.If you only know TS, write chaincode in TS too — I'll flag the trade-off.A7Scale target: 2 regulators + 4–6 banks + 1 auditor initially; up to ~30 orgs in V2.Fabric channel/collection design depends on org count.Open questions I'd normally block on (I've picked defaults so you can proceed):Should banks be allowed to hold foreign currency tokens directly (Bank A holds SGD tokens), or only via a local correspondent? → Default: yes, as an "approved foreign participant" — it's what makes PvP possible on one platform.Is the auditor a single consortium-wide org or one per jurisdiction? → Default: one consortium auditor org (simpler), with jurisdiction regulators also having full read on their own currency.Must FX rate discovery be on-platform? → Default: no. Rate is agreed bilaterally off-platform and recorded in the trade proposal. Building an FX matching engine is a different product.STEP 1 — Requirements1.1 Functional RequirementsID Requirement Source F1Consortium of ≥2 jurisdictions, ≥5 member orgs, each with own MSP/CA. No single org can change network config, deploy chaincode, or settle alone."A real consortium"F2Regulator orgs mint/burn currency tokens against RTGS reserve movements. Banks request issuance/redemption."Token usage"F3Token holder eligibility: whitelist of accounts per currency maintained by that currency's regulator."who may hold it"F4Cross-border trade: two legs, two currencies, two payers; atomic PvP — both legs settle or neither."Cross-border exchange", "no one pays without being paid"F5Per-jurisdiction rule set (operating hours, per-tx limit, daily limit, eligibility, blocked accounts). Violations are refused and the refusal is recorded on-ledger with reason."Jurisdictional rules"F6Cut-off/timeout model: holds expire; expired trades are cancellable by anyone; the state of each party after any failure is deterministic and queryable."When one side fails"F7No double-use: value committed to a trade is held and unavailable to any other trade."No double use"F8Privacy: bank sees its own accounts and trades; regulator sees all activity in its currency; auditor sees everything and can reconstruct any trade's full history."Access &amp; privacy"F9Cash leg connector to (simulated) RTGS with explicit reconciliation."The cash leg"F10Operator UI per institution (trader, approver, ops, regulator, auditor views).ImpliedF11Maker–checker approval for issuance/redemption and trades above a threshold.Production hygiene (bank requirement)1.2 Non-Functional Requirements (all numbers are assumptions)Dimension Assumption Implication Users~50–300 human operators across all orgsTiny. No CDN, no horizontal UI scaling needed.Concurrent users≤50Single API instance per org is fine.Throughput5k–20k trades/day; peak ~20 TPS ledger writes (each trade ≈ 4–6 ledger txs)Fabric Raft comfortably does 300–1000 TPS. Not the bottleneck.LatencyTrade settlement finality &lt; 5 s (p95); UI reads &lt; 300 msFabric block time ~1–2 s; reads come from off-chain Postgres index.Availability99.9% during operating windows; ordering service tolerates ⌊(n−1)/2⌋ failures5 orderers across ≥3 orgs. 2 peers per org in prod.Data volume~50k ledger txs/day → ~20–50 GB/yr ledger per peer; Postgres index similarTrivial. No partitioning for years.SecurityPKI identities, HSM-backed keys for issuers in prod, full audit trail, no key ever leaves org boundaryFabric CA + Vault/HSM.RecoveryRPO = 0 for ledger (replicated by design); RTO &lt; 1 h for any single org's stack; off-chain index fully rebuildable from ledgerIndex is a cache, not a source of truth.ComplianceTx data retention ≥ 7–10 years; PDCs with blockToLive = 0 (never purge)1.3 Actors &amp; PermissionsActor Org type Can do Cannot do Trader (bank)BankPropose/accept trades, place holds, view own accounts/tradesApprove own trades above threshold, mint/burnApprover (bank)BankApprove trades/issuance requests above threshold (4-eyes)Act as trader on same itemOps (bank)BankManage operators, view RTGS reconciliation, retry stuck txsChange ledger dataRegulator operatorRegulatorMint/burn after RTGS confirmation, update jurisdiction rules, whitelist holders, freeze accounts, force-release expired holds in own currencySee other jurisdiction's currency PDCAuditorAuditorRead everything (all PDCs), reconstruct trade history, export evidenceWrite anythingConsortium admin (multi-sig)All orgs' adminsChannel config updates, chaincode approvals (MAJORITY)Act unilaterallyRTGS simulatorExternal systemConfirm fiat credits/debits via webhookTouch ledger directlyScheduler/workerSystemTrigger expireTrade after cut-off; retry MVCC-failed txsDecide outcomes (chaincode decides)1.4 Core Use CasesIssuance: Bank A1 transfers ₹100M to the regulator's reserve account in RTGS-A → RTGS webhook → Regulator A operator approves → chaincode mint credits A1's INR account.Cross-border PvP trade: Bank A1 sells ₹100M for S$1.6M to Bank B1 → propose → accept → both hold → atomic settle → release. (Detailed in §8.)Rule refusal: B1 tries to hold at 23:00 SGT outside JUR-B window → chaincode records REFUSAL with OUTSIDE_OPERATING_HOURS, no state change.Counterparty failure: A1 placed hold, B1 goes silent, cut-off passes → expireTrade → A1 releases hold back to itself; nothing lost.Redemption: B1 burns S$ tokens → Regulator B pays out in RTGS-B.Audit: Auditor queries trade T-123 → gets every tx, every refusal, both PDC payloads, with block numbers and signatures.STEP 2 — Architectural Requirements &amp; Reasoning2.1 Key design problem: atomic PvP with privacy on FabricFabric gives you atomicity within one transaction on one channel. The naive solution — one channel, all balances public, one tx moves both currencies — is atomic but fails F8 (privacy). Private Data Collections (PDCs) give privacy but a single tx that reads two PDCs needs endorsing peers that are members of both, which breaks when jurisdictions must not see each other's balances.Recommended pattern: Hold → Atomic Commit Flag → Release (an on-ledger escrow with a single atomic commit point):Phase 1  placeHold(INR)   writes INR PDC    endorsed by JUR-A        reversible by payer only after expiry
Phase 1  placeHold(SGD)   writes SGD PDC    endorsed by JUR-B        reversible by payer only after expiry
Phase 2  settle(tradeId)  writes PUBLIC     endorsed by BOTH regs    ← the single atomic point; irreversible
Phase 3  release(INR/SGD) writes PDCs       anyone in collection     deterministic bookkeeping; outcome already fixed
Why this is Herstatt-proof:Before settle, neither party has given anything up — holds can only return to the payer.settle is one ledger tx; it either commits or doesn't. It checks both holds exist, are unexpired, and match the trade's hashes.After settle, ownership has legally transferred. release is pure bookkeeping that anyone in the collection (including the regulator or a scheduler) can trigger; a silent counterparty can't block it.This is the same shape as CLS Bank's PvP, expressed on a ledger. I rejected HTLCs (hash-time-locked contracts) because they have a known asymmetry: the party that learns the secret first has an option window. The on-ledger commit flag has no such window.2.2 Component decisionsQuestion Decision Reasoning Monolith vs microservices?One "member-node" modular monolith per org, deployed by each org independently.Each org must run its own stack (sovereignty). Inside an org, 50 users don't justify service decomposition. The "distribution" is between orgs, not inside one.Where are microservices actually useful?RTGS simulator (separate, because it represents an external system) and Fabric network nodes (inherently separate processes).Everything else: one process + one worker process.SynchronousSubmitting a tx and waiting for commit event (~2 s) — show the user the result. Reads from Postgres index.Fabric Gateway SDK supports submit-and-wait.AsynchronousBlock indexing, cut-off expiry, RTGS webhook processing, maker-checker notifications, MVCC retry.Need a worker process.Queue/event streaming?No Kafka/RabbitMQ in MVP. Fabric block events are the event stream. Use a Postgres outbox/jobs table with SELECT … FOR UPDATE SKIP LOCKED for internal jobs.Adding a broker for 20 TPS is pure overhead. Revisit at Stage 3.Cache?No Redis in MVP. Postgres index is the read cache.Ledger reads via peer are slow; index solves that. Redis adds a failure mode for zero benefit at this scale.Transactions requiredAll value movements → ledger (single tx). Off-chain: idempotency key insert + job enqueue → one Postgres tx.Eventual consistency acceptedPostgres index lags ledger by 1–3 s. UI shows "pending" until block committed. RTGS ↔ ledger reconciliation is eventually consistent, with explicit reconciliation_breaks table.Race conditionsTwo holds on same account concurrently (MVCC conflict → retry); double webhook from RTGS (idempotency key); two operators approving same request (DB unique constraint + ledger idempotent).Covered in §9.Dependency failsLedger unavailable → no value moves, period. UI stays read-only off index. RTGS down → issuance queues, trading continues. Postgres down → API down for that org only; ledger unaffected; rebuild index on recovery.Fail closed on value, fail open on reads.STEP 3 — Proposed Architecture3.1 Consortium network layer (shared, each org runs its own nodes)Component Why it exists Technology Alternatives Why this one Ordering serviceTotal ordering of txs; must not be controlled by one orgRaft, 5 orderers spread across RegA, RegB, Auditor (+2 banks in prod)Kafka ordering (deprecated), BFT (Fabric 3.x SmartBFT)Raft is LTS-stable, CFT tolerates 2 failures. BFT is the right V2 upgrade once Fabric 3 matures and you fear a malicious orderer.PeersEndorse + commit, hold ledger &amp; PDCs1 peer/org (MVP), 2 (prod), LevelDB state DBCouchDBCouchDB enables rich queries on-chain but is 2–3× slower and tempts you to query the ledger directly. All rich queries go to the off-chain Postgres index instead.Fabric CAPer-org PKI: enrol operators, issue identities with attributes (role, jurisdiction)Fabric CA per org, intermediate under an org root CACryptogen (dev only), external PKICryptogen is fine for local dev; use Fabric CA from the start so ABAC works.Channel: settlementSingle channel for all orgs; public state holds trade status, rules, refusals, hashes1 channelChannel per jurisdiction + cross-channelCross-channel atomicity doesn't exist in Fabric. One channel + PDCs is the only way to get a single atomic commit point.PDCscoll_INR (RegA + INR-eligible banks + Auditor), coll_SGD (RegB + SGD-eligible banks + Auditor), plus implicit org collections for trade detailsCollections config in chaincode definitionPer-pair explicit collectionsImplicit collections (_implicit_org_&lt;MSP&gt;) avoid an O(n²) collection explosion for bilateral trade details.Chaincode settlement-ccAll business rules: tokens, holds, settle, rules, refusalsGo (deterministic, fast, best tooling), fabric-contract-api-goTypeScript chaincodeGo is strongly preferred for chaincode (no float/Map-ordering surprises, 5–10× faster). If team is TS-only, TS is acceptable — use bigint/decimal strings for amounts, never number.3.2 Per-organisation stack ("member-node", deployed by each org)Component Why Technology Alternatives Why this Web portalOperator UIReact + TypeScript (Vite), served by the API containerNext.jsNo SSR/SEO needs; Next.js adds a server runtime for nothing. Static SPA behind the same origin as the API removes CORS/CSRF pain.API serviceREST for UI; signs &amp; submits Fabric txs; enforces RBAC &amp; maker-checkerNode.js 20 + NestJS + TypeScript, @hyperledger/fabric-gatewayGo (Gin/Chi), Spring BootFabric Gateway SDK is first-class in Node and Go. NestJS gives modules/DI/validation out of the box. Spring Boot + fabric-gateway-java works but heavier. Pick Go if the team prefers it — same architecture.WorkerBlock listener → index; cut-off scheduler; RTGS webhook jobs; retriesSame codebase, separate process (npm run worker)BullMQ + RedisPostgres job table with SKIP LOCKED is enough; one fewer dependency.PostgresOff-chain read model/index, operator users, approval workflows, idempotency, jobs, RTGS mirrorPostgreSQL 16MySQL, MongoNeed strong constraints, NUMERIC, row locks, JSONB. Postgres is the obvious answer.Identity providerOperator login (SSO)Keycloak (OIDC) per org — or org's existing Azure AD/OktaBuild your own authNever build auth for a bank. Use OIDC. Keycloak is free and self-hosted.Wallet/secretsStore Fabric private keys; map operator → Fabric identityMVP: encrypted filesystem wallet. Prod: HashiCorp Vault (Transit/PKI) or HSM (PKCS#11, Fabric supports it natively)Cloud KMSIssuer keys must be in HSM in prod — a stolen regulator key mints money.Object storageAudit evidence exports (PDF/CSV), RTGS statement filesMinIO (S3 API), local in MVPS3Only for exports; not core.SearchNone. Postgres indexes + ILIKE/trigram on reference fields.ElasticsearchThousands of rows/day don't need ES.ObservabilityPrometheus (Fabric exposes /metrics natively) + Grafana + Loki; OpenTelemetry traces in API/workerDatadogSelf-hosted free stack; banks often forbid SaaS log shipping anyway.CI/CDGitLab CI (you're already here)GitHub ActionsNative.3.3 Shared/externalComponent Technology RTGS simulator ×2Tiny NestJS/Express service per jurisdiction: accounts, POST /transfers, webhooks with HMAC signatures, admin "fail/delay" switches for chaos testing.Network bootstrapDocker Compose + shell scripts (MVP) → Kubernetes via Helm / Bevel / Fabric Operator (V2).STEP 4 — Architecture Diagrams4.1 High-levelWarning: Displaying this diagram might cause performance issues on this page.Displayflowchart TB
    subgraph ORG_A1["Bank A1 (JUR-A) — member-node"]
        UI_A1[React Portal] --&gt; API_A1[NestJS API]
        API_A1 --&gt; PG_A1[(Postgres index)]
        API_A1 --&gt; KC_A1[Keycloak OIDC]
        API_A1 --&gt; WAL_A1[Wallet / Vault]
        WRK_A1[Worker] --&gt; PG_A1
        API_A1 --&gt;|Gateway SDK| PEER_A1[(Peer A1 + LevelDB + PDCs)]
        PEER_A1 --&gt;|block events| WRK_A1
    end

    subgraph ORG_REGA["Regulator A (INR issuer)"]
        API_RA[API] --&gt; PEER_RA[(Peer RegA)]
        API_RA --&gt; PG_RA[(Postgres)]
        API_RA --&gt; HSM_RA[HSM / Vault]
        ORD_RA[Orderer]
    end

    subgraph ORG_B1["Bank B1 (JUR-B)"]
        API_B1[API] --&gt; PEER_B1[(Peer B1)]
    end
    subgraph ORG_REGB["Regulator B (SGD issuer)"]
        API_RB[API] --&gt; PEER_RB[(Peer RegB)]
        ORD_RB[Orderer]
    end
    subgraph ORG_AUD["Auditor"]
        API_AU[API] --&gt; PEER_AU[(Peer Auditor — member of ALL collections)]
        ORD_AU[Orderer]
    end

    subgraph FABRIC["Channel: settlement  |  Chaincode: settlement-cc"]
        ORD_RA &lt;--&gt; ORD_RB &lt;--&gt; ORD_AU
        PEER_A1 &lt;--&gt;|gossip| PEER_RA
        PEER_B1 &lt;--&gt;|gossip| PEER_RB
        PEER_RA &lt;--&gt; PEER_AU
        PEER_RB &lt;--&gt; PEER_AU
    end

    RTGS_A[RTGS Simulator A - INR] &lt;--&gt;|REST + signed webhooks| API_RA
    RTGS_B[RTGS Simulator B - SGD] &lt;--&gt;|REST + signed webhooks| API_RB

    OBS[Prometheus / Grafana / Loki] -.-&gt; PEER_A1 &amp; PEER_RA &amp; PEER_B1 &amp; API_A1
4.2 Request flow (write path)Warning: Displaying this diagram might cause performance issues on this page.DisplaysequenceDiagram
    participant Op as Operator
    participant UI as Portal
    participant API as member-node API
    participant KC as Keycloak
    participant W as Wallet
    participant GW as Fabric Gateway
    participant P as Endorsing Peers
    participant O as Orderer
    participant WK as Worker
    participant PG as Postgres

    Op-&gt;&gt;UI: Place hold on trade T-1
    UI-&gt;&gt;API: POST /trades/T-1/hold (Bearer JWT, Idempotency-Key)
    API-&gt;&gt;KC: validate JWT (JWKS cached)
    API-&gt;&gt;PG: insert idempotency_key (unique) — 409 if exists
    API-&gt;&gt;API: RBAC: role=trader, org owns payer account
    API-&gt;&gt;W: load Fabric identity for operator
    API-&gt;&gt;GW: submit placeHold(T-1, ...) with transient data
    GW-&gt;&gt;P: endorse (RegA peer + ≥1 bank peer per collection policy)
    P--&gt;&gt;GW: signed RW-sets
    GW-&gt;&gt;O: broadcast envelope
    O--&gt;&gt;P: block N
    P--&gt;&gt;GW: commit status (VALID / MVCC_READ_CONFLICT)
    GW--&gt;&gt;API: result {status: HELD | REFUSED(reason)}
    API--&gt;&gt;UI: 200 {status, txId, blockNumber}
    P--&gt;&gt;WK: block event N
    WK-&gt;&gt;PG: upsert trades, holds, accounts, ledger_tx
4.3 Authentication / identity flowWarning: Displaying this diagram might cause performance issues on this page.DisplaysequenceDiagram
    participant Op as Operator (browser)
    participant UI as Portal
    participant KC as Keycloak (org IdP)
    participant API as API
    participant CA as Fabric CA (org)
    participant W as Wallet

    Op-&gt;&gt;UI: Open portal
    UI-&gt;&gt;KC: OIDC Authorization Code + PKCE
    KC--&gt;&gt;UI: ID token + access token (roles: trader)
    UI-&gt;&gt;API: GET /me (Bearer)
    API-&gt;&gt;API: verify JWT sig, iss, aud, exp
    API-&gt;&gt;W: has Fabric identity for sub=op-123?
    alt first login
        API-&gt;&gt;CA: register+enroll op-123 with attrs {role=trader, org=BankA1}
        CA--&gt;&gt;API: X.509 cert + key
        API-&gt;&gt;W: store (encrypted / Vault)
    end
    API--&gt;&gt;UI: profile + permissions
Operators never touch Fabric keys. Each operator has their own Fabric identity so the ledger records who signed, which the auditor needs. (MVP shortcut: one app identity per org + operator ID in tx args — acceptable for a demo, flag it as debt.)4.4 Core business workflow — PvP tradeWarning: Displaying this diagram might cause performance issues on this page.DisplaysequenceDiagram
    participant A1 as Bank A1 (sells INR)
    participant CC as settlement-cc
    participant B1 as Bank B1 (sells SGD)
    participant RA as Regulator A
    participant RB as Regulator B

    A1-&gt;&gt;CC: proposeTrade(T-1, legA: 100M INR A1→B1, legB: 1.6M SGD B1→A1, cutoff=14:00 UTC)
    Note over CC: TRADE~T-1 public: PROPOSED, hashes; details → implicit colls A1, B1, Auditor
    B1-&gt;&gt;CC: acceptTrade(T-1)
    Note over CC: ACCEPTED

    A1-&gt;&gt;CC: placeHold(T-1, INR)
    Note over CC: rulesA check (hours, limits, eligibility) → INR PDC: A1.available -= 100M, A1.held += 100M, HOLD~INR~T-1 (expires @cutoff)&lt;br/&gt;public: legA.holdHash, A_HELD
    B1-&gt;&gt;CC: placeHold(T-1, SGD)
    Note over CC: rulesB check → SGD PDC ... BOTH_HELD

    A1-&gt;&gt;CC: settle(T-1)  [endorsed by RegA AND RegB peers]
    Note over CC: verify both HOLD hashes present &amp; unexpired, tx time &lt; cutoff&lt;br/&gt;TRADE~T-1 = SETTLED  ← ATOMIC, IRREVERSIBLE

    par Bookkeeping (anyone in collection may trigger; worker auto-triggers)
        A1-&gt;&gt;CC: releaseHold(T-1, INR) → INR PDC: A1.held -= 100M; B1.available += 100M
    and
        B1-&gt;&gt;CC: releaseHold(T-1, SGD) → SGD PDC: B1.held -= 1.6M; A1.available += 1.6M
    end
4.5 Failure workflow — counterparty goes silentWarning: Displaying this diagram might cause performance issues on this page.DisplaystateDiagram-v2
    [*] --&gt; PROPOSED
    PROPOSED --&gt; ACCEPTED: acceptTrade (counterparty)
    PROPOSED --&gt; CANCELLED: cancel (proposer) / expire
    ACCEPTED --&gt; A_HELD: placeHold INR
    ACCEPTED --&gt; B_HELD: placeHold SGD
    ACCEPTED --&gt; EXPIRED: cutoff passed
    A_HELD --&gt; BOTH_HELD: placeHold SGD
    B_HELD --&gt; BOTH_HELD: placeHold INR
    A_HELD --&gt; EXPIRED: cutoff passed → A releases to self. A loses NOTHING.
    B_HELD --&gt; EXPIRED: cutoff passed → B releases to self.
    BOTH_HELD --&gt; SETTLED: settle() before cutoff [RegA ∧ RegB endorse]
    BOTH_HELD --&gt; EXPIRED: cutoff passed, nobody called settle → both release to self
    SETTLED --&gt; [*]: release is bookkeeping; outcome fixed even if a party is dark
    EXPIRED --&gt; [*]
    CANCELLED --&gt; [*]
What each party can determine / recover / lose, by failure point:Failure moment What A1 can determine (on-ledger) A1 recovers A1 loses B1 never acceptsTrade PROPOSED, no holdsn/aNothingA1 held, B1 silent, cut-off passesHOLD~INR present, TRADE EXPIREDOwn 100M INR via releaseHold (or RegA/worker triggers)Liquidity for the hold window onlyBoth held, nobody settles before cut-offBoth hashes present, EXPIREDOwn fundsNothingsettle committed, B1's node diesTRADE SETTLED, block N, signatures of RegA+RegB1.6M SGD — A1 (SGD-collection member) can call releaseHold(SGD) itself; RegB can tooNothing. B1's darkness is irrelevant.RegB's peers all downCannot settle (needs RegB endorsement) → trade will EXPIREOwn fundsTrade opportunity; never principalThis table is literally the answer to the Herstatt problem and should be in your demo.STEP 5 — Data Design5.1 Ledger state model (source of truth)Key Location Fields Who can read ACCT~&lt;ccy&gt;~&lt;acctId&gt;PDC coll_&lt;ccy&gt;acctId, ownerMsp, available (int, minor units), held, status (ACTIVE/FROZEN), dailyOutflow, dailyWindowStartcollection membersHOLD~&lt;ccy&gt;~&lt;tradeId&gt;PDC coll_&lt;ccy&gt;tradeId, fromAcct, toAcct, amount, expiresAt, status (HELD/RELEASED/RETURNED), createdBycollection membersTRADE~&lt;tradeId&gt;publictradeId, status, legA{ccy, payerMsp, payeeMsp, holdHash}, legB{…}, cutoffAt, proposerMsp, versionallTRADEDETAIL~&lt;tradeId&gt;implicit colls of payer, payee, auditoramounts, FX rate, reference, operator IDsthe two counterparties + auditorRULES~&lt;jurisdiction&gt;public, state-based endorsement = regulator onlyopHoursStart/End + tz, maxTxAmount, maxDailyPerAcct, eligibleMsps[], frozenAccts[], versionallREFUSAL~&lt;txId&gt;publictradeId?, acctId hash, reasonCode, ruleVersion, ts, invokerMspall (details in implicit colls)ISSUANCE~&lt;ccy&gt;~&lt;id&gt;PDC coll_&lt;ccy&gt;type MINT/BURN, acctId, amount, rtgsRef, statuscollection membersDesign notes:Amounts are integers in minor units, never floats. In TS chaincode use bigint.Daily limit counter is in the account record with a window start — avoids a hot aggregate key.blockToLive = 0 on all collections → private data never purged (audit retention).Refusals must be committed txs. If chaincode returns an error, nothing is written. So rule violations return success with {status:"REFUSED", reason} and write REFUSAL~&lt;txId&gt;. This is the only way to "record the refusal with the reason" on-ledger.Time: chaincode uses GetTxTimestamp() (set by submitting client, part of the signed proposal). Endorsers refuse if |txTs − peerClock| &gt; 30 s. This keeps operating-hours checks deterministic across endorsers.5.2 Off-chain Postgres (per org) — read model + workflowWarning: Displaying this diagram might cause performance issues on this page.DisplayerDiagram
    organisations ||--o{ operators : has
    operators ||--o| fabric_identities : has
    organisations ||--o{ accounts : owns
    accounts ||--o{ holds : has
    trades ||--o{ trade_legs : has
    trades ||--o{ holds : has
    trades ||--o{ ledger_txs : produces
    ledger_txs ||--o{ refusals : may_record
    approval_requests ||--o{ approvals : receives
    operators ||--o{ approvals : gives
    rtgs_transfers ||--o| issuance_requests : backs
-- ===== Reference / identity =====
CREATE TABLE organisations (
  msp_id        TEXT PRIMARY KEY,                 -- e.g. 'BankA1MSP'
  name          TEXT NOT NULL,
  jurisdiction  TEXT NOT NULL,                    -- 'JUR-A' | 'JUR-B' | 'CONSORTIUM'
  org_type      TEXT NOT NULL CHECK (org_type IN ('BANK','REGULATOR','AUDITOR')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE operators (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  oidc_subject  TEXT NOT NULL UNIQUE,             -- Keycloak 'sub'
  email         TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  msp_id        TEXT NOT NULL REFERENCES organisations(msp_id),
  roles         TEXT[] NOT NULL DEFAULT '{}',     -- mirrored from IdP for audit
  status        TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','DISABLED')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE fabric_identities (
  operator_id   UUID PRIMARY KEY REFERENCES operators(id),
  enrollment_id TEXT NOT NULL UNIQUE,
  cert_pem      TEXT NOT NULL,
  cert_serial   TEXT NOT NULL UNIQUE,
  key_ref       TEXT NOT NULL,                    -- Vault path / HSM label; NEVER the key itself
  not_after     TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ
);

-- ===== Ledger mirror (rebuildable; never edited by hand) =====
CREATE TABLE ledger_txs (
  tx_id         TEXT PRIMARY KEY,
  block_number  BIGINT NOT NULL,
  tx_index      INT NOT NULL,
  chaincode_fn  TEXT NOT NULL,
  invoker_msp   TEXT NOT NULL,
  invoker_cert_serial TEXT,
  validation_code TEXT NOT NULL,                  -- 'VALID','MVCC_READ_CONFLICT',...
  tx_timestamp  TIMESTAMPTZ NOT NULL,
  committed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  payload       JSONB,                            -- public RW-set summary
  UNIQUE (block_number, tx_index)
);
CREATE INDEX ix_ledger_txs_block ON ledger_txs(block_number DESC);
CREATE INDEX ix_ledger_txs_fn_ts ON ledger_txs(chaincode_fn, tx_timestamp DESC);

CREATE TABLE accounts (
  account_id    TEXT PRIMARY KEY,
  currency      CHAR(3) NOT NULL,
  owner_msp     TEXT NOT NULL REFERENCES organisations(msp_id),
  available     NUMERIC(24,0) NOT NULL DEFAULT 0 CHECK (available &gt;= 0),
  held          NUMERIC(24,0) NOT NULL DEFAULT 0 CHECK (held &gt;= 0),
  status        TEXT NOT NULL DEFAULT 'ACTIVE',
  as_of_block   BIGINT NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_accounts_owner ON accounts(owner_msp, currency);

CREATE TABLE trades (
  trade_id      TEXT PRIMARY KEY,
  status        TEXT NOT NULL,
  proposer_msp  TEXT NOT NULL,
  counterparty_msp TEXT NOT NULL,
  cutoff_at     TIMESTAMPTZ NOT NULL,
  fx_rate       NUMERIC(20,10),                   -- NULL if this org can't see details
  reference     TEXT,
  settled_tx_id TEXT REFERENCES ledger_txs(tx_id),
  as_of_block   BIGINT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_trades_status_cutoff ON trades(status, cutoff_at);   -- expiry scanner
CREATE INDEX ix_trades_cp ON trades(counterparty_msp, created_at DESC);
CREATE INDEX ix_trades_ref_trgm ON trades USING gin (reference gin_trgm_ops);

CREATE TABLE trade_legs (
  trade_id      TEXT NOT NULL REFERENCES trades(trade_id),
  leg           CHAR(1) NOT NULL CHECK (leg IN ('A','B')),
  currency      CHAR(3) NOT NULL,
  payer_account TEXT, payee_account TEXT,
  payer_msp     TEXT NOT NULL, payee_msp TEXT NOT NULL,
  amount        NUMERIC(24,0),                    -- NULL if not visible to this org
  hold_hash     TEXT,
  hold_status   TEXT,
  PRIMARY KEY (trade_id, leg)
);

CREATE TABLE holds (
  currency      CHAR(3) NOT NULL,
  trade_id      TEXT NOT NULL REFERENCES trades(trade_id),
  from_account  TEXT NOT NULL REFERENCES accounts(account_id),
  to_account    TEXT NOT NULL,
  amount        NUMERIC(24,0) NOT NULL CHECK (amount &gt; 0),
  status        TEXT NOT NULL,                    -- HELD / RELEASED / RETURNED
  expires_at    TIMESTAMPTZ NOT NULL,
  created_tx_id TEXT REFERENCES ledger_txs(tx_id),
  closed_tx_id  TEXT REFERENCES ledger_txs(tx_id),
  PRIMARY KEY (currency, trade_id)
);
CREATE INDEX ix_holds_open ON holds(status, expires_at) WHERE status = 'HELD';

CREATE TABLE refusals (
  tx_id         TEXT PRIMARY KEY REFERENCES ledger_txs(tx_id),
  trade_id      TEXT,
  jurisdiction  TEXT NOT NULL,
  rule_version  INT NOT NULL,
  reason_code   TEXT NOT NULL,                    -- OUTSIDE_OPERATING_HOURS, EXCEEDS_TX_LIMIT, ...
  reason_detail JSONB,
  invoker_msp   TEXT NOT NULL,
  tx_timestamp  TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_refusals_trade ON refusals(trade_id);

CREATE TABLE jurisdiction_rules (
  jurisdiction  TEXT NOT NULL,
  version       INT NOT NULL,
  rules         JSONB NOT NULL,
  effective_tx_id TEXT REFERENCES ledger_txs(tx_id),
  PRIMARY KEY (jurisdiction, version)
);

-- ===== Off-chain workflow (this org's own data) =====
CREATE TABLE approval_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind          TEXT NOT NULL,                    -- TRADE_PROPOSE / MINT / BURN / RULE_CHANGE
  payload       JSONB NOT NULL,
  requested_by  UUID NOT NULL REFERENCES operators(id),
  required_approvals INT NOT NULL DEFAULT 1,
  status        TEXT NOT NULL DEFAULT 'PENDING',  -- PENDING/APPROVED/REJECTED/SUBMITTED/FAILED
  submitted_tx_id TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE approvals (
  request_id    UUID NOT NULL REFERENCES approval_requests(id),
  approver_id   UUID NOT NULL REFERENCES operators(id),
  decision      TEXT NOT NULL CHECK (decision IN ('APPROVE','REJECT')),
  comment       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, approver_id)           -- one vote per approver
);

CREATE TABLE rtgs_transfers (                      -- regulator orgs only
  rtgs_ref      TEXT PRIMARY KEY,
  direction     TEXT NOT NULL CHECK (direction IN ('IN','OUT')),
  counterparty_account TEXT NOT NULL,
  amount        NUMERIC(24,0) NOT NULL,
  currency      CHAR(3) NOT NULL,
  status        TEXT NOT NULL,                    -- RECEIVED / MATCHED / MINTED / BURNED / BREAK
  issuance_id   TEXT,
  raw_webhook   JSONB NOT NULL,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE idempotency_keys (
  key           TEXT NOT NULL,
  operator_id   UUID NOT NULL,
  request_hash  TEXT NOT NULL,
  response_code INT, response_body JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, operator_id)
);

CREATE TABLE jobs (
  id            BIGSERIAL PRIMARY KEY,
  kind          TEXT NOT NULL,                    -- EXPIRE_TRADE / RELEASE_HOLD / RETRY_SUBMIT / NOTIFY
  payload       JSONB NOT NULL,
  run_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempts      INT NOT NULL DEFAULT 0,
  last_error    TEXT,
  locked_until  TIMESTAMPTZ,
  done_at       TIMESTAMPTZ
);
CREATE INDEX ix_jobs_due ON jobs(run_at) WHERE done_at IS NULL;

CREATE TABLE index_checkpoint (
  channel       TEXT PRIMARY KEY,
  last_block    BIGINT NOT NULL
);

CREATE TABLE audit_log (                           -- off-chain actions (logins, approvals, exports)
  id            BIGSERIAL PRIMARY KEY,
  operator_id   UUID REFERENCES operators(id),
  action        TEXT NOT NULL,
  target        TEXT,
  ip            INET,
  detail        JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
Key decisions:No soft-delete anywhere. Financial records are immutable; use status columns.Index tables are rebuildable: DROP + replay from block 0 is a supported operation (npm run reindex).NUMERIC(24,0) matches on-chain integer minor units exactly — no rounding drift.Partial indexes on HELD holds and undone jobs keep the scheduler query O(small).Columns that this org can't see are NULL by design — the schema is identical across orgs, the data isn't.STEP 6 — API Design (per member-node)All endpoints under /api/v1, JSON, Bearer JWT (OIDC) unless noted. Write endpoints require Idempotency-Key header.Method Endpoint Auth (role) Purpose Request Response GET/meanyProfile, roles, org, Fabric cert status—{operator, msp, roles}GET/health/livenoneProcess up—200GET/health/readynonePostgres + peer + orderer reachable, index lag &lt; 10 blocks—200 / 503 + detailGET/accountstrader, ops, approverOwn org's accounts?currency=[{account_id, currency, available, held, as_of_block}]GET/accounts/{id}/ledgersame + regulator (own ccy) + auditorMovementspaginationtxsPOST/tradestraderPropose trade (→ approval if &gt; threshold){trade_id?, legA{…}, legB{…}, cutoff_at, fx_rate, reference}201 {trade_id, status} / 202 {approval_request_id}GET/tradestrader/ops/approver/regulator/auditorList (scoped by visibility)?status=&amp;counterparty=&amp;from=&amp;to=&amp;cursor=&amp;limit=&amp;sort=pageGET/trades/{id}scopedDetail incl. legs, holds, refusals, ledger txs—tradePOST/trades/{id}/accepttrader (counterparty)Accept—{status}POST/trades/{id}/holdtrader (payer of a leg)Place hold{leg}{status: HELD｜REFUSED, reason_code?, tx_id}POST/trades/{id}/settletrader (either side)Atomic settle—{status: SETTLED｜REFUSED, tx_id, block}POST/trades/{id}/releasetrader/regulator/systemRelease leg bookkeeping{leg}{status}POST/trades/{id}/canceltrader (proposer, pre-accept)Cancel—POST/trades/{id}/expireany member / systemMark expired after cut-off—GET/refusalsscopedList refusals?trade_id=&amp;reason=&amp;from=&amp;to=pagePOST/issuance/mint-requeststrader (bank)Request issuance (bank funds RTGS first){account_id, amount, rtgs_ref}202POST/issuance/burn-requeststraderRequest redemption{account_id, amount, rtgs_payout_account}202GET/POST/approvals, /approvals/{id}/decideapproverMaker-checker{decision, comment}GET/rules/{jurisdiction}anyCurrent rules + version—rulesPUT/rules/{jurisdiction}regulator (own)Propose rule change (→ approval → chaincode updateRules)rules202POST/regulator/accounts/{id}/freezeregulator (own ccy)Freeze/unfreeze{frozen: bool, reason}POST/regulator/mint / /burnregulator approverExecute after RTGS match{issuance_id}tx resultGET/audit/trades/{id}/historyauditor, regulator (own ccy)Full reconstruction: every tx, PDC payloads, signatures, blocks—timelinePOST/audit/exportsauditorAsync export to object storage{filter}202 {job_id}GET/admin/operators etc.opsManage operatorsPOST/admin/reindexopsRebuild index from block N{from_block}202POST/webhooks/rtgsHMAC signature (not JWT)RTGS credit/debit notificationsRTGS payload200 (ack only; processing async)GET/metricsnetwork-restrictedPrometheusConventionsStatus codes: 200/201/202; 400 validation; 401; 403; 404; 409 idempotency/concurrency conflict; 422 business refusal is not used — refusals are 200 with status: REFUSED because the ledger committed a record; 429; 503 ledger unreachable.Error body: { "error": { "code": "TRADE_NOT_ACCEPTABLE", "message": "...", "trace_id": "...", "details": {...} } }Pagination: cursor-based (?cursor=&amp;limit=50, max 200). Filtering via query params; sorting whitelisted fields only.Validation: class-validator DTOs; amounts as decimal strings matching ^\d+$; ISO-8601 UTC timestamps.Rate limiting: 60 writes/min/operator, 600 reads/min/operator (in-process token bucket; nginx limit as backstop). Scale is small enough that per-instance limiting is fine.Idempotency: Idempotency-Key + operator → stored response for 24 h; same key + different body → 409.STEP 7 — Authentication &amp; SecurityArea Design AuthenticationOIDC Authorization Code + PKCE via org's Keycloak. API validates JWT (RS256, JWKS cached, iss/aud pinned). 15-min access tokens, refresh handled by Keycloak with rotation + reuse detection. No passwords stored by your code. MFA enforced in Keycloak for approver/regulator roles.Fabric identityPer-operator X.509 from org Fabric CA with attributes role, org. Chaincode uses cid.AssertAttributeValue — ABAC at the ledger, so a compromised API can't exceed the operator's ledger rights. Keys in Vault (prod) / encrypted file wallet (MVP). Issuer/regulator keys in HSM via PKCS#11.Authorization layers(1) API RBAC by JWT role; (2) org scoping — API can only sign with its own org's identities; (3) chaincode is the final authority: checks GetMSPID(), attrs, account ownership, rules; (4) endorsement policies — collection writes need regulator peer; settle needs both regulators; RULES~* has state-based endorsement to its regulator only; (5) chaincode/channel changes need MAJORITY of org admins.Maker–checkerRequired for mint/burn always, trades above approval_threshold, rule changes. Enforced in API (DB unique vote constraint) and recorded in ledger tx as approvedBy[] in transient data.TransportmTLS everywhere in Fabric (peer↔orderer↔gateway). HTTPS with HSTS for portal. Internal /metrics on a separate port, network-restricted.CORS/CSRFPortal served from same origin as API → no CORS. Bearer tokens in memory (not cookies) → CSRF not applicable. If you later use cookies: SameSite=Strict + double-submit token.XSSReact auto-escaping; strict CSP (default-src 'self'); never dangerouslySetInnerHTML. Trade reference fields rendered as text only.SQL injectionParameterised queries via ORM/query builder (Prisma or Kysely). Sort/filter fields whitelisted.SSRFThe API makes outbound calls only to configured peer/orderer/RTGS/Vault endpoints — no user-supplied URLs anywhere.SecretsVault (prod) / Docker secrets or .env not committed (dev). CI uses GitLab protected + masked variables. Rotate Fabric TLS certs annually; CA root offline.EncryptionAt rest: disk encryption for peer ledger volumes and Postgres; PDC data is already restricted to member peers. In transit: TLS 1.2+.WebhooksRTGS → API: HMAC-SHA256 over body with per-RTGS secret, timestamp within 5 min, rtgs_ref idempotency.File uploadsOnly audit exports (generated, not uploaded). If statements are later uploaded: size cap, MIME sniff, store in object storage, never execute.AuditLedger is the audit for value. audit_log for off-chain: logins, approvals, exports, rule-change proposals, admin actions. Loki retains logs 1 yr; ledger forever.Abuse preventionPer-operator rate limits; chaincode daily/tx limits; account freeze by regulator; alert on refusal spikes per org (probing behaviour).Project-specific attack vectorsStolen regulator key → unlimited mint. Mitigate: HSM, maker-checker in chaincode (mint requires two distinct regulator identities' signatures passed in transient data and verified), mint amount must match a recorded RTGS reference, daily mint cap.Rogue org tries to upgrade chaincode to remove checks. Mitigate: lifecycle policy MAJORITY; chaincode package hash pinned in each org's deployment; auditor alerts on chaincode definition change.Replay of a signed proposal. Fabric tx IDs include a client nonce; replays are rejected by validation.Clock manipulation to pass operating-hours check. Endorsers reject tx timestamps &gt; 30 s from their own clock; NTP on all peers; regulator peer is always an endorser for its currency.MVCC-race double-spend attempt (two holds on one account simultaneously). Fabric validation invalidates the second tx; re-execution sees reduced balance. Also available &gt;= amount check is re-evaluated.Hash-only visibility leaks amounts (small-amount brute force against PDC hashes). Mitigate: include a random salt in private payloads (standard Fabric practice).Auditor org compromise = total read. Mitigate: auditor peer in hardened enclave, no write chaincode rights (endorsement policies exclude it), read-only identities.Operator social-engineered into approving. Mitigate: approval screens show full trade detail and counterparty; approvals above threshold need two approvers; cooling-off not needed at wholesale.Index tampering (someone edits Postgres to show wrong balance). Mitigate: UI shows as_of_block and offers "verify against ledger" which queries the peer directly; periodic reconciler compares index vs ledger and raises alert.Denial of service via refusal spam (writing many REFUSAL records). Mitigate: API rate limits; chaincode refuses to write more than N refusals per invoker per hour (counter in state).STEP 8 — Important Data Flows8.1 Issuance (the cash leg, made explicit)Warning: Displaying this diagram might cause performance issues on this page.DisplaysequenceDiagram
    participant A1 as Bank A1
    participant RTGS as RTGS-A (simulated)
    participant RA as Regulator A API
    participant APR as RegA Approver
    participant CC as settlement-cc

    A1-&gt;&gt;RTGS: Transfer ₹100M from A1 settlement acct → "TOKEN RESERVE" acct, ref=RTGS-7781
    RTGS--&gt;&gt;RA: webhook credit {ref: RTGS-7781, from: A1, amount}
    RA-&gt;&gt;RA: verify HMAC, insert rtgs_transfers (PK = ref → idempotent), status RECEIVED
    A1-&gt;&gt;RA: POST /issuance/mint-requests {account, amount, rtgs_ref: RTGS-7781}
    RA-&gt;&gt;RA: match request ↔ transfer (amount, payer) → MATCHED, create approval_request
    APR-&gt;&gt;RA: approve (2nd regulator operator)
    RA-&gt;&gt;CC: mint(ccy=INR, acct=A1-INR-001, amount, rtgsRef) [transient: approvers]
    CC-&gt;&gt;CC: assert invoker MSP = RegAMSP; ISSUANCE~INR~RTGS-7781 not exists (double-mint guard); eligibility; write ACCT + ISSUANCE
    CC--&gt;&gt;RA: VALID
    RA-&gt;&gt;RA: rtgs_transfers.status = MINTED
Cash-leg assumptions (explicit):Every INR token unit is backed 1:1 by reserves in the TOKEN RESERVE account at RTGS-A, owned by Regulator A.Invariant checked nightly by the reconciler: Σ ACCT.available + Σ ACCT.held (INR) == RTGS-A reserve balance. Any break → alert, issuance halted.Redemption (burn) is the reverse: chaincode burn first, then RTGS payout; if payout fails, the burn is not reversed — the bank holds an off-ledger claim recorded in rtgs_transfers.status = BREAK with manual resolution. (Documented operational procedure, not hidden magic.)The simulator exposes POST /chaos/{delay|fail|duplicate} so you can demo failures.Tokens leave the system only via burn by the issuing regulator. Transfers to non-whitelisted accounts are refused.8.2 PvP trade — see §4.4. Supplement: worker automationOn BOTH_HELD block event, worker of either counterparty enqueues SETTLE job (configurable: auto-settle or manual).On SETTLED event, each collection member's worker enqueues RELEASE_HOLD for legs it can see. Multiple orgs may race to release → first wins, others get ALREADY_RELEASED (idempotent, not an error).Scheduler scans trades WHERE status NOT IN (SETTLED, EXPIRED, CANCELLED) AND cutoff_at &lt; now() - 60s → enqueue EXPIRE_TRADE. Chaincode re-verifies the cutoff against tx timestamp — the worker only proposes, the ledger decides.8.3 Rule refusalOperator → POST /trades/T-9/hold → chaincode: load RULES~JUR-B → convert tx timestamp to Asia/Singapore → 23:04 outside 08:00–18:00 → write REFUSAL~&lt;txid&gt; {reason: OUTSIDE_OPERATING_HOURS, ruleVersion: 7} → return {status: REFUSED} → tx commits (so the refusal is permanent) → indexer writes refusals → UI shows the reason with rule version link.STEP 9 — Failure HandlingFailure What happens Detection Recovery Corruption prevention Postgres down (one org)That org's API returns 503 for reads/writes; ledger unaffected; other orgs unaffectedReadiness probe; alertRestart/failover; worker resumes indexing from index_checkpoint; worst case reindex from block 0Index is derived data; never a source of truthRedis downN/A — not usedQueue downN/A — jobs table in Postgres; same failure domain as abovePeer down (org's only peer)Org can't endorse/submit; if it's a regulator, its currency's holds and all settles stall → trades expire safelyPeer /metrics scrape fails; gateway errorsRestart; peer catches up via gossip/orderer. Prod: 2 peers/orgExpiry semantics guarantee no half-settled tradeOrderer minority down (≤2 of 5)Nothing visibleRaft leader metricsAutoRaftOrderer majority downNo new blocks; all writes hang → timeoutsBlock height not advancing alertRestore quorum; pending trades expire if cutoff passed (by tx timestamp when ordering resumes — the worker will try expire, and chaincode will evaluate honestly)No tx commits without quorumMVCC_READ_CONFLICT (two txs touch same account key in one block)Second tx marked invalid at commit; no state changeGateway returns status; ledger_txs.validation_codeAPI retries up to 3× with jitter; re-execution sees fresh balance → may become REFUSED(INSUFFICIENT)This is the double-spend guardEndorsement mismatch (peers disagree, e.g. clock skew)Gateway fails to assemble valid endorsementError surfaced to operatorRetry; alert if persistent (clock drift)Tx never submittedRTGS webhook timeout/dupWebhook retried by RTGSrtgs_transfers PK conflict → 200 ack, no-opIdempotent by rtgs_refDouble-mint impossible: ISSUANCE~&lt;ccy&gt;~&lt;rtgsRef&gt; key uniqueness on-chainRTGS returns wrong amountMatch step fails → BREAK status, no mintReconcilerManual resolution queue in regulator UIMint only on exact matchDuplicate API requestIdempotency-Key returns cached responseTrade IDs are client-generated ULIDs; chaincode rejects duplicatesWorker crash mid-joblocked_until expires → another worker picks it upJob attempts counterJobs are idempotent (ledger rejects re-settle/re-release)API crash after submit, before responseOperator sees timeout; tx may have committedIndexer picks up the block anyway; idempotency replay returns actual stateUI polls /trades/{id}Ledger truth winsPartial trade (settled, release not yet run)Expected state; ownership already transferredtrades.status=SETTLED with hold_status=HELD &gt; 60 s → alertAny collection member/worker runs releaseRelease is deterministic from settled stateChaincode bug deployedPotentially wrong logicTestnet + invariant tests; auditor's invariant checker (Σ balances == Σ mints − Σ burns)Chaincode upgrade needs MAJORITY approval → rollout to new version; state migration function if neededImmutable history means bugs are visible and attributableDeployment failure (member-node)Health check fails → rollback to previous imageReadiness probedocker compose up previous tag / Helm rollbackMigrations are forward-only + backward-compatible for one versionNetwork partition between jurisdictionsGossip/ordering for one side may stall; writes needing both regulators failPeer connectivity metricsTrades expire; resume after healConcurrent approvalsTwo approvers click simultaneouslyapprovals PK + required_approvals check in one DB txSecond approval is a no-opSTEP 10 — ScalabilityFabric ordering is your ceiling (~1000 TPS Raft, realistic 300–500 with PDCs). At wholesale volumes you will not hit it for years.Stage Users / load What changes 1 — 1,000 users (≈7 orgs, 10k trades/day, 20 TPS)Current design as-is. 1 API + 1 worker + 1 Postgres per org; 1 peer/org (2 in prod); 5 orderers. No CDN, Redis, LB, replicas, Kafka, ES, microservices.—2 — 100,000 users (≈30 orgs, 500k trades/day, ~100 TPS)Load balancer + 2–3 API replicas per large org (stateless; JWT). Postgres read replica for the audit/regulator orgs (heavy queries). Multiple worker replicas (SKIP LOCKED handles it). Fabric: 2–3 peers/org, orderer batch tuning (BatchSize, BatchTimeout 500 ms). Collection-per-currency membership grows → consider splitting hot accounts (multiple accounts per bank). Postgres partition ledger_txs by month. Add Redis only for JWKS/ruleset caching if measured.Add: LB, read replica, partitioning, horizontal API/worker3 — 1M+ users / multi-regionYou've outgrown "wholesale". Options: shard by currency pair into multiple channels with a cross-channel coordinator (loses single-tx atomicity → need escrow across channels — same hold/settle pattern, more complex), or migrate token layer to Fabric Token SDK (UTXO, parallelism, no MVCC hot keys). Kafka for cross-org event distribution to downstream systems; Elasticsearch for auditor forensic search; split auditor service into its own deployable. BFT ordering (Fabric 3).Microservices become justified only here, and only at the auditor/regulator tiersRule of thumb: introduce each component when a measured metric (p95 latency, MVCC conflict rate &gt; 2%, index lag &gt; 5 blocks, Postgres CPU &gt; 60%) says so.STEP 11 — PerformanceBottleneck WhyMitigation Hot account keys → MVCC conflictsA busy bank placing many holds from one account in the same blockMultiple operating accounts per bank; API-side per-account submit serialisation (in-process mutex / SELECT … FOR UPDATE on the account row before submitting); retry with jitter. Target conflict rate &lt; 1%.Settle needs two regulators' endorsementsCross-jurisdiction network latency (e.g., 60–100 ms)Acceptable; it's one round-trip. Keep regulator peers geographically close to their orderers.Block timeDefault BatchTimeout 2sSet 500 ms–1 s; MaxMessageCount 50–100.PDC disseminationPrivate data must reach required peers before commitrequiredPeerCount=1, maxPeerCount=3; regulator peers always online.Ledger queries from UIPeer queries are slow and non-paginatedNever query the peer for lists; always Postgres. Peer queries only for "verify this record" buttons.N+1 in trade listlegs/holds/refusals per tradeSingle query with LEFT JOIN LATERAL or batch fetch by trade_id IN (...); include in ORM.Audit reconstructionMany txs per trade, PDC fetchesPre-materialised ledger_txs + refusals in index; PDC payload fetched once and cached in index at commit time (auditor peer has access).Large exports100k-row CSVsAsync job → stream to object storage → signed URL.JWT validationJWKS fetch per requestIn-memory JWKS cache with 1 h TTL.Chaincode rule lookupEvery tx reads RULES~*Small key; LevelDB read ~µs. Fine.STEP 12 — ObservabilityLogging (structured JSON, pino, correlation trace_id on every line; Loki):Every tx submission: fn, trade_id, operator, msp, tx_id, validation code, duration.Every refusal with reason code. Every approval decision. Every webhook receipt (HMAC pass/fail). Index lag. Never log private payload amounts in non-debug levels unless the org policy allows (configurable redaction).Metrics (Prometheus):Fabric native: ledger_blockchain_height, endorser_proposal_duration, consensus_etcdraft_is_leader, gossip_privdata_*.API: http_request_duration_seconds{route,code}, fabric_submit_duration_seconds{fn}, fabric_tx_validation_total{code} (MVCC rate!), refusals_total{reason,jurisdiction}, index_lag_blocks, jobs_pending{kind}, jobs_failed_total, approvals_pending_age_seconds, rtgs_breaks_total, pg_pool_in_use, process CPU/mem.Business: trades_by_status, settled_value_total{ccy}, holds_open_value{ccy}, expired_trades_total, reserve_vs_token_delta{ccy} (should be 0).Tracing (OpenTelemetry → Tempo/Jaeger): API request → gateway submit → block commit event → index write. The span from submit to commit is the one users feel; trace IDs stored in ledger_txs.payload for cross-org correlation.AlertsBlock height not advancing &gt; 60 s (ordering outage) — page.Any peer down; Raft leader changes &gt; 3/10 min.reserve_vs_token_delta != 0 — page regulator.Trade SETTLED but hold still HELD &gt; 2 min.MVCC conflict rate &gt; 5% over 5 min.Index lag &gt; 10 blocks.Refusal spike: &gt; 20 refusals/5 min from one org.Approval pending &gt; 30 min before cut-off.RTGS webhook HMAC failures &gt; 0.API 5xx &gt; 1%; p95 &gt; 3 s; Postgres connections &gt; 80% of pool.STEP 13 — Deployment ArchitectureEnvironment Topology Purpose Dev (local)Docker Compose: 5 orgs (RegA, RegB, BankA1, BankB1, Auditor), 1 peer each, 3 orderers, 5 Fabric CAs, 2 member-nodes fully + 3 thin (API only), 1 Postgres with 5 schemas, 1 Keycloak with 5 realms, 2 RTGS sims, Grafana. Cryptogen OK here. make up in &lt; 5 min.Day-to-day dev, demoStaging3–5 VMs; identical topology to prod but 1 peer/org; Fabric CA; real TLS (Let's Encrypt); seed data; chaos switches on.Integration tests, demo to stakeholdersProd (small)Each org on its own VM(s)/account: 2 peers, member-node (API + worker) in Docker Compose or single-node k3s, managed Postgres or Postgres with WAL archiving, Keycloak, Vault. 5 orderers across 3+ orgs.Real consortiumPractices:Docker: multi-stage builds; distroless runtime; images pinned by digest; chaincode packaged as external builder/ccaas (chaincode-as-a-service) so it runs as a normal container — far easier to debug and deploy.CI/CD (GitLab CI): lint → unit tests (chaincode + API) → build images → spin ephemeral Fabric network (Compose in CI) → integration tests → push to registry → deploy staging (auto) → prod (manual, per-org approval). Chaincode release: CI produces the package + hash; each org approves independently (peer lifecycle chaincode approveformyorg) — that's the consortium governance, not a CI step you can automate across or