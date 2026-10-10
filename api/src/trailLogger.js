/**
 * Hyperledger Fabric Ledger Audit Logger.
 * Emits clean 4-field transaction lines matching the UI's Immutable Ledger Trail Sheet:
 * 1. Transaction ID
 * 2. Timestamp (UTC)
 * 3. Ledger Key
 * 4. Mutation Value (Status Badge + JSON Snippet)
 */

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
};

function formatLogTimestamp(ts) {
  if (!ts) {
    const d = new Date();
    return d.toISOString().slice(11, 19) + ' UTC';
  }
  const sec = Number(ts) > 1e11 ? Math.floor(Number(ts) / 1000) : Number(ts);
  const d = new Date(sec * 1000);
  return d.toISOString().slice(11, 19) + ' UTC';
}

function formatTxId(txId) {
  if (!txId) return 'N/A'.padEnd(21);
  if (txId.length > 21) return txId.slice(0, 18) + '...';
  return txId.padEnd(21);
}

function formatKey(key) {
  if (!key) return ''.padEnd(35);
  return key.padEnd(35);
}

function formatMutationValue(mutation, valStr) {
  const s = String(mutation).toUpperCase();
  const pad = s.padEnd(8);
  let badge = `[${pad}]`;
  if (['SETTLED', 'CREDITED', 'OK'].includes(s)) {
    badge = `${colors.green}[${pad}]${colors.reset}`;
  } else if (['ACCEPTED', 'DEBITED'].includes(s)) {
    badge = `${colors.cyan}[${pad}]${colors.reset}`;
  } else if (['PROPOSED', 'PENDING', 'HELD'].includes(s)) {
    badge = `${colors.yellow}[${pad}]${colors.reset}`;
  } else if (['REFUSED', 'EXPIRED', 'CANCELLED'].includes(s)) {
    badge = `${colors.red}[${pad}]${colors.reset}`;
  }

  let snippet = valStr || '';
  if (snippet.length > 70) {
    snippet = snippet.slice(0, 67) + '...';
  }
  return `${badge}  ${snippet}`;
}

export function logLedgerTrail({ txId, ts, key, value }) {
  const formattedTxId = formatTxId(txId);
  const timeStr = formatLogTimestamp(ts);
  let parsed = null;
  try {
    if (typeof value === 'string') parsed = JSON.parse(value);
    else if (typeof value === 'object') parsed = value;
  } catch {}

  const mutation =
    parsed?.status ||
    parsed?.holdStatus ||
    (key?.startsWith('REFUSAL~') ? 'REFUSED' : 'COMMITTED');

  const valStr = typeof value === 'string' ? value : JSON.stringify(value || {});
  const mutationValue = formatMutationValue(mutation, valStr);

  console.log(`${formattedTxId}  ${timeStr}  ${formatKey(key)}  ${mutationValue}`);
}

export function logTransactionSubmit({ org, mspId, txId, fn, tradeId, status, endorsers, durationMs }) {
  const formattedTxId = formatTxId(txId);
  const timeStr = formatLogTimestamp();
  const tid = tradeId ? `tradeID=${tradeId}` : '';
  const dur = durationMs !== undefined ? `${durationMs}ms` : '';
  console.log(`${formattedTxId}  ${timeStr}  ${fn.padEnd(16)}  [${status || 'OK'}]  ${tid} ${endorsers ? `(${endorsers})` : ''} ${dur}`.trim());
}

export function logTransactionRefusal({ org, mspId, txId, reasonCode, ruleVersion, tradeId }) {
  const formattedTxId = formatTxId(txId);
  const timeStr = formatLogTimestamp();
  const tid = tradeId || 'REFUSAL';
  console.log(`${formattedTxId}  ${timeStr}  REFUSAL~${tid}  ${colors.red}[REFUSED ]${colors.reset}  reason=${reasonCode} (rule v${ruleVersion})`);
}

export function startAuditorTrailMonitor({ defaultId, intervalMs = 2000, evaluate, isReady }) {
  const seenRecords = new Set();
  let initialized = false;

  async function pollTrail() {
    if (isReady && !isReady()) return;
    try {
      const trades = (await evaluate(defaultId, 'ListTrades')) || [];
      if (!trades || !Array.isArray(trades)) return;

      const allHistories = [];
      for (const t of trades) {
        const tId = t?.trade?.tradeId;
        if (!tId) continue;
        try {
          const hist = await evaluate(defaultId, 'GetTradeHistory', [tId]);
          if (Array.isArray(hist)) {
            for (const h of hist) {
              allHistories.push({ ...h, tradeId: tId });
            }
          }
        } catch {}
      }

      try {
        const refusals = (await evaluate(defaultId, 'ListRefusals')) || [];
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

      function keyOrder(k) {
        if (!k) return 5;
        if (k.startsWith('TRADE~')) return 1;
        if (k.startsWith('TRADESETTLE~')) return 2;
        if (k.endsWith('~A')) return 3;
        if (k.endsWith('~B')) return 4;
        return 5;
      }

      allHistories.sort((a, b) => {
        const tA = Number(a.ts || 0);
        const tB = Number(b.ts || 0);
        if (tA !== tB) return tA - tB;
        return keyOrder(a.key) - keyOrder(b.key);
      });

      if (!initialized) {
        // Output existing transactions (up to last 15) matching the 4 fields
        const recentEntries = allHistories.slice(-15);
        for (const entry of allHistories) {
          const recordId = `${entry.txId}:${entry.key}:${entry.value}`;
          seenRecords.add(recordId);
        }
        for (const entry of recentEntries) {
          logLedgerTrail(entry);
        }
        initialized = true;
        return;
      }

      // Live streaming for any new mutation committed
      for (const entry of allHistories) {
        const recordId = `${entry.txId}:${entry.key}:${entry.value}`;
        if (!seenRecords.has(recordId)) {
          seenRecords.add(recordId);
          logLedgerTrail(entry);
        }
      }
    } catch {
      // Quiet background check
    }
  }

  setTimeout(() => {
    pollTrail();
    setInterval(pollTrail, intervalMs);
  }, 2000);
}
