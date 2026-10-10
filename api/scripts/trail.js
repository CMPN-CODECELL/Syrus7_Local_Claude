#!/usr/bin/env node
import { logLedgerTrail } from '../src/trailLogger.js';

const AUDITOR_URL = process.env.AUDITOR_URL || 'http://localhost:3005';
const INTERVAL_MS = Number(process.env.INTERVAL_MS || 2000);

const seenRecords = new Set();
let initialized = false;

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

async function streamTrail() {
  try {
    const trades = await fetchJson(`${AUDITOR_URL}/trades`);
    if (!Array.isArray(trades)) return;

    const allHistories = [];

    for (const t of trades) {
      const tId = t?.trade?.tradeId;
      if (!tId) continue;
      try {
        const hist = await fetchJson(`${AUDITOR_URL}/trades/${encodeURIComponent(tId)}/history`);
        if (Array.isArray(hist)) {
          for (const h of hist) {
            allHistories.push({ ...h, tradeId: tId });
          }
        }
      } catch {}
    }

    try {
      const refusals = await fetchJson(`${AUDITOR_URL}/refusals`);
      if (Array.isArray(refusals)) {
        for (const r of refusals) {
          allHistories.push({
            txId: r.txId || 'REFUSAL_COMMITTED',
            ts: r.recordedAt || Math.floor(Date.now() / 1000),
            key: `REFUSAL~${r.tradeId || r.refId || 'VIOLATION'}`,
            value: JSON.stringify(r),
          });
        }
      }
    } catch {}

    allHistories.sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));

    if (!initialized) {
      const recent = allHistories.slice(-15);
      for (const entry of allHistories) {
        const recordId = `${entry.txId}:${entry.key}:${entry.value}`;
        seenRecords.add(recordId);
      }
      for (const entry of recent) {
        logLedgerTrail(entry);
      }
      initialized = true;
      return;
    }

    for (const entry of allHistories) {
      const recordId = `${entry.txId}:${entry.key}:${entry.value}`;
      if (!seenRecords.has(recordId)) {
        seenRecords.add(recordId);
        logLedgerTrail(entry);
      }
    }
  } catch (err) {
    // Network reconnecting
  }
}

streamTrail();
setInterval(streamTrail, INTERVAL_MS);
