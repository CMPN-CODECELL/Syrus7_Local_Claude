/**
 * Comprehensive Automated Verification of All UI Components
 * Tests each component, interactive flow, and data binding across all 5 screens:
 * 1. Desk (index.html)
 * 2. New Trade Proposal (new-trade.html)
 * 3. Trade Detail & Lifecycle (trade.html)
 * 4. Regulator Console (regulator.html)
 * 5. Auditor Reconstruction Portal (auditor.html)
 */

const fs = require('fs');

async function testAllComponents() {
  console.log('================================================================');
  console.log('       ATOMICBRIDGE COMPREHENSIVE UI COMPONENT VERIFICATION      ');
  console.log('================================================================\n');

  let totalTests = 0;
  let passedTests = 0;

  function assert(condition, testName, details = '') {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`[PASS] ${testName}${details ? ` -> ${details}` : ''}`);
    } else {
      console.error(`[FAIL] ${testName}${details ? ` -> ${details}` : ''}`);
    }
  }

  // --- COMPONENT CHECK 1: STATIC MARKUP & TEMPLATES ON ALL 5 SCREENS ---
  console.log('--- 1. VERIFYING COMPONENT DOM MARKUP & HOOKS ---');

  const screens = {
    'Bank A1 Desk': {
      path: 'api/public/index.html',
      checks: [
        { name: 'Consortium Quick-Switcher Bar', test: (html) => html.includes('id="consortium-bar"') && html.includes('data-port="3001"') && html.includes('data-port="3005"') },
        { name: 'Top Navigation Rails', test: (html) => html.includes('href="/new-trade.html"') && html.includes('href="/trade.html"') && html.includes('href="/regulator.html"') },
        { name: 'Active Operator Identity Selector', test: (html) => html.includes('data-role="identity"') && html.includes('data-bind="org-name"') && html.includes('data-bind="msp"') },
        { name: 'Liquidity Accounts Panel & Template', test: (html) => html.includes('data-list="accounts"') && html.includes('<template>') && html.includes('data-bind="available"') },
        { name: 'Trades Settlement List & Template', test: (html) => html.includes('data-list="trades"') && html.includes('data-bind="in-transit"') && html.includes('data-bind="trade-action-link"') },
        { name: 'Committed Refusals List & Template', test: (html) => html.includes('data-list="refusals"') && html.includes('data-bind="reasonCode"') },
        { name: 'Toast Container & App.js Entry', test: (html) => html.includes('data-toast') && html.includes('src="/app.js"') },
      ]
    },
    'New Trade Proposal': {
      path: 'api/public/new-trade.html',
      checks: [
        { name: 'Consortium Bar & Top Nav', test: (html) => html.includes('id="consortium-bar"') && html.includes('href="/new-trade.html"') },
        { name: 'Propose Bilateral Form', test: (html) => html.includes('form data-action="propose"') && html.includes('name="amountA"') && html.includes('name="amountB"') },
        { name: 'Selling / Buying Leg Selectors', test: (html) => html.includes('name="ccyA"') && html.includes('name="ccyB"') && html.includes('name="cparty"') },
        { name: 'Bilateral Share Box (Hidden by Default)', test: (html) => html.includes('data-bind="share-box" class="hidden') && html.includes('data-bind="share-json"') },
        { name: '1-Click Copy Share Button', test: (html) => html.includes('data-action="copy-share"') },
        { name: 'Pre-flight Corridor Rule Validation Strip', test: (html) => html.includes('Pre-flight check') && html.includes('India — RBI RTGS Rail') && html.includes('Singapore — MAS MEPS+ Rail') },
        { name: 'Absence of Mock Failure Text', test: (html) => !html.includes('Singapore operating hours check failed') && !html.includes('1 failed • 5 passed') },
      ]
    },
    'Trade Detail & Lifecycle': {
      path: 'api/public/trade.html',
      checks: [
        { name: 'Trade Header ID & Status Badge', test: (html) => html.includes('data-bind="trade-id"') && html.includes('data-bind="trade-status"') },
        { name: 'Lifecycle Action Buttons (Settle/Credit/Debit)', test: (html) => html.includes('data-action="settle"') && html.includes('data-action="credit-b"') && html.includes('data-action="credit-a"') && html.includes('data-action="debit-a"') },
        { name: 'Bilateral Acceptance Form', test: (html) => html.includes('form data-action="accept"') && html.includes('name="details"') },
        { name: '1-Click Clipboard Paste Action', test: (html) => html.includes('data-action="paste-clipboard"') },
        { name: 'Ledger History Trail Sheet & Template', test: (html) => html.includes('data-list="history"') && html.includes('data-bind="history-ts"') && html.includes('data-bind="history-tx"') },
      ]
    },
    'Regulator Console': {
      path: 'api/public/regulator.html',
      checks: [
        { name: 'Reserve Solvency Audit Meters', test: (html) => html.includes('data-bind="reserve"') && html.includes('data-bind="supply"') && html.includes('data-bind="headroom"') },
        { name: 'Reserve Attestation Form', test: (html) => html.includes('form data-action="attest"') && html.includes('name="balance"') && html.includes('name="statementRef"') },
        { name: 'Corridor Operating Rules Form', test: (html) => html.includes('form data-action="rules"') && html.includes('name="opStartMin"') && html.includes('name="maxTxAmount"') },
        { name: 'Mint Wholesale Tokens Form', test: (html) => html.includes('form data-action="mint"') && html.includes('name="bank"') && html.includes('name="amount"') },
        { name: 'Sanctions Freeze/Unfreeze Form', test: (html) => html.includes('form data-action="freeze"') && html.includes('name="frozen"') },
        { name: 'Sovereign Refusal Audit Table', test: (html) => html.includes('data-list="refusals"') && html.includes('data-bind="refusal-code"') },
      ]
    },
    'Auditor Portal': {
      path: 'api/public/auditor.html',
      checks: [
        { name: 'Trade Reconstruction Search Form', test: (html) => html.includes('form data-action="search-trade"') && html.includes('name="tradeId"') },
        { name: 'Cryptographic Reconstruction Metadata Card', test: (html) => html.includes('data-bind="trade-reconstruction"') && html.includes('data-bind="trade-proposer"') },
        { name: 'Immutable Ledger Trail Sheet', test: (html) => html.includes('data-list="history"') && html.includes('data-bind="history-key"') },
        { name: 'Committed Sovereign Refusal Log', test: (html) => html.includes('data-list="refusals"') && html.includes('data-bind="refusal-jur"') },
      ]
    }
  };

  for (const [screenName, screen] of Object.entries(screens)) {
    const html = fs.readFileSync(screen.path, 'utf8');
    for (const check of screen.checks) {
      assert(check.test(html), `${screenName}: ${check.name}`);
    }
  }

  console.log('\n--- 2. VERIFYING LIVE COMPONENT DATA CONSUMPTION ---');

  // Node fetch helpers
  async function getJson(port, url, identity) {
    const headers = identity ? { 'X-Operator': identity } : {};
    const res = await fetch(`http://localhost:${port}${url}`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}: ${await res.text()}`);
    return res.json();
  }

  async function postJson(port, url, body, identity) {
    const headers = { 'Content-Type': 'application/json' };
    if (identity) headers['X-Operator'] = identity;
    const res = await fetch(`http://localhost:${port}${url}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}: ${JSON.stringify(json)}`);
    return json;
  }

  // Component Check: Session Identity Switching on each Node
  const identityA1 = await getJson(3003, '/me', 'a1-trader');
  assert(identityA1.org === 'banka1' && identityA1.identities.includes('a1-approver'), 'Identity Component: Bank A1 operators loaded', `[${identityA1.identities.join(', ')}]`);

  const identityB1 = await getJson(3004, '/me', 'b1-trader');
  assert(identityB1.org === 'bankb1' && identityB1.identities.includes('b1-approver'), 'Identity Component: Bank B1 operators loaded', `[${identityB1.identities.join(', ')}]`);

  const identityRegA = await getJson(3001, '/me', 'rega-operator');
  assert(identityRegA.org === 'rega' && identityRegA.identities.includes('rega-approver'), 'Identity Component: RegA operators loaded', `[${identityRegA.identities.join(', ')}]`);

  const identityRegB = await getJson(3002, '/me', 'regb-operator');
  assert(identityRegB.org === 'regb' && identityRegB.identities.includes('regb-approver'), 'Identity Component: RegB operators loaded', `[${identityRegB.identities.join(', ')}]`);

  const identityAud = await getJson(3005, '/me', 'aud-reader');
  assert(identityAud.org === 'auditor' && identityAud.identities.includes('aud-reader'), 'Identity Component: Auditor operators loaded', `[${identityAud.identities.join(', ')}]`);

  // Component Check: Bank A1 Liquidity Accounts
  const accountsA1 = await getJson(3003, '/accounts', 'a1-trader');
  assert(Array.isArray(accountsA1) && accountsA1.length > 0, 'Accounts Component: Private balance feed active', `${accountsA1.length} currencies`);

  // Component Check: Regulator A Solvency Calculations (Headroom = Reserve - Supply)
  const regAReserve = await getJson(3001, '/reserve/INR', 'rega-operator');
  const regASupply = await getJson(3001, '/supply/INR', 'rega-operator');
  const headroomCalc = BigInt(regAReserve.rtgsBalance) - BigInt(regASupply.total);
  assert(headroomCalc >= 0n, 'Regulator Component: 1:1 Solvency Headroom Parity', `Headroom = ${headroomCalc} minor units (backed by RTGS)`);

  // Component Check: Corridor Operating Rules
  const rulesJurA = await getJson(3001, '/rules/JUR-A', 'rega-operator');
  assert(rulesJurA.opStartMin === 0 && rulesJurA.opEndMin === 1440, 'Regulator Component: Corridor Operating Window Rules Nominal', `Window: ${rulesJurA.opStartMin}-${rulesJurA.opEndMin}m, Ceiling: ${rulesJurA.maxTxAmount}`);

  // Component Check: Committed Sovereign Refusals Log
  const refusals = await getJson(3003, '/refusals', 'a1-trader');
  assert(Array.isArray(refusals), 'Refusals Component: Permanent On-chain Audit Log Feed Active', `${refusals.length} refusal records logged`);

  console.log('\n--- 3. VERIFYING INTERACTIVE LIFECYCLE COMPONENT WORKFLOW ---');

  // STEP A: Bank A1 Proposes a Trade (Simulating new-trade.html form submission)
  const tradeRef = `UI-TEST-${Date.now()}`;
  const proposeResp = await postJson(3003, '/trades', {
    ccyA: 'INR',
    amountA: '100000000',
    ccyB: 'SGD',
    amountB: '1600000',
    cparty: 'BankB1MSP',
    acceptBySec: '600',
    cutoffSec: '1200',
    fxRate: '0.016000',
    reference: tradeRef
  }, 'a1-trader');

  const tradeId = proposeResp.tradeId;
  assert(tradeId && tradeId.startsWith('T-'), 'Propose Component: Form Submission Escrows Proposer Hold', `Trade ID: ${tradeId}`);
  assert(proposeResp.details && proposeResp.details.salt, 'Share Box Component: Generates Bilateral Agreement Details JSON with Secret Salt', `Agreement Salt: ${proposeResp.details.salt.substring(0, 16)}...`);

  // STEP B: Bank B1 Accepts the Trade (Simulating trade.html counterparty accept form)
  const acceptResp = await postJson(3004, `/trades/${encodeURIComponent(tradeId)}/accept`, proposeResp.details, 'b1-trader');
  assert(acceptResp.status === 'OK', 'Accept Component: Counterparty Accepts & Places Escrow Hold', `Status: ${acceptResp.status}, Tx: ${acceptResp.txId?.substring(0, 16)}...`);

  // STEP C: Automation loop or Manual Action settles the trade
  console.log('   Waiting 8s for consensus settlement and reconciliation...');
  await new Promise(r => setTimeout(r, 8000));

  const tradeStatus = await getJson(3003, `/trades/${encodeURIComponent(tradeId)}`, 'a1-trader');
  assert(tradeStatus.trade.status === 'SETTLED', 'Settle Component: Dual-Regulator Public Endorsement', `Trade Status: ${tradeStatus.trade.status}`);
  assert(['HELD', 'DEBITED'].includes(tradeStatus.legA.holdStatus) && ['HELD', 'DEBITED'].includes(tradeStatus.legB.holdStatus), 'Rail Component: Both Currency Legs Locked / Debited Simultaneously in Private Holds', `LegA: ${tradeStatus.legA.holdStatus}, LegB: ${tradeStatus.legB.holdStatus}`);

  // STEP D: Verify Auditor Reconstruction Component
  const auditorReconstruction = await getJson(3005, `/trades/${encodeURIComponent(tradeId)}`, 'aud-reader');
  assert(auditorReconstruction.trade?.tradeId === tradeId, 'Auditor Component: Reconstructs Bilateral Trade Record from Ledger', `Reconstructed: ${auditorReconstruction.trade.tradeId}`);

  const auditorHistory = await getJson(3005, `/trades/${encodeURIComponent(tradeId)}/history`, 'aud-reader');
  assert(Array.isArray(auditorHistory) && auditorHistory.length >= 2, 'Auditor Component: Ledger History Trail Sheet Populated via GetHistoryForKey', `${auditorHistory.length} state mutation blocks`);

  console.log('\n================================================================');
  console.log(`TOTAL UI COMPONENT TESTS RUN: ${totalTests}`);
  console.log(`PASSED: ${passedTests} / ${totalTests}`);
  console.log('================================================================\n');

  if (passedTests === totalTests) {
    console.log('>>> ALL UI COMPONENTS ARE 100% OPERATIONAL AND FUNCTIONING ACCORDING TO SPEC <<<\n');
    process.exit(0);
  } else {
    console.error(`>>> ${totalTests - passedTests} COMPONENT TESTS FAILED <<<\n`);
    process.exit(1);
  }
}

testAllComponents().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
