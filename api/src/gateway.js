import * as grpc from '@grpc/grpc-js';
import { connect, signers } from '@hyperledger/fabric-gateway';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const E = process.env;
const contracts = new Map();
let ready = false;

export const isReady = () => ready;

export async function boot(log) {
  const tlsRoot = fs.readFileSync(E.PEER_TLS_CA);
  const alias = E.PEER_HOST_ALIAS || `peer0.${E.ORG}.consortium.local`;
  const client = new grpc.Client(
    E.PEER_ENDPOINT,
    grpc.credentials.createSsl(tlsRoot),
    {
      'grpc.ssl_target_name_override': alias,
      'grpc.default_authority': alias,
    }
  );

  for (const id of E.IDENTITIES.split(',').map((s) => s.trim()).filter(Boolean)) {
    const cert = fs.readFileSync(path.join(E.WALLET_DIR, id, 'cert.pem'));
    const key = fs.readFileSync(path.join(E.WALLET_DIR, id, 'key.pem'));
    const gw = connect({
      client,
      identity: { mspId: E.MSP_ID, credentials: cert },
      signer: signers.newPrivateKeySigner(crypto.createPrivateKey(key)),
      evaluateOptions: () => ({ deadline: Date.now() + 8000 }),
      endorseOptions: () => ({ deadline: Date.now() + 20000 }),
      submitOptions: () => ({ deadline: Date.now() + 10000 }),
      commitStatusOptions: () => ({ deadline: Date.now() + 60000 }),
    });
    contracts.set(id, gw.getNetwork('settlement').getContract('settlement-cc'));
  }
  ready = true;
  log.info({ identities: [...contracts.keys()] }, 'gateway ready');
}

export function bootWithRetry(log) {
  boot(log).catch((e) => {
    log.warn({ err: e.message }, 'gateway boot failed; retrying in 5s');
    setTimeout(() => bootWithRetry(log), 5000);
  });
}

function contract(id) {
  const c = contracts.get(id);
  if (!c) {
    const e = new Error(`unknown identity ${id}`);
    e.status = 403;
    throw e;
  }
  return c;
}

const dec = new TextDecoder();
const parse = (b) => (b && b.length ? JSON.parse(dec.decode(b)) : null);

export async function evaluate(id, fn, args = []) {
  return parse(await contract(id).evaluate(fn, { arguments: args.map(String) }));
}

import { logTransactionSubmit, logTransactionRefusal } from './trailLogger.js';

const ENDORSE = { Settle: ['RegAMSP', 'RegBMSP'] };

export async function submit(id, fn, { args = [], transient = {} } = {}) {
  const startTime = Date.now();
  const transientData = Object.fromEntries(
    Object.entries(transient).map(([k, v]) => [
      k,
      Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)),
    ])
  );
  const raw = await contract(id).submit(fn, {
    arguments: args.map(String),
    transientData,
    endorsingOrganizations: ENDORSE[fn] || [E.MSP_ID],
  });
  const res = parse(raw);
  const durationMs = Date.now() - startTime;
  if (res) {
    if (res.status === 'REFUSED') {
      logTransactionRefusal({
        org: E.ORG,
        mspId: E.MSP_ID,
        txId: res.txId,
        reasonCode: res.reasonCode,
        ruleVersion: res.ruleVersion,
        tradeId: res.tradeId || (args.length > 0 ? args[0] : null),
      });
    } else {
      const endorsersStr = (ENDORSE[fn] || [E.MSP_ID]).join(',');
      logTransactionSubmit({
        org: E.ORG,
        mspId: E.MSP_ID,
        txId: res.txId,
        fn,
        tradeId: res.tradeId || (args.length > 0 ? args[0] : null),
        status: res.status || 'OK',
        endorsers: endorsersStr,
        durationMs,
      });
    }
  }
  return res;
}

export function mapError(e) {
  if (e.status) return { status: e.status, body: { error: e.message } };
  const details = (e.details || []).map((d) => `${d.mspId}@${d.address}: ${d.message}`).join(' | ');
  const msg = details ? `${e.message} :: ${details}` : e.message;
  const infra = /UNAVAILABLE|deadline|connection|discovery|ECONNREFUSED|no peers/i.test(msg);
  return { status: infra ? 502 : 409, body: { error: msg } };
}
