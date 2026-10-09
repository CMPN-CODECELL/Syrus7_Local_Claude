// Bootstrap script to initialize corridor rules, reserves, and liquidity mints
const ts = Date.now();

async function post(port, path, operator, body) {
  const url = `http://localhost:${port}${path}`;
  console.log(`POST ${url} (${operator})...`);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Operator': operator
    },
    body: JSON.stringify(body)
  });
  const json = await res.json();
  console.log(` -> status: ${res.status}`, json);
  return json;
}

async function get(port, path, operator) {
  const url = `http://localhost:${port}${path}`;
  const res = await fetch(url, {
    headers: { 'X-Operator': operator }
  });
  return await res.json();
}

async function run() {
  console.log('=== Initializing Corridor Rules (24h Window) ===');
  await post(3001, '/regulator/rules/JUR-A', 'rega-operator', {
    jurisdiction: 'JUR-A',
    opStartMin: 0,
    opEndMin: 1440,
    utcOffsetMin: 330,
    maxTxAmount: 50000000000,
    maxDailyMint: 10000000000000,
    halted: false,
    eligibleMsps: []
  });

  await post(3002, '/regulator/rules/JUR-B', 'regb-operator', {
    jurisdiction: 'JUR-B',
    opStartMin: 0,
    opEndMin: 1440,
    utcOffsetMin: 480,
    maxTxAmount: 50000000000,
    maxDailyMint: 1000000000000,
    halted: false,
    eligibleMsps: []
  });

  console.log('\n=== Attesting RTGS Central Bank Reserves ===');
  await post(3001, '/regulator/reserve', 'rega-operator', {
    ccy: 'INR',
    balance: '10000000000000',
    statementRef: `STMT-INR-${ts}`
  });

  await post(3002, '/regulator/reserve', 'regb-operator', {
    ccy: 'SGD',
    balance: '1000000000000',
    statementRef: `STMT-SGD-${ts}`
  });

  console.log('\n=== Minting Member Liquidity ===');
  await post(3001, '/regulator/mint', 'rega-operator', {
    ccy: 'INR',
    bank: 'BankA1MSP',
    amount: '10000000000',
    rtgsRef: `RTGS-A1-INR-${ts}`
  });

  await post(3001, '/regulator/mint', 'rega-operator', {
    ccy: 'INR',
    bank: 'BankB1MSP',
    amount: '5000000000',
    rtgsRef: `RTGS-B1-INR-${ts}`
  });

  await post(3002, '/regulator/mint', 'regb-operator', {
    ccy: 'SGD',
    bank: 'BankB1MSP',
    amount: '1000000000',
    rtgsRef: `RTGS-B1-SGD-${ts}`
  });

  await post(3002, '/regulator/mint', 'regb-operator', {
    ccy: 'SGD',
    bank: 'BankA1MSP',
    amount: '500000000',
    rtgsRef: `RTGS-A1-SGD-${ts}`
  });

  console.log('\n=== Querying Bank Accounts Post-Mint ===');
  const acctsA1 = await get(3003, '/accounts', 'a1-trader');
  const acctsB1 = await get(3004, '/accounts', 'b1-trader');

  console.log('Bank A1 accounts:', JSON.stringify(acctsA1, null, 2));
  console.log('Bank B1 accounts:', JSON.stringify(acctsB1, null, 2));
  console.log('\n>>> BOOTSTRAP COMPLETE: Consortium is fully liquid and operational!');
}

run().catch((err) => {
  console.error('Bootstrap error:', err);
  process.exit(1);
});
