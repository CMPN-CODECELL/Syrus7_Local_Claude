import React, { useState } from 'react';
import { api, formatMinorUnits } from '../api';
import { Account, ToastMessage } from '../types';
import { ScreenId } from './Header';

interface ExecutionDeskProps {
  onNavigate: (screen: ScreenId) => void;
  onToast: (toast: ToastMessage) => void;
  onTradeCreated: (tradeId: string) => void;
  accounts?: Account[];
}

export const ExecutionDesk: React.FC<ExecutionDeskProps> = ({
  onNavigate,
  onToast,
  onTradeCreated,
  accounts = [],
}) => {
  const [direction, setDirection] = useState<'sell_sgd' | 'sell_inr'>('sell_inr');
  const [inrAmount, setInrAmount] = useState('160000000000'); // 1,600,000,000 INR
  const [sgdAmount, setSgdAmount] = useState('2506178000'); // 25,061,780 SGD
  const [submitting, setSubmitting] = useState(false);

  const inrAccount = accounts.find((a) => a.ccy === 'INR');
  const sgdAccount = accounts.find((a) => a.ccy === 'SGD');

  const inrAvailBig = BigInt(inrAccount?.available || '0');
  const inrHeldBig = BigInt(inrAccount?.held || '0');
  const inrTotalBig = inrAvailBig + inrHeldBig;
  const inrPct = inrTotalBig > 0n ? Number((inrAvailBig * 100n) / inrTotalBig) : (inrAccount ? 100 : 0);

  const sgdAvailBig = BigInt(sgdAccount?.available || '0');
  const sgdHeldBig = BigInt(sgdAccount?.held || '0');
  const sgdTotalBig = sgdAvailBig + sgdHeldBig;
  const sgdPct = sgdTotalBig > 0n ? Number((sgdAvailBig * 100n) / sgdTotalBig) : (sgdAccount ? 100 : 0);

  const handleStageHold = async () => {
    setSubmitting(true);
    try {
      const isSellInr = direction === 'sell_inr';
      const ccyA = isSellInr ? 'INR' : 'SGD';
      const amountA = isSellInr ? inrAmount : sgdAmount;
      const ccyB = isSellInr ? 'SGD' : 'INR';
      const amountB = isSellInr ? sgdAmount : inrAmount;

      const resp = await api.proposeTrade({
        ccyA,
        amountA: String(amountA),
        ccyB,
        amountB: String(amountB),
        cparty: 'BankB1MSP',
        acceptBySec: 600,
        cutoffSec: 1200,
        fxRate: '63.8422',
        reference: `EXEC-${Date.now().toString().slice(-6)}`,
      });

      const tradeId = resp.tradeId || resp.result?.tradeId || 'T-EXEC';
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Execution Deal Staged',
        message: `Bilateral ticket ${tradeId} created with escrow hold.`,
        txId: resp.result?.txId,
        timestamp: Date.now(),
      });
      onTradeCreated(tradeId);
      onNavigate('trade-detail');
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Execution Staging Failed',
        message: err.message,
        timestamp: Date.now(),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="px-6 py-5 max-w-[1600px] mx-auto w-full space-y-5">
        {/* Header Bar */}
        <div className="flex items-center justify-between bg-surface-container-lowest p-4 rounded-xl border border-[#D3DBD9] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center">
              <span className="w-4 h-4 rounded-full bg-[#D9922B] shrink-0"></span>
              <span className="w-4 h-4 rounded-full bg-[#167C8B] -ml-2 mix-blend-multiply shrink-0"></span>
            </div>
            <div>
              <div className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight">
                INR / SGD bilateral execution desk
              </div>
              <div className="font-body-sm text-body-sm text-on-surface-variant">
                Deterministic real-time cross-currency settlement terminal • Node SG-7702-MAS
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="font-label-sm text-label-sm text-outline">Protocol engine:</span>
              <span className="font-label-sm text-label-sm text-secondary bg-secondary-container px-2 py-0.5 rounded font-mono">
                PVP-CORE-v4.11
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
              <span className="font-label-sm text-label-sm text-on-surface font-semibold">
                Synchronous timelock engaged
              </span>
            </div>
          </div>
        </div>

        {/* Grid: Deal Construction (7 cols) & Corridor Telemetry (5 cols) */}
        <div className="grid grid-cols-12 gap-5 items-start">
          <section className="col-span-12 xl:col-span-7 flex flex-col gap-4">
            <div className="bg-surface-container-lowest rounded-xl border border-[#D3DBD9] p-5 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-[#D3DBD9] mb-5">
                <div>
                  <div className="font-headline-sm text-headline-sm text-primary font-semibold">
                    Deal construction
                  </div>
                  <div className="font-body-sm text-body-sm text-on-surface-variant">
                    Bilateral atomic swap parameter specification
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-label-sm text-label-sm text-outline">Session ticket:</span>
                  <span className="font-amount-sm text-amount-sm text-primary bg-surface-container px-2.5 py-1 rounded font-mono">
                    TK-2025-0891-B
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {/* Counterparty Bank */}
                <div className="space-y-1.5">
                  <label className="font-label-md text-label-md text-on-surface block">
                    Counterparty institutional bank
                  </label>
                  <div className="relative">
                    <select className="w-full h-[38px] px-3 bg-surface-container-lowest border border-[#D3DBD9] rounded text-on-surface font-body-md text-body-md focus:outline-none focus:border-primary-container appearance-none pr-8">
                      <option>Bank B1 — Singapore Treasury Desk (BIC: DBSSSGSGXXX)</option>
                      <option>Bank A1 — Mumbai Treasury Desk (BIC: SBININBBTDD)</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2.5 top-2 text-outline pointer-events-none text-[20px]">
                      expand_more
                    </span>
                  </div>
                </div>

                {/* Settlement Direction Toggle */}
                <div className="space-y-1.5">
                  <label className="font-label-md text-label-md text-on-surface block">
                    Settlement direction
                  </label>
                  <div className="grid grid-cols-2 p-1 bg-surface-container-low rounded border border-[#D3DBD9] gap-1">
                    <button
                      type="button"
                      onClick={() => setDirection('sell_sgd')}
                      className={`py-1.5 px-3 rounded font-label-md text-label-md text-center transition-all ${
                        direction === 'sell_sgd'
                          ? 'bg-surface-container-lowest border border-[#D3DBD9] text-primary font-bold shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Selling SGD, buying INR
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirection('sell_inr')}
                      className={`py-1.5 px-3 rounded font-label-md text-label-md text-center transition-all ${
                        direction === 'sell_inr'
                          ? 'bg-surface-container-lowest border border-[#D3DBD9] text-primary font-bold shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Selling INR, buying SGD
                    </button>
                  </div>
                </div>

                {/* Leg A: INR */}
                <div className="bg-surface-container-low p-4 rounded border border-[#D3DBD9] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D9922B]"></span>
                      <span className="font-label-md text-label-md text-primary font-bold">
                        Leg A: Indian rupees (INR) principal
                      </span>
                    </div>
                    <span className="font-label-sm text-label-sm text-outline">
                      {direction === 'sell_inr' ? 'Delivering leg' : 'Receiving leg'}
                    </span>
                  </div>
                  <div className="relative">
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#D9922B] rounded-l"></div>
                    <input
                      type="text"
                      value={inrAmount}
                      onChange={(e) => setInrAmount(e.target.value)}
                      className="w-full h-[42px] pl-4 pr-16 bg-surface-container-lowest border border-[#D3DBD9] rounded font-amount-md text-amount-md text-right text-primary focus:outline-none focus:border-primary-container tabular-nums"
                    />
                    <span className="absolute right-3.5 top-2.5 font-label-md text-label-md text-outline">
                      INR
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-label-sm text-label-sm text-outline">
                      Settlement destination account
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface font-mono">
                      RBI RTGS Current Account #0091-8842-MUM
                    </span>
                  </div>
                </div>

                {/* Agreed Rate Bar */}
                <div className="flex items-center justify-center my-1 relative">
                  <div className="w-full border-t border-[#D3DBD9] absolute"></div>
                  <div className="bg-surface-container-lowest px-4 py-1.5 rounded border border-[#D3DBD9] relative z-10 flex items-center gap-3">
                    <span className="font-label-sm text-label-sm text-outline">Agreed rate:</span>
                    <span className="font-amount-sm text-amount-sm text-primary font-semibold">
                      1 SGD = 63.8422 INR
                    </span>
                    <span className="font-label-sm text-label-sm text-secondary bg-secondary-container px-1.5 py-0.5 rounded font-mono">
                      +0.2 pips vs mid
                    </span>
                  </div>
                </div>

                {/* Leg B: SGD */}
                <div className="bg-surface-container-low p-4 rounded border border-[#D3DBD9] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#167C8B]"></span>
                      <span className="font-label-md text-label-md text-primary font-bold">
                        Leg B: Singapore dollars (SGD) principal
                      </span>
                    </div>
                    <span className="font-label-sm text-label-sm text-outline">
                      {direction === 'sell_sgd' ? 'Delivering leg' : 'Receiving leg'}
                    </span>
                  </div>
                  <div className="relative">
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#167C8B] rounded-l"></div>
                    <input
                      type="text"
                      value={sgdAmount}
                      onChange={(e) => setSgdAmount(e.target.value)}
                      className="w-full h-[42px] pl-4 pr-16 bg-surface-container-lowest border border-[#D3DBD9] rounded font-amount-md text-amount-md text-right text-primary focus:outline-none focus:border-primary-container tabular-nums"
                    />
                    <span className="absolute right-3.5 top-2.5 font-label-md text-label-md text-outline">
                      SGD
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-label-sm text-label-sm text-outline">
                      Settlement destination account
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface font-mono">
                      MAS MEPS+ Settlement Account #SG-2020-0012
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    onClick={() => onNavigate('desk')}
                    type="button"
                    className="px-4 py-2 border border-[#D3DBD9] rounded-[6px] text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
                  >
                    Cancel Draft
                  </button>
                  <button
                    onClick={handleStageHold}
                    disabled={submitting}
                    type="button"
                    className="px-6 py-2.5 bg-primary text-white rounded-[6px] text-xs font-bold hover:bg-primary-container transition-all shadow-sm flex items-center gap-2"
                  >
                    {submitting ? 'Staging Escrow Hold...' : 'Stage Bilateral Hold in Escrow'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Corridor Telemetry & State Machine (5 cols) */}
          <aside className="col-span-12 xl:col-span-5 flex flex-col gap-5">
            <div className="bg-surface-container-lowest rounded-xl border border-[#D3DBD9] p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
                <h3 className="font-headline-sm text-sm font-bold text-primary">
                  Corridor Liquidity Telemetry
                </h3>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold uppercase">
                  Connected
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between text-outline mb-1">
                    <span>RBI RTGS Vault Buffer</span>
                    <span className="font-bold text-primary">
                      {inrAccount ? formatMinorUnits(inrAccount.available, 'INR') : '₹ 0.00'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                    <div
                      className="bg-[#D9922B] h-full transition-all duration-500"
                      style={{ width: `${inrPct}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-outline mb-1">
                    <span>MAS MEPS+ Escrow Float</span>
                    <span className="font-bold text-primary">
                      {sgdAccount ? formatMinorUnits(sgdAccount.available, 'SGD') : 'S$ 0.00'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded overflow-hidden">
                    <div
                      className="bg-[#167C8B] h-full transition-all duration-500"
                      style={{ width: `${sgdPct}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#12263F] text-white rounded-xl p-5 shadow-md space-y-3 text-xs">
              <div className="flex items-center gap-2 text-secondary-fixed font-bold">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>Deterministic 2-Phase Protocol</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Stage hold commits funds into the private hold collection. Upon mutual hold placement, the dual-regulator settle transaction executes atomically across sovereign central bank nodes.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
