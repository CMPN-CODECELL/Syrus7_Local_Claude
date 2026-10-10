import express from 'express';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { bootWithRetry, evaluate, submit, isReady, mapError } from './gateway.js';
import { getApprover2 } from './approver.js';
import { newTradeId, newSalt } from './ids.js';
import { startAutomation } from './automation.js';
import { startAuditorTrailMonitor } from './trailLogger.js';

const E = process.env;
const log = pino({ level: process.env.LOG_LEVEL || 'info' });

const app = express();
app.use(express.json());
app.use(pinoHttp({ logger: log, autoLogging: false }));

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, X-Operator');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

const allowedIdentities = (E.IDENTITIES || '').split(',').map((s) => s.trim()).filter(Boolean);
const orgType =
  E.ORG === 'banka1' || E.ORG === 'bankb1'
    ? 'bank'
    : E.ORG === 'rega' || E.ORG === 'regb'
    ? 'regulator'
    : 'auditor';

const regCcy = E.ORG === 'rega' ? 'INR' : E.ORG === 'regb' ? 'SGD' : null;
const regJur = E.ORG === 'rega' ? 'JUR-A' : E.ORG === 'regb' ? 'JUR-B' : null;

// Identity selection middleware
app.use((req, res, next) => {
  if (req.path === '/health' || req.path === '/me') return next();
  const id = req.get('X-Operator') || E.DEFAULT_IDENTITY;
  if (!allowedIdentities.includes(id)) {
    return res.status(403).json({ error: `identity ${id} not permitted for ${E.ORG}` });
  }
  req.operator = id;
  next();
});

// Helper for standard response & error handling
const h = (fn) => async (req, res) => {
  try {
    const data = await fn(req);
    res.json(data);
  } catch (e) {
    const { status, body } = mapError(e);
    res.status(status).json(body);
  }
};

// --- READ ROUTES ---

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/me', (req, res) => {
  res.json({
    org: E.ORG,
    msp: E.MSP_ID,
    identities: allowedIdentities,
    default: E.DEFAULT_IDENTITY,
    ready: isReady(),
    orgType,
    jurisdiction: regJur || null,
  });
});

app.get(
  '/accounts',
  h(async (req) => {
    const id = req.operator;
    const accounts = [];
    const queries = [];

    if (orgType === 'bank') {
      queries.push(['INR', E.MSP_ID], ['SGD', E.MSP_ID]);
    } else if (orgType === 'regulator') {
      queries.push([regCcy, 'BankA1MSP'], [regCcy, 'BankB1MSP']);
    } else if (orgType === 'auditor') {
      queries.push(
        ['INR', 'BankA1MSP'],
        ['INR', 'BankB1MSP'],
        ['SGD', 'BankA1MSP'],
        ['SGD', 'BankB1MSP']
      );
    }

    for (const [ccy, bank] of queries) {
      try {
        const acct = await evaluate(id, 'GetAccount', [ccy, bank]);
        if (acct) accounts.push(acct);
      } catch (err) {
        log.debug({ ccy, bank, err: err.message }, 'GetAccount not found or inaccessible');
      }
    }
    return accounts;
  })
);

app.get(
  '/trades',
  h(async (req) => {
    return (await evaluate(req.operator, 'ListTrades')) || [];
  })
);

app.get(
  '/trades/:id',
  h(async (req) => {
    return await evaluate(req.operator, 'GetTrade', [req.params.id]);
  })
);

app.get(
  '/trades/:id/history',
  h(async (req) => {
    const hist = (await evaluate(req.operator, 'GetTradeHistory', [req.params.id])) || [];
    if (Array.isArray(hist)) {
      const keyOrder = (k) => {
        if (!k) return 5;
        if (k.startsWith('TRADE~')) return 1;
        if (k.startsWith('TRADESETTLE~')) return 2;
        if (k.endsWith('~A')) return 3;
        if (k.endsWith('~B')) return 4;
        return 5;
      };
      hist.sort((a, b) => {
        const tA = Number(a.ts || a.timestamp || 0);
        const tB = Number(b.ts || b.timestamp || 0);
        if (tA !== tB) return tA - tB;
        return keyOrder(a.key) - keyOrder(b.key);
      });
    }
    return hist;
  })
);

app.get(
  '/refusals',
  h(async (req) => {
    return (await evaluate(req.operator, 'ListRefusals')) || [];
  })
);

app.get(
  '/rules/:jur',
  h(async (req) => {
    return await evaluate(req.operator, 'GetRules', [req.params.jur]);
  })
);

app.get(
  '/reserve/:ccy',
  h(async (req) => {
    return await evaluate(req.operator, 'GetReserve', [req.params.ccy]);
  })
);

app.get(
  '/supply/:ccy',
  h(async (req) => {
    return await evaluate(req.operator, 'GetSupply', [req.params.ccy]);
  })
);

// --- WRITE ROUTES ---

app.post(
  '/trades',
  h(async (req) => {
    if (orgType !== 'bank') {
      const e = new Error(`Forbidden: only commercial trading banks (Bank A1 or Bank B1) can propose trades. Current node is ${E.ORG} (${E.MSP_ID}). Please switch to Bank A1 (:3003) or Bank B1 (:3004).`);
      e.status = 400;
      throw e;
    }

    const {
      ccyA,
      amountA,
      ccyB,
      amountB,
      cparty,
      acceptBySec,
      cutoffSec,
      fxRate,
      reference,
    } = req.body;

    if (!/^\d+$/.test(String(amountA)) || !/^\d+$/.test(String(amountB))) {
      const e = new Error('amountA and amountB must be unsigned integer strings');
      e.status = 400;
      throw e;
    }

    const bA = BigInt(amountA);
    const bB = BigInt(amountB);
    const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
    if (bA >= maxSafe || bB >= maxSafe) {
      const e = new Error('amount exceeds maximum safe integer');
      e.status = 400;
      throw e;
    }

    const tradeId = req.body.tradeId || newTradeId();
    const now = Math.floor(Date.now() / 1000);
    const details = {
      tradeId,
      ccyA,
      amountA: Number(amountA),
      ccyB,
      amountB: Number(amountB),
      proposer: E.MSP_ID,
      cparty,
      fxRate: String(fxRate || ''),
      reference: String(reference || ''),
      salt: newSalt(),
    };

    const result = await submit(req.operator, 'ProposeTrade', {
      args: [
        tradeId,
        ccyA,
        amountA,
        ccyB,
        amountB,
        cparty,
        String(now + Number(acceptBySec)),
        String(now + Number(cutoffSec)),
      ],
      transient: {
        detail: JSON.stringify(details),
        salt: newSalt(),
      },
    });

    return { result, tradeId, details };
  })
);

app.post(
  '/trades/:id/accept',
  h(async (req) => {
    if (orgType !== 'bank') {
      const e = new Error(`Forbidden: only commercial trading banks (Bank A1 or Bank B1) can accept trades. Current node is ${E.ORG} (${E.MSP_ID}). Please switch to Bank B1 (:3004) or Bank A1 (:3003).`);
      e.status = 400;
      throw e;
    }

    const body = req.body;
    if (body.cparty && body.cparty !== E.MSP_ID) {
      const e = new Error(`Node Mismatch: Current node is ${E.ORG} (${E.MSP_ID}), but this trade must be accepted by counterparty ${body.cparty}. Please switch to ${body.cparty === 'BankB1MSP' ? 'Bank B1 (:3004)' : 'Bank A1 (:3003)'} to accept.`);
      e.status = 400;
      throw e;
    }
    const rebuilt = {
      tradeId: req.params.id,
      ccyA: body.ccyA,
      amountA: Number(body.amountA),
      ccyB: body.ccyB,
      amountB: Number(body.amountB),
      proposer: body.proposer,
      cparty: body.cparty,
      fxRate: String(body.fxRate || ''),
      reference: String(body.reference || ''),
      salt: String(body.salt),
    };

    return await submit(req.operator, 'AcceptTrade', {
      args: [req.params.id],
      transient: {
        detail: JSON.stringify(rebuilt),
        salt: newSalt(),
      },
    });
  })
);

app.post(
  '/trades/:id/settle',
  h(async (req) => {
    return await submit(req.operator, 'Settle', { args: [req.params.id] });
  })
);

app.post(
  '/trades/:id/expire',
  h(async (req) => {
    return await submit(req.operator, 'ExpireTrade', { args: [req.params.id] });
  })
);

app.post(
  '/trades/:id/cancel',
  h(async (req) => {
    return await submit(req.operator, 'CancelTrade', { args: [req.params.id] });
  })
);

app.post(
  '/trades/:id/legs/:leg/debit',
  h(async (req) => {
    return await submit(req.operator, 'SettleDebit', { args: [req.params.id, req.params.leg] });
  })
);

app.post(
  '/trades/:id/legs/:leg/credit',
  h(async (req) => {
    return await submit(req.operator, 'CreditPayee', { args: [req.params.id, req.params.leg] });
  })
);

app.post(
  '/trades/:id/legs/:leg/return',
  h(async (req) => {
    return await submit(req.operator, 'ReturnHold', { args: [req.params.id, req.params.leg] });
  })
);

// --- REGULATOR ROUTES ---

const requireRegulator = (req) => {
  if (orgType !== 'regulator') {
    const e = new Error('Forbidden: only regulators can access /regulator/* routes');
    e.status = 403;
    throw e;
  }
};

app.post(
  '/regulator/reserve',
  h(async (req) => {
    requireRegulator(req);
    const { ccy, balance, statementRef } = req.body;
    return await submit(req.operator, 'AttestReserve', {
      args: [ccy, String(balance), String(statementRef)],
      transient: { approver2: getApprover2(log) },
    });
  })
);

app.post(
  '/regulator/rules/:jur',
  h(async (req) => {
    requireRegulator(req);
    return await submit(req.operator, 'UpdateRules', {
      args: [req.params.jur, JSON.stringify(req.body)],
      transient: { approver2: getApprover2(log) },
    });
  })
);

app.post(
  '/regulator/freeze',
  h(async (req) => {
    requireRegulator(req);
    const { ccy, bank, frozen } = req.body;
    return await submit(req.operator, 'Freeze', {
      args: [ccy, bank, String(frozen)],
    });
  })
);

app.post(
  '/regulator/mint',
  h(async (req) => {
    requireRegulator(req);
    const { ccy, bank, amount, rtgsRef } = req.body;
    return await submit(req.operator, 'Mint', {
      args: [ccy, bank, String(amount), String(rtgsRef)],
      transient: { approver2: getApprover2(log) },
    });
  })
);

// Static files
app.use(express.static('public'));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  log.info({ port, org: E.ORG, msp: E.MSP_ID }, 'settlement-api listening');
});

// Boot gateway in background with retry
bootWithRetry(log);

// Start automation loop
startAutomation({
  log,
  defaultId: E.DEFAULT_IDENTITY,
  mspId: E.MSP_ID,
  orgType,
  regCcy,
});

// Start real-time immutable ledger trail monitor on auditor node
if (orgType === 'auditor') {
  startAuditorTrailMonitor({
    defaultId: E.DEFAULT_IDENTITY,
    evaluate,
    isReady,
  });
}
