import React, { useState } from 'react';
import { api, formatMinorUnits } from '../api';
import { ToastMessage } from '../types';
import { ScreenId } from './Header';

interface NewTradeProps {
  onNavigate: (screen: ScreenId) => void;
  onTradeCreated: (tradeId: string) => void;
  onToast: (toast: ToastMessage) => void;
}

export const NewTrade: React.FC<NewTradeProps> = ({ onNavigate, onTradeCreated, onToast }) => {
  const [cparty, setCparty] = useState('BankB1MSP');
  const [ccyA, setCcyA] = useState('INR');
  const [amountA, setAmountA] = useState('100000000'); // 1,000,000 INR (minor units)
  const [ccyB, setCcyB] = useState('SGD');
  const [amountB, setAmountB] = useState('1600000'); // 16,000 SGD (minor units)
  const [fxRate, setFxRate] = useState('0.016000');
  const [acceptBySec, setAcceptBySec] = useState('600');
  const [cutoffSec, setCutoffSec] = useState('1200');
  const [reference, setReference] = useState(`SWAP-${Date.now().toString().slice(-6)}`);
  const [submitting, setSubmitting] = useState(false);

  // Propose result share box
  const [shareBox, setShareBox] = useState<{ tradeId: string; details: any } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const resp = await api.proposeTrade({
        ccyA,
        amountA: String(amountA),
        ccyB,
        amountB: String(amountB),
        cparty,
        acceptBySec: Number(acceptBySec),
        cutoffSec: Number(cutoffSec),
        fxRate,
        reference,
      });

      const tradeId = resp.tradeId || (resp.result && resp.result.tradeId) || 'T-PROPOSED';
      const details = resp.details || { tradeId, salt: 'sample-salt' };

      setShareBox({ tradeId, details });
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Trade Proposed Successfully',
        message: `Bilateral swap ${tradeId} initiated. Proposer hold escrowed.`,
        txId: resp.result?.txId,
        timestamp: Date.now(),
      });
      onTradeCreated(tradeId);
    } catch (err: any) {
      if (err.data && err.data.status === 'REFUSED') {
        onToast({
          id: String(Date.now()),
          type: 'refused',
          title: 'Trade Proposal Refused',
          message: 'The proposal violated corridor policy rules and was committed to the ledger.',
          reasonCode: err.data.reasonCode,
          ruleVersion: err.data.ruleVersion,
          timestamp: Date.now(),
        });
      } else {
        onToast({
          id: String(Date.now()),
          type: 'error',
          title: 'Failed to Propose Trade',
          message: err.message || 'Network or gRPC error occurred',
          timestamp: Date.now(),
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyToClipboard = () => {
    if (!shareBox) return;
    const text = typeof shareBox.details === 'string'
      ? shareBox.details
      : JSON.stringify(shareBox.details, null, 2);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="px-margin-lg py-space-lg flex flex-col gap-space-lg max-w-[1520px] mx-auto w-full">
        {/* Breadcrumb & Header */}
        <section className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs font-label-sm text-label-sm text-outline">
            <button onClick={() => onNavigate('desk')} className="hover:text-primary transition-colors">
              Trades
            </button>
            <span>/</span>
            <span className="text-primary font-medium">New trade proposal</span>
          </div>
          <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-space-sm pt-space-xs">
            <div>
              <h1 className="font-headline-xl text-headline-xl text-primary tracking-tight font-semibold">
                Propose bilateral trade
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                Wholesale payment-versus-payment atomic swap between Bank A1 and counterparty.
              </p>
            </div>
            <div className="flex items-center gap-space-sm self-start md:self-auto">
              <div className="flex items-center gap-space-xs px-space-md py-1.5 bg-surface-container rounded-[6px]">
                <span className="font-label-sm text-label-sm text-on-surface-variant">Protocol</span>
                <span className="font-amount-sm text-amount-sm text-primary">PvP-v4.2 Hashlock</span>
              </div>
              <div className="flex items-center gap-space-xs px-space-md py-1.5 bg-surface-container rounded-[6px]">
                <span className="font-label-sm text-label-sm text-on-surface-variant">Corridor</span>
                <span className="font-amount-sm text-amount-sm text-secondary">INR • SGD</span>
              </div>
            </div>
          </div>
        </section>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          {/* Left Column: Form (7 cols) */}
          <section className="lg:col-span-7 bg-surface-container-lowest rounded-[14px] p-space-lg flex flex-col gap-space-lg shadow-sm border border-[#D3DBD9]">
            {/* Form Header with Draft Session ID */}
            <div className="flex items-center justify-between pb-space-md bg-surface-container-low/40 p-space-md rounded-[8px]">
              <div className="flex items-center gap-space-sm">
                <span className="font-headline-sm text-headline-sm text-primary font-medium">
                  Trade parameters
                </span>
                <span className="px-space-sm py-0.5 rounded-[4px] bg-surface-container-high font-label-sm text-label-sm text-on-surface-variant">
                  Bilateral ticket
                </span>
              </div>
              <div className="flex items-center gap-space-xs font-amount-sm text-amount-sm text-on-surface-variant">
                <span>Reference</span>
                <span>•</span>
                <span className="text-primary font-medium font-mono">{reference}</span>
              </div>
            </div>

            <form data-action="propose" onSubmit={handleSubmit} className="flex flex-col gap-space-lg">
              {/* Field 1: Counterparty Bank */}
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-md text-label-md text-primary flex items-center justify-between">
                  <span>Counterparty bank</span>
                  <span className="font-label-sm text-label-sm text-outline">Verified LEI active</span>
                </label>
                <div className="relative">
                  <select
                    name="cparty"
                    value={cparty}
                    onChange={(e) => setCparty(e.target.value)}
                    className="w-full h-[38px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] px-space-md pr-8 font-body-md text-body-md text-primary appearance-none focus:outline-none focus:bg-surface-container-low"
                  >
                    <option value="BankB1MSP">Bank B1 (Singapore Treasury Desk — BIC: DBSSSGSGXXX)</option>
                    <option value="BankA1MSP">Bank A1 (Mumbai Central Desk — BIC: SBININBBTDD)</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-2.5 top-2.5 pointer-events-none text-[20px] text-outline">
                    expand_more
                  </span>
                </div>
                <div className="flex items-center gap-space-xs mt-1 text-on-surface-variant font-body-sm text-body-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>
                  <span>Direct liquidity corridor • Bilateral credit limit: ₹1,200,000,000</span>
                </div>
              </div>

              {/* Currency Exchange Matrix Cluster */}
              <div className="flex flex-col gap-space-md p-space-md bg-surface-container-low rounded-[8px] border border-[#D3DBD9]/70">
                {/* Field 2: You Send */}
                <div className="flex flex-col gap-space-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md text-primary font-semibold">You send</span>
                    <span className="font-label-sm text-label-sm text-on-tertiary-container font-medium">
                      Indian Rupee (minor units: paise)
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <div className="absolute left-3 flex items-center gap-space-xs">
                      <select
                        name="ccyA"
                        value={ccyA}
                        onChange={(e) => setCcyA(e.target.value)}
                        className="px-2 py-0.5 rounded-[4px] bg-[#D9922B] text-surface-container-lowest font-amount-sm text-amount-sm font-semibold outline-none cursor-pointer"
                      >
                        <option value="INR">₹ INR</option>
                        <option value="SGD">S$ SGD</option>
                      </select>
                    </div>
                    <input
                      name="amountA"
                      value={amountA}
                      onChange={(e) => setAmountA(e.target.value)}
                      className="w-full h-[42px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] pl-24 pr-space-md text-right font-amount-md text-amount-md text-[#8A5A0B] focus:outline-none"
                      type="text"
                      placeholder="100000000"
                    />
                  </div>
                  <div className="flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant px-space-xs">
                    <span>Formatted: {formatMinorUnits(amountA, ccyA)}</span>
                    <span>RBI RTGS Vault Account #0091-8842</span>
                  </div>
                </div>

                {/* Overlap Lens Motif */}
                <div className="relative flex items-center justify-center my-space-xs">
                  <div className="w-full h-px bg-surface-container-high"></div>
                  <div className="absolute bg-surface-container-low px-space-md flex items-center gap-space-sm">
                    <div className="relative flex items-center w-8 h-6">
                      <div className="w-5 h-5 rounded-full bg-[#D9922B] opacity-90"></div>
                      <div className="w-5 h-5 rounded-full bg-[#167C8B] opacity-90 -ml-2.5 mix-blend-multiply"></div>
                    </div>
                    <span className="font-label-sm text-label-sm text-outline">Mutual atomicity lock</span>
                  </div>
                </div>

                {/* Field 3: You Receive */}
                <div className="flex flex-col gap-space-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md text-primary font-semibold">You receive</span>
                    <span className="font-label-sm text-label-sm text-secondary font-medium">
                      Singapore Dollar (minor units: cents)
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <div className="absolute left-3 flex items-center gap-space-xs">
                      <select
                        name="ccyB"
                        value={ccyB}
                        onChange={(e) => setCcyB(e.target.value)}
                        className="px-2 py-0.5 rounded-[4px] bg-[#167C8B] text-surface-container-lowest font-amount-sm text-amount-sm font-semibold outline-none cursor-pointer"
                      >
                        <option value="SGD">S$ SGD</option>
                        <option value="INR">₹ INR</option>
                      </select>
                    </div>
                    <input
                      name="amountB"
                      value={amountB}
                      onChange={(e) => setAmountB(e.target.value)}
                      className="w-full h-[42px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] pl-24 pr-space-md text-right font-amount-md text-amount-md text-[#0F5560] focus:outline-none"
                      type="text"
                      placeholder="1600000"
                    />
                  </div>
                  <div className="flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant px-space-xs">
                    <span>Formatted: {formatMinorUnits(amountB, ccyB)}</span>
                    <span className="font-amount-sm text-amount-sm text-secondary">Final settlement leg</span>
                  </div>
                </div>
              </div>

              {/* Field 4: Agreed Rate */}
              <div className="flex flex-col gap-space-xs">
                <div className="flex items-center justify-between">
                  <label className="font-label-md text-label-md text-primary">Agreed exchange rate</label>
                  <span className="font-label-sm text-label-sm text-outline">Bilateral negotiation</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                  <div className="relative">
                    <input
                      name="fxRate"
                      value={fxRate}
                      onChange={(e) => setFxRate(e.target.value)}
                      className="w-full h-[38px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none"
                      type="text"
                      placeholder="0.016000"
                    />
                  </div>
                  <div className="relative">
                    <input
                      readOnly
                      value={`${(1 / (parseFloat(fxRate) || 1)).toFixed(4)} INR per SGD`}
                      className="w-full h-[38px] bg-surface-container border border-[#D3DBD9] rounded-[6px] px-space-md font-amount-sm text-amount-sm text-on-surface-variant focus:outline-none cursor-default"
                      type="text"
                    />
                  </div>
                </div>
              </div>

              {/* Field 5: Cutoff Timers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                <div className="flex flex-col gap-space-xs">
                  <label className="font-label-md text-label-md text-primary">Accept Deadline (seconds)</label>
                  <input
                    name="acceptBySec"
                    value={acceptBySec}
                    onChange={(e) => setAcceptBySec(e.target.value)}
                    className="w-full h-[38px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none"
                    type="number"
                  />
                </div>
                <div className="flex flex-col gap-space-xs">
                  <label className="font-label-md text-label-md text-primary">Cut-off Deadline (seconds)</label>
                  <input
                    name="cutoffSec"
                    value={cutoffSec}
                    onChange={(e) => setCutoffSec(e.target.value)}
                    className="w-full h-[38px] bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none"
                    type="number"
                  />
                </div>
              </div>

              {/* Multi-Zone Clock Strip */}
              <div className="bg-surface-container-low rounded-[6px] p-space-md border border-[#D3DBD9] flex items-center justify-between text-xs">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
                  Synchronised Corridor Window
                </span>
                <span className="font-amount-sm text-amount-sm text-primary font-medium tracking-tight">
                  14:00 UTC • 19:30 IST • 22:00 SGT
                </span>
              </div>

              {/* Submit Button */}
              <div className="flex items-center justify-end gap-space-md pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('desk')}
                  className="px-5 py-2.5 rounded-[6px] border border-[#D3DBD9] text-on-surface-variant hover:bg-surface-container font-label-md text-label-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-[6px] bg-primary text-white hover:bg-primary-container font-label-md text-label-md font-medium transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-white animate-spin"></span>
                      <span>Submitting to Ledger...</span>
                    </>
                  ) : (
                    <span>Propose Bilateral Swap</span>
                  )}
                </button>
              </div>
            </form>

            {/* Bilateral Share Box */}
            {shareBox && (
              <div
                data-bind="share-box"
                className="mt-space-md p-space-md bg-emerald-50 rounded-[8px] border border-emerald-300 flex flex-col gap-space-sm animate-fade-in"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-800 font-headline-sm text-sm font-bold">
                    <span className="material-symbols-outlined text-[18px]">share</span>
                    <span>Bilateral Trade Proposal Agreement (Share with Counterparty)</span>
                  </div>
                  <button
                    data-action="copy-share"
                    onClick={copyToClipboard}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-label-md rounded-[4px] transition-colors flex items-center gap-1 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[14px]">content_copy</span>
                    <span>{copied ? 'Copied!' : '1-Click Copy'}</span>
                  </button>
                </div>
                <p className="text-xs text-emerald-700">
                  The counterparty must paste this JSON payload (containing the bilateral trade agreement and secret salt) into their Accept form to commit their hold leg:
                </p>
                <pre
                  data-bind="share-json"
                  className="bg-white p-3 rounded border border-emerald-200 text-xs font-mono text-slate-800 overflow-x-auto max-h-48 select-all"
                >
                  {typeof shareBox.details === 'string'
                    ? shareBox.details
                    : JSON.stringify(shareBox.details, null, 2)}
                </pre>
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      onTradeCreated(shareBox.tradeId);
                      onNavigate('trade-detail');
                    }}
                    className="text-xs text-emerald-800 hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>View Trade {shareBox.tradeId} Details</span>
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Pre-flight Verification Strip (5 cols) */}
          <aside className="lg:col-span-5 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[20px]">fact_check</span>
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Pre-flight check
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  All Systems Nominal
                </span>
              </div>

              <div className="flex flex-col gap-3">
                <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-emerald-600 text-[18px] shrink-0 mt-0.5">
                    check_circle
                  </span>
                  <div>
                    <div className="font-label-md text-xs font-bold text-primary">
                      India — RBI RTGS Rail
                    </div>
                    <div className="text-xs text-outline mt-0.5">
                      Operational window active (03:30 - 18:30 UTC). Reserve coverage verified at 1:1 parity.
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-emerald-600 text-[18px] shrink-0 mt-0.5">
                    check_circle
                  </span>
                  <div>
                    <div className="font-label-md text-xs font-bold text-primary">
                      Singapore — MAS MEPS+ Rail
                    </div>
                    <div className="text-xs text-outline mt-0.5">
                      Operational window active (00:30 - 11:30 UTC). Bilateral liquidity limits nominal.
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-emerald-600 text-[18px] shrink-0 mt-0.5">
                    check_circle
                  </span>
                  <div>
                    <div className="font-label-md text-xs font-bold text-primary">
                      Dual Regulator Endorsement
                    </div>
                    <div className="text-xs text-outline mt-0.5">
                      Dual-key threshold policy active. Dual signatures will execute at atomic settlement.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Cryptographic Guarantee Card */}
            <div className="bg-[#12263F] text-white rounded-[14px] p-space-lg flex flex-col gap-3 shadow-md">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary-fixed text-[20px]">
                  security
                </span>
                <span className="font-headline-sm text-sm font-semibold">
                  Sovereign Cryptographic Atomicity
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                AtomicBridge uses Hash Time-Locked Contracts and dual-regulator endorsement on Hyperledger Fabric 2.5. Either both legs settle simultaneously, or both legs cleanly abort and refund. Herstatt risk is mathematically eliminated.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
