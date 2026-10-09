import { evaluate, submit, isReady } from './gateway.js';

const sec = () => Math.floor(Date.now() / 1000);

export function startAutomation({ log, defaultId, mspId, orgType, regCcy }) {
  if (process.env.AUTOMATION !== 'true') {
    log.info('automation loop disabled (AUTOMATION !== "true")');
    return;
  }

  const intervalMs = process.env.AUTOMATION_INTERVAL_MS
    ? Number(process.env.AUTOMATION_INTERVAL_MS)
    : process.env.ORG
    ? 5000
    : 10000;

  log.info({ intervalMs }, 'automation loop initialized');

  setInterval(async () => {
    if (!isReady()) return;

    try {
      const trades = (await evaluate(defaultId, 'ListTrades')) || [];
      const now = sec();

      for (const v of trades) {
        if (!v || !v.trade) continue;
        const t = v.trade;
        const legs = [v.legA, v.legB].filter(Boolean);

        // 1. Check expiration
        if (
          (t.status === 'PROPOSED' && now >= t.acceptBy) ||
          (t.status === 'ACCEPTED' && now >= t.cutoffAt)
        ) {
          try {
            const res = await submit(defaultId, 'ExpireTrade', { args: [t.tradeId] });
            log.info({ fn: 'ExpireTrade', tradeId: t.tradeId, status: res?.status || 'OK' }, 'auto-expired trade');
            t.status = 'EXPIRED';
          } catch (err) {
            log.debug({ fn: 'ExpireTrade', tradeId: t.tradeId, err: err.message }, 'expire failed or already processed');
          }
        }

        // 2. Proposer auto-settle when trade is ACCEPTED
        if (t.status === 'ACCEPTED' && t.proposer === mspId && now < t.cutoffAt) {
          try {
            const res = await submit(defaultId, 'Settle', { args: [t.tradeId] });
            log.info({ fn: 'Settle', tradeId: t.tradeId, status: res?.status || 'OK' }, 'auto-settled trade');
          } catch (err) {
            log.warn({ fn: 'Settle', tradeId: t.tradeId, err: err.message }, 'settle failed');
          }
          continue;
        }

        // 3. SETTLED trade bookkeeping
        if (t.status === 'SETTLED') {
          for (const leg of legs) {
            if (!leg) continue;

            // Payee credits account first (different legs for proposer and cparty, avoiding MVCC conflicts)
            if (leg.payee === mspId && leg.creditStatus === 'NONE') {
              try {
                const res = await submit(defaultId, 'CreditPayee', { args: [t.tradeId, leg.leg] });
                log.info({ fn: 'CreditPayee', tradeId: t.tradeId, leg: leg.leg, status: res?.status || 'OK' }, 'auto-credited leg');
              } catch (err) {
                log.warn({ fn: 'CreditPayee', tradeId: t.tradeId, leg: leg.leg, err: err.message }, 'credit failed');
              }
            }

            // Payer debits hold
            if (leg.payer === mspId && leg.holdStatus === 'HELD') {
              try {
                const res = await submit(defaultId, 'SettleDebit', { args: [t.tradeId, leg.leg] });
                log.info({ fn: 'SettleDebit', tradeId: t.tradeId, leg: leg.leg, status: res?.status || 'OK' }, 'auto-debited leg');
              } catch (err) {
                log.warn({ fn: 'SettleDebit', tradeId: t.tradeId, leg: leg.leg, err: err.message }, 'debit failed');
              }
            }

            // Regulator fallback credit if payee hasn't credited after 60s
            if (
              orgType === 'regulator' &&
              regCcy === leg.ccy &&
              leg.creditStatus === 'NONE' &&
              v.settle &&
              now - v.settle.settledAt > 60
            ) {
              try {
                const res = await submit(defaultId, 'CreditPayee', { args: [t.tradeId, leg.leg] });
                log.info({ fn: 'CreditPayee', tradeId: t.tradeId, leg: leg.leg, fallback: true, status: res?.status || 'OK' }, 'regulator fallback credited leg');
              } catch (err) {
                log.warn({ fn: 'CreditPayee', tradeId: t.tradeId, leg: leg.leg, fallback: true, err: err.message }, 'fallback credit failed');
              }
            }
          }
          continue;
        }

        // 4. EXPIRED / CANCELLED hold return
        if (t.status === 'EXPIRED' || t.status === 'CANCELLED') {
          for (const leg of legs) {
            if (!leg) continue;
            if (leg.payer === mspId && leg.holdStatus === 'HELD') {
              try {
                const res = await submit(defaultId, 'ReturnHold', { args: [t.tradeId, leg.leg] });
                log.info({ fn: 'ReturnHold', tradeId: t.tradeId, leg: leg.leg, status: res?.status || 'OK' }, 'auto-returned hold');
              } catch (err) {
                log.warn({ fn: 'ReturnHold', tradeId: t.tradeId, leg: leg.leg, err: err.message }, 'return hold failed');
              }
            }
          }
        }
      }
    } catch (loopErr) {
      log.debug({ err: loopErr.message }, 'automation tick error');
    }
  }, intervalMs);
}
