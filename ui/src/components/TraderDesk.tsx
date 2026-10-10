import React, { useState } from 'react';
import { Account, TradeComposite } from '../types';
import { formatMinorUnits } from '../api';
import { ScreenId } from './Header';

interface TraderDeskProps {
  accounts: Account[];
  trades: TradeComposite[];
  onNavigate: (screen: ScreenId) => void;
  onSelectTrade: (tradeId: string) => void;
  onQuickAction: (action: string, payload: any) => void;
  currentPort?: number;
  me?: any;
}

export const TraderDesk: React.FC<TraderDeskProps> = ({
  accounts,
  trades,
  onNavigate,
  onSelectTrade,
  onQuickAction,
  currentPort,
  me,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'settled'>('all');

  // Dynamic Current Node Identity
  const currentMsp = me?.msp || (currentPort === 3004 ? 'BankB1MSP' : 'BankA1MSP');

  // Dynamic Accounts & Float calculations
  const inrAccount = accounts.find((a) => a.ccy === 'INR');
  const sgdAccount = accounts.find((a) => a.ccy === 'SGD');

  const inrAvailBig = BigInt(inrAccount?.available || '0');
  const inrHeldBig = BigInt(inrAccount?.held || '0');
  const inrTotalBig = inrAvailBig + inrHeldBig;

  const inrAvailStr = inrAccount ? formatMinorUnits(inrAccount.available, 'INR') : '₹ 0.00';
  const inrHeldStr = inrAccount ? formatMinorUnits(inrAccount.held, 'INR') : '₹ 0.00';
  const inrTotalStr = inrAccount ? formatMinorUnits(inrTotalBig, 'INR') : '₹ 0.00';

  const inrAvailPct = inrTotalBig > 0n ? Number((inrAvailBig * 10000n) / inrTotalBig) / 100 : (inrAccount ? 100 : 0);
  const inrHeldPct = inrTotalBig > 0n ? Number((inrHeldBig * 10000n) / inrTotalBig) / 100 : 0;

  const sgdAvailBig = BigInt(sgdAccount?.available || '0');
  const sgdHeldBig = BigInt(sgdAccount?.held || '0');
  const sgdTotalBig = sgdAvailBig + sgdHeldBig;

  const sgdAvailStr = sgdAccount ? formatMinorUnits(sgdAccount.available, 'SGD') : 'S$ 0.00';
  const sgdHeldStr = sgdAccount ? formatMinorUnits(sgdAccount.held, 'SGD') : 'S$ 0.00';
  const sgdTotalStr = sgdAccount ? formatMinorUnits(sgdTotalBig, 'SGD') : 'S$ 0.00';

  const sgdAvailPct = sgdTotalBig > 0n ? Number((sgdAvailBig * 10000n) / sgdTotalBig) / 100 : (sgdAccount ? 100 : 0);
  const sgdHeldPct = sgdTotalBig > 0n ? Number((sgdHeldBig * 10000n) / sgdTotalBig) / 100 : 0;

  // Helper to extract trade amounts from trade record or local fallback
  const getAmounts = (trade: any) => {
    let amtA = trade?.amountA;
    let amtB = trade?.amountB;
    if (!amtA || !amtB) {
      try {
        const stored = localStorage.getItem(`atomic_details_${trade?.tradeId}`);
        if (stored) {
          const p = JSON.parse(stored);
          amtA = amtA || p.amountA;
          amtB = amtB || p.amountB;
        }
      } catch {}
    }
    return {
      amtA: String(amtA || '100000000'),
      amtB: String(amtB || '1600000'),
    };
  };

  // Cumulative Debited & Credited amounts across transactions for this bank & corridor
  let bankInrDebited = 0n;
  let bankInrCredited = 0n;
  let bankSgdDebited = 0n;
  let bankSgdCredited = 0n;
  let inTransitCount = 0;

  trades.forEach((t) => {
    const { amtA, amtB } = getAmounts(t.trade);
    const bigA = BigInt(amtA);
    const bigB = BigInt(amtB);

    const isSettled = t.trade?.status === 'SETTLED';
    const isInTransit = isSettled && (t.legA?.creditStatus === 'NONE' || t.legB?.creditStatus === 'NONE');
    if (isInTransit) inTransitCount++;

    // Leg A (INR)
    if (t.legA && t.legA.ccy === 'INR') {
      if (t.legA.holdStatus === 'DEBITED' && (t.legA.payer === currentMsp || !currentMsp)) {
        bankInrDebited += bigA;
      }
      if (t.legA.creditStatus === 'CREDITED' && (t.legA.payee === currentMsp || !currentMsp)) {
        bankInrCredited += bigA;
      }
    }

    // Leg B (SGD)
    if (t.legB && t.legB.ccy === 'SGD') {
      if (t.legB.holdStatus === 'DEBITED' && (t.legB.payer === currentMsp || !currentMsp)) {
        bankSgdDebited += bigB;
      }
      if (t.legB.creditStatus === 'CREDITED' && (t.legB.payee === currentMsp || !currentMsp)) {
        bankSgdCredited += bigB;
      }
    }
  });

  // Actionable items for the "Needs you" queue
  const actionableItems: {
    tradeId: string;
    title: string;
    desc: string;
    amtA: string;
    amtB: string;
    timeLeft: string;
    isUrgent: boolean;
    actionLabel: string;
  }[] = [];

  const nowSec = Math.floor(Date.now() / 1000);
  trades.forEach((t) => {
    const { amtA, amtB } = getAmounts(t.trade);
    const status = t.trade?.status;
    const isProposer = t.trade?.proposer === currentMsp;
    const isCparty = t.trade?.cparty === currentMsp;

    if (status === 'PROPOSED') {
      const secLeft = Math.max(0, Number(t.trade?.acceptBy || 0) - nowSec);
      const minLeft = Math.floor(secLeft / 60);
      actionableItems.push({
        tradeId: t.trade.tradeId,
        title: isCparty ? `Accept bilateral proposal ${t.trade.tradeId}` : `Proposer hold active on ${t.trade.tradeId}`,
        desc: `Counterparty: ${isCparty ? t.trade.proposer : t.trade.cparty} • Settlement pairing:`,
        amtA,
        amtB,
        timeLeft: secLeft > 0 ? `${String(minLeft).padStart(2, '0')}m left` : 'Expired',
        isUrgent: isCparty,
        actionLabel: isCparty ? 'Accept proposal' : 'Inspect ticket',
      });
    } else if (status === 'ACCEPTED') {
      const secLeft = Math.max(0, Number(t.trade?.cutoffAt || 0) - nowSec);
      const minLeft = Math.floor(secLeft / 60);
      actionableItems.push({
        tradeId: t.trade.tradeId,
        title: `Execute dual settle on ${t.trade.tradeId}`,
        desc: `Dual hold escrow confirmed • Awaiting dual-regulator commit:`,
        amtA,
        amtB,
        timeLeft: secLeft > 0 ? `${String(minLeft).padStart(2, '0')}m left` : 'Cutoff passed',
        isUrgent: true,
        actionLabel: 'Execute settle',
      });
    } else if (status === 'SETTLED' && (t.legA?.creditStatus === 'NONE' || t.legB?.creditStatus === 'NONE')) {
      actionableItems.push({
        tradeId: t.trade.tradeId,
        title: `Credit in-transit leg on ${t.trade.tradeId}`,
        desc: `Atomic settlement committed on-chain • Funds in transit:`,
        amtA,
        amtB,
        timeLeft: 'In transit',
        isUrgent: false,
        actionLabel: 'Credit payee',
      });
    }
  });

  // Filter trades
  const filteredTrades = trades.filter((t) => {
    if (filter === 'pending') return t.trade.status === 'PROPOSED' || t.trade.status === 'ACCEPTED';
    if (filter === 'settled') return t.trade.status === 'SETTLED';
    return true;
  });

  return (
    <div className="flex flex-col w-full">
      {/* Corridor Synchronisation Ribbon */}
      <section className="w-full bg-surface-container-lowest border-b border-[#D3DBD9] px-margin-lg py-4 select-none">
        <div className="max-w-[1580px] mx-auto flex flex-col gap-2">
          {/* Corridor Header & Overlap Badge */}
          <div className="flex items-center justify-between pb-1">
            <div className="flex items-center gap-space-md">
              <div className="flex items-center gap-2">
                <span className="font-headline-sm text-headline-sm text-primary tracking-tight">
                  Corridor operating window
                </span>
                <span className="font-body-sm text-body-sm text-outline">
                  RBI RTGS • MAS MEPS+ bilateral atomic link
                </span>
              </div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-[#D3DBD9]">
                <div className="flex items-center -space-x-1">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#D9922B] opacity-90 inline-block"></span>
                  <span className="w-3.5 h-3.5 rounded-full bg-[#167C8B] opacity-90 inline-block"></span>
                </div>
                <span className="font-label-sm text-label-sm text-primary font-medium">
                  Both open (03:30 – 11:30 UTC)
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#167C8B] animate-pulse"></span>
                <span className="font-amount-sm text-amount-sm text-primary font-semibold">06:45 UTC</span>
                <span className="font-body-sm text-body-sm text-outline">Synchronised settlement window</span>
              </div>
              <div className="h-3 w-px bg-[#D3DBD9]"></div>
              <span className="font-body-sm text-body-sm text-on-surface-variant font-medium">
                Cutoff in 04h 45m
              </span>
            </div>
          </div>

          {/* 24-Hour Horizon Visualizer */}
          <div className="relative w-full bg-[#F3F5F4] rounded-lg p-2.5 border border-[#D3DBD9]">
            {/* Hours Axis */}
            <div className="relative w-full h-4 mb-1">
              <div className="absolute inset-0 flex justify-between font-amount-sm text-[10px] text-outline tabular-nums select-none">
                <span>00:00</span>
                <span>02:00</span>
                <span>04:00</span>
                <span>06:00</span>
                <span>08:00</span>
                <span>10:00</span>
                <span>12:00</span>
                <span>14:00</span>
                <span>16:00</span>
                <span>18:00</span>
                <span>20:00</span>
                <span>22:00</span>
                <span>24:00</span>
              </div>
            </div>
            {/* Corridors Stack */}
            <div className="relative flex flex-col gap-1.5 h-14 w-full">
              {/* India / RBI Track */}
              <div className="relative h-6 w-full bg-[rgba(217,146,43,0.08)] rounded-[2px] flex items-center overflow-hidden">
                <span className="absolute left-2 z-10 font-label-sm text-label-sm text-[#8A5A0B]">
                  India (INR • RBI RTGS)
                </span>
                <div
                  className="absolute top-0 bottom-0 bg-[#D9922B] opacity-90 rounded-[2px]"
                  style={{ left: '14.58%', width: '62.5%' }}
                >
                  <div className="w-full h-full flex items-center justify-between px-2 text-[10px] text-white font-amount-sm font-medium">
                    <span>Open 03:30</span>
                    <span>Active bilateral window</span>
                    <span>Closes 18:30 UTC</span>
                  </div>
                </div>
              </div>
              {/* Singapore / MAS Track */}
              <div className="relative h-6 w-full bg-[rgba(22,124,139,0.08)] rounded-[2px] flex items-center overflow-hidden">
                <span className="absolute left-2 z-10 font-label-sm text-label-sm text-[#0F5560]">
                  Singapore (SGD • MAS MEPS+)
                </span>
                <div
                  className="absolute top-0 bottom-0 bg-[#167C8B] opacity-90 rounded-[2px]"
                  style={{ left: '2.08%', width: '45.84%' }}
                >
                  <div className="w-full h-full flex items-center justify-between px-2 text-[10px] text-white font-amount-sm font-medium">
                    <span>Open 00:30</span>
                    <span>Active bilateral window</span>
                    <span>Closes 11:30 UTC</span>
                  </div>
                </div>
              </div>
              {/* Concurrent Overlap Corridor Highlight */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 border-x-2 border-[#12263F]/40 bg-[#12263F]/[0.03]"
                style={{ left: '14.58%', width: '33.34%' }}
              >
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 bg-primary text-white text-[9px] font-label-sm rounded-[2px]">
                  Concurrent window
                </div>
              </div>
              {/* Live "Now" Vertical Marker Line */}
              <div className="absolute -top-3 bottom-0 w-[2px] bg-[#12263F] z-20" style={{ left: '28.125%' }}>
                <div className="absolute -top-4 -translate-x-1/2 flex items-center gap-1 bg-[#12263F] text-white px-1.5 py-0.5 rounded-[2px] shadow-sm whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7ED3E4]"></span>
                  <span className="font-amount-sm text-[10px] font-bold">NOW 06:45 UTC</span>
                </div>
                <div className="absolute top-7 -translate-x-1/2 w-2 h-2 rotate-45 bg-[#12263F]"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Trading Desk Workbench */}
      <div className="w-full px-margin-lg py-6">
        <div className="max-w-[1580px] mx-auto grid grid-cols-12 gap-gutter-lg">
          {/* Left Column: Open Trades & Rail Engine */}
          <section className="col-span-12 lg:col-span-8 flex flex-col gap-4">
            {/* Header & Filter Bar */}
            <div className="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="font-headline-md text-headline-md text-primary tracking-tight font-semibold">
                      Open trades
                    </h1>
                    <span className="px-2.5 py-0.5 text-xs font-amount-sm bg-surface-container text-primary font-medium rounded-full">
                      {filteredTrades.length} active in corridor
                    </span>
                  </div>
                  <p className="font-body-sm text-body-sm text-outline mt-0.5">
                    Real-time payment-versus-payment atomic escrow settlement contracts
                  </p>
                </div>
                {/* Segmented Filter Pills */}
                <div className="inline-flex bg-[#F3F5F4] p-1 rounded-md border border-[#D3DBD9]">
                  <button
                    onClick={() => setFilter('all')}
                    className={`px-3 py-1 font-label-md text-label-md rounded-[4px] transition-all ${
                      filter === 'all'
                        ? 'bg-white text-primary border border-[#D3DBD9] shadow-xs font-semibold'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                    type="button"
                  >
                    All active
                  </button>
                  <button
                    onClick={() => setFilter('pending')}
                    className={`px-3 py-1 font-label-md text-label-md rounded-[4px] transition-all ${
                      filter === 'pending'
                        ? 'bg-white text-primary border border-[#D3DBD9] shadow-xs font-semibold'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                    type="button"
                  >
                    Pending commit
                  </button>
                  <button
                    onClick={() => setFilter('settled')}
                    className={`px-3 py-1 font-label-md text-label-md rounded-[4px] transition-all ${
                      filter === 'settled'
                        ? 'bg-white text-primary border border-[#D3DBD9] shadow-xs font-semibold'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                    type="button"
                  >
                    Settled
                  </button>
                </div>
              </div>

              {/* Twin-Lane Rails Container */}
              <div className="flex flex-col border border-[#D3DBD9] rounded-lg overflow-hidden bg-white">
                {/* Table Header Legend */}
                <div className="grid grid-cols-12 items-center bg-[#F3F5F4] px-4 py-2.5 border-b border-[#D3DBD9] text-outline font-label-sm text-label-sm select-none">
                  <div className="col-span-3">Ticket & counterparty</div>
                  <div className="col-span-6 text-center flex items-center justify-center gap-2">
                    <span>Synchronised twin-lane rail</span>
                    <span className="text-[10px] text-outline-variant font-normal">• Central commit vertical</span>
                  </div>
                  <div className="col-span-3 text-right">Settlement status & action</div>
                </div>

                {/* Live Trade Rows */}
                {filteredTrades.length > 0 ? (
                  filteredTrades.map((t) => {
                    const trade = t.trade;
                    const legA = t.legA;
                    const legB = t.legB;
                    const isSettled = trade.status === 'SETTLED';
                    const isAccepted = trade.status === 'ACCEPTED';
                    const isProposed = trade.status === 'PROPOSED';

                    const { amtA, amtB } = getAmounts(trade);
                    const isInTransit = isSettled && (legA?.creditStatus === 'NONE' || legB?.creditStatus === 'NONE');
                    const isDualFinalised = isSettled && legA?.creditStatus === 'CREDITED' && legB?.creditStatus === 'CREDITED' && legA?.holdStatus === 'DEBITED' && legB?.holdStatus === 'DEBITED';

                    // Dynamic Rail Fill
                    const legACredited = legA?.creditStatus === 'CREDITED';
                    const legBCredited = legB?.creditStatus === 'CREDITED';
                    const inrFill = legACredited ? '100%' : isSettled ? '100%' : isAccepted ? '50%' : '50%';
                    const sgdFill = legBCredited ? '100%' : isSettled ? '100%' : isAccepted ? '50%' : '0%';

                    let statusDot = 'bg-[#7C8A96]';
                    let statusLabel = 'Proposed';
                    if (isDualFinalised) {
                      statusDot = 'bg-emerald-500';
                      statusLabel = 'Settled & Credited';
                    } else if (isSettled) {
                      statusDot = isInTransit ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500';
                      statusLabel = isInTransit ? 'Settled • In Transit' : 'Settled & Finalised';
                    } else if (isAccepted) {
                      statusDot = 'bg-[#D9922B]';
                      statusLabel = 'Dual Hold Escrowed';
                    } else if (isProposed) {
                      statusDot = 'bg-amber-400';
                      statusLabel = 'Awaiting Accept';
                    }

                    return (
                      <div
                        key={trade.tradeId}
                        className="grid grid-cols-12 items-center px-4 py-4 border-b border-[#D3DBD9] hover:bg-surface-bright/50 transition-colors cursor-pointer"
                        onClick={() => onSelectTrade(trade.tradeId)}
                      >
                        {/* Left Metadata */}
                        <div className="col-span-3 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-amount-md text-amount-md text-primary font-semibold">
                              {trade.tradeId}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 bg-surface-container font-label-sm text-primary rounded font-mono">
                              Spot PvP
                            </span>
                            {isInTransit && (
                              <span className="text-[9px] px-1.5 py-0.2 bg-amber-500 text-white font-bold rounded animate-pulse">
                                IN TRANSIT
                              </span>
                            )}
                          </div>
                          <div className="font-body-md text-body-md font-medium text-on-surface mt-0.5 truncate">
                            {trade.counterpartyMsp || trade.cparty || 'BankB1MSP'}
                          </div>
                          <div className="font-amount-sm text-amount-sm text-outline tabular-nums mt-0.5">
                            Rate: {trade.fxRate || '0.016000'} • {trade.reference || 'REF'}
                          </div>
                        </div>

                        {/* Central Twin-Lane Rail Component */}
                        <div className="col-span-6 px-2">
                          <div className="relative bg-surface-container-low p-2 rounded border border-[#D3DBD9]">
                            {/* Commit Vertical Axis */}
                            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-primary z-20 flex flex-col justify-between items-center py-0.5">
                              <span className="w-1.5 h-1 bg-primary"></span>
                              <span className="text-[8px] bg-primary text-white font-amount-sm px-1 py-0 rounded-[1px] leading-tight">
                                {isDualFinalised ? 'FINAL' : isInTransit ? 'TRANSIT' : isSettled ? 'SETTLED' : isAccepted ? 'COMMIT' : 'HOLD'}
                              </span>
                              <span className="w-1.5 h-1 bg-primary"></span>
                            </div>

                            {/* Upper Lane: Leg A */}
                            <div className="relative h-6 w-full bg-white border border-[#D3DBD9] rounded-[2px] mb-1 flex items-center justify-between px-2 overflow-hidden">
                              <div className="flex items-center gap-1.5 z-10">
                                <span className="font-label-sm text-[10px] text-[#8A5A0B] font-semibold">
                                  {trade.ccyA} leg
                                </span>
                                {legA?.creditStatus === 'CREDITED' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-emerald-600 text-white font-mono font-bold rounded-[2px]">
                                    CREDITED
                                  </span>
                                ) : legA?.holdStatus === 'DEBITED' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-blue-600 text-white font-mono font-bold rounded-[2px]">
                                    DEBITED
                                  </span>
                                ) : legA?.holdStatus === 'HELD' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-amber-500 text-white font-mono rounded-[2px]">
                                    HELD
                                  </span>
                                ) : null}
                              </div>
                              <div
                                className={`absolute left-0 top-0 bottom-0 transition-all duration-500 ${
                                  legACredited
                                    ? 'bg-[#D9922B]'
                                    : isSettled
                                    ? 'bg-[#D9922B]/90'
                                    : 'hatch-inr border-r-2 border-[#D9922B]'
                                }`}
                                style={{ width: inrFill }}
                              ></div>
                              <span className="font-amount-sm text-amount-sm text-[#8A5A0B] font-semibold tabular-nums z-10 ml-auto">
                                {formatMinorUnits(amtA, trade.ccyA)}
                              </span>
                            </div>

                            {/* Lower Lane: Leg B */}
                            <div className="relative h-6 w-full bg-white border border-[#D3DBD9] rounded-[2px] flex items-center justify-between px-2 overflow-hidden">
                              <div className="flex items-center gap-1.5 z-10">
                                <span className="font-label-sm text-[10px] text-[#0F5560] font-semibold">
                                  {trade.ccyB} leg
                                </span>
                                {legB?.creditStatus === 'CREDITED' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-emerald-600 text-white font-mono font-bold rounded-[2px]">
                                    CREDITED
                                  </span>
                                ) : legB?.holdStatus === 'DEBITED' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-blue-600 text-white font-mono font-bold rounded-[2px]">
                                    DEBITED
                                  </span>
                                ) : legB?.holdStatus === 'HELD' ? (
                                  <span className="text-[9px] px-1 py-0.2 bg-teal-600 text-white font-mono rounded-[2px]">
                                    HELD
                                  </span>
                                ) : null}
                              </div>
                              <div
                                className={`absolute left-0 top-0 bottom-0 transition-all duration-500 ${
                                  legBCredited
                                    ? 'bg-[#167C8B]'
                                    : isSettled
                                    ? 'bg-[#167C8B]/90'
                                    : 'hatch-sgd border-r-2 border-[#167C8B]'
                                }`}
                                style={{ width: sgdFill }}
                              ></div>
                              <span className="font-amount-sm text-amount-sm text-[#0F5560] font-semibold tabular-nums z-10 ml-auto">
                                {formatMinorUnits(amtB, trade.ccyB)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right Status & Action */}
                        <div className="col-span-3 pl-3 flex flex-col items-end gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${statusDot}`}></span>
                            <span className="font-label-md text-label-md text-primary font-medium">
                              {statusLabel}
                            </span>
                          </div>
                          <span className="font-amount-sm text-amount-sm text-outline tabular-nums">
                            {isDualFinalised ? 'Dual Cleared' : isSettled ? (isInTransit ? 'In Transit' : 'Finalised') : isAccepted ? 'Escrowed' : 'Active'}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTrade(trade.tradeId);
                            }}
                            className="mt-1 px-3 py-1 bg-white border border-primary text-primary text-xs font-label-md rounded-[6px] hover:bg-surface-container-low transition-colors"
                            type="button"
                          >
                            Inspect ticket
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-outline">
                    <span className="material-symbols-outlined text-[36px] text-outline/50 mb-2">swap_horiz</span>
                    <p className="font-headline-sm text-sm text-on-surface">No trades matching current filter</p>
                    <button
                      onClick={() => onNavigate('new-trade')}
                      className="mt-3 px-4 py-1.5 bg-primary text-white text-xs font-label-md rounded-[6px] hover:bg-primary-container"
                    >
                      + Propose New Bilateral Trade
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bilateral Contract Details Banner */}
            <div className="bg-surface-container-low border border-[#D3DBD9] rounded-[14px] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white border border-[#D3DBD9] flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[18px]">lock</span>
                </div>
                <div>
                  <div className="font-label-md text-label-md text-primary font-semibold">
                    Cryptographic atomicity guarantee
                  </div>
                  <div className="font-body-sm text-body-sm text-outline">
                    Both currency legs settle concurrently or reversibly abort. Zero Herstatt risk.
                  </div>
                </div>
              </div>
              <div className="font-amount-sm text-amount-sm text-outline tabular-nums">
                Engine latency: 18ms • SLA 99.999%
              </div>
            </div>
          </section>

          {/* Right Column: Institutional Action Queue & Liquidity */}
          <aside className="col-span-12 lg:col-span-4 flex flex-col gap-6">
            {/* Panel 1: Needs You (Action Queue) */}
            <div className="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm">
              <div className="border-b border-[#D3DBD9] pb-3 mb-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">Needs you</h2>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-amount-sm font-semibold ${
                    actionableItems.length > 0
                      ? 'bg-[#B5413A]/10 text-[#B5413A]'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}>
                    {actionableItems.length > 0 ? `${actionableItems.length} actionable` : 'All cleared'}
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-outline mt-0.5">
                  Action required before corridor cutoff
                </p>
              </div>

              <div className="flex flex-col divide-y divide-[#D3DBD9]">
                {actionableItems.length > 0 ? (
                  actionableItems.slice(0, 3).map((item, idx) => (
                    <div key={item.tradeId} className={`py-3.5 ${idx === 0 ? 'first:pt-0' : ''} ${idx === actionableItems.length - 1 ? 'last:pb-0' : ''}`}>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="font-label-md text-label-md text-primary font-medium truncate">
                          {item.title}
                        </div>
                        <span className={`font-amount-sm text-[11px] tabular-nums font-semibold shrink-0 ${
                          item.isUrgent ? 'text-[#B5413A]' : 'text-outline'
                        }`}>
                          {item.timeLeft}
                        </span>
                      </div>
                      <div className="font-body-sm text-body-sm text-outline mb-2 truncate">
                        {item.desc}
                      </div>
                      <div className="bg-[#F3F5F4] p-2 rounded border border-[#D3DBD9] flex justify-between items-center mb-3 text-xs">
                        <span className="font-amount-sm text-[#8A5A0B] font-semibold tabular-nums">
                          {formatMinorUnits(item.amtA, 'INR')}
                        </span>
                        <span className="text-outline">↔</span>
                        <span className="font-amount-sm text-[#0F5560] font-semibold tabular-nums">
                          {formatMinorUnits(item.amtB, 'SGD')}
                        </span>
                      </div>
                      <button
                        onClick={() => onSelectTrade(item.tradeId)}
                        className={`w-full py-2 font-label-md text-label-md rounded-[6px] transition-colors text-center font-medium ${
                          item.isUrgent
                            ? 'bg-primary text-white hover:bg-primary-container'
                            : 'bg-white border border-primary text-primary hover:bg-surface-container'
                        }`}
                        type="button"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-outline">
                    <span className="material-symbols-outlined text-[28px] text-emerald-600 mb-1">task_alt</span>
                    <p className="font-label-md text-xs text-primary font-semibold">Zero pending actions</p>
                    <p className="font-body-sm text-[11px] text-outline mt-0.5">
                      All bilateral tickets are dual-cleared. New proposals will queue here.
                    </p>
                    <button
                      onClick={() => onNavigate('new-trade')}
                      className="mt-3 px-3 py-1.5 bg-primary text-white text-xs font-label-md rounded-[6px] hover:bg-primary-container"
                    >
                      + Propose Bilateral Swap
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Panel 2: Liquidity Reservoirs & Escrow Float */}
            <div className="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm flex flex-col gap-5">
              <div className="border-b border-[#D3DBD9] pb-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">Liquidity</h2>
                  <span className="font-amount-sm text-amount-sm text-secondary font-medium">Live feeds</span>
                </div>
                <p className="font-body-sm text-body-sm text-outline mt-0.5">Escrow reserves & available float</p>
              </div>

              {/* INR Liquidity Breakdown */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#D9922B]"></span>
                    <span className="font-label-md text-label-md text-[#8A5A0B] font-semibold">
                      INR liquidity float
                    </span>
                  </div>
                  <span className="font-amount-sm text-amount-sm text-primary font-bold tabular-nums">
                    {inrTotalStr}
                  </span>
                </div>
                {/* Stacked Segmented Bar */}
                <div className="w-full h-3.5 bg-surface-container-high rounded-[2px] flex overflow-hidden border border-[#D3DBD9]">
                  <div
                    className="bg-[#D9922B] h-full transition-all duration-500"
                    style={{ width: `${inrAvailPct}%` }}
                    title={`Available float (${inrAvailPct.toFixed(1)}%)`}
                  ></div>
                  <div
                    className="hatch-inr-dense h-full border-l border-white/40 transition-all duration-500"
                    style={{ width: `${inrHeldPct}%` }}
                    title={`On hold (${inrHeldPct.toFixed(1)}%)`}
                  ></div>
                </div>
                {/* Tabular Metrics */}
                <div className="flex justify-between items-center text-xs font-amount-sm tabular-nums text-outline pt-0.5">
                  <span>
                    Available <strong className="text-primary font-medium">{inrAvailStr}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    On hold <strong className="text-[#8A5A0B] font-medium">{inrHeldStr}</strong>
                  </span>
                </div>
                {/* Debited & Credited Flow Indicators */}
                <div className="grid grid-cols-2 gap-2 pt-1 pb-1 px-2.5 bg-[#F8FAFA] rounded border border-[#E2E8E6] text-[11px] font-amount-sm tabular-nums">
                  <div className="flex items-center gap-1 text-[#8A5A0B]">
                    <span className="material-symbols-outlined text-[13px]">arrow_outward</span>
                    <span className="text-outline">Debited:</span>
                    <span className="font-semibold text-primary">{formatMinorUnits(bankInrDebited, 'INR')}</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-700 justify-end">
                    <span className="material-symbols-outlined text-[13px]">arrow_downward</span>
                    <span className="text-outline">Credited:</span>
                    <span className="font-semibold text-primary">{formatMinorUnits(bankInrCredited, 'INR')}</span>
                  </div>
                </div>
              </div>

              {/* SGD Liquidity Breakdown */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#167C8B]"></span>
                    <span className="font-label-md text-label-md text-[#0F5560] font-semibold">
                      SGD liquidity float
                    </span>
                  </div>
                  <span className="font-amount-sm text-amount-sm text-primary font-bold tabular-nums">
                    {sgdTotalStr}
                  </span>
                </div>
                <div className="w-full h-3.5 bg-surface-container-high rounded-[2px] flex overflow-hidden border border-[#D3DBD9]">
                  <div
                    className="bg-[#167C8B] h-full transition-all duration-500"
                    style={{ width: `${sgdAvailPct}%` }}
                    title={`Available float (${sgdAvailPct.toFixed(1)}%)`}
                  ></div>
                  <div
                    className="hatch-sgd-dense h-full border-l border-white/40 transition-all duration-500"
                    style={{ width: `${sgdHeldPct}%` }}
                    title={`On hold (${sgdHeldPct.toFixed(1)}%)`}
                  ></div>
                </div>
                <div className="flex justify-between items-center text-xs font-amount-sm tabular-nums text-outline pt-0.5">
                  <span>
                    Available <strong className="text-primary font-medium">{sgdAvailStr}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    On hold <strong className="text-[#0F5560] font-medium">{sgdHeldStr}</strong>
                  </span>
                </div>
                {/* Debited & Credited Flow Indicators */}
                <div className="grid grid-cols-2 gap-2 pt-1 pb-1 px-2.5 bg-[#F8FAFA] rounded border border-[#E2E8E6] text-[11px] font-amount-sm tabular-nums">
                  <div className="flex items-center gap-1 text-[#0F5560]">
                    <span className="material-symbols-outlined text-[13px]">arrow_outward</span>
                    <span className="text-outline">Debited:</span>
                    <span className="font-semibold text-primary">{formatMinorUnits(bankSgdDebited, 'SGD')}</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-700 justify-end">
                    <span className="material-symbols-outlined text-[13px]">arrow_downward</span>
                    <span className="text-outline">Credited:</span>
                    <span className="font-semibold text-primary">{formatMinorUnits(bankSgdCredited, 'SGD')}</span>
                  </div>
                </div>
              </div>

              {/* Corridor Buffer Health Tag */}
              <div className="p-3 bg-[#F3F5F4] rounded border border-[#D3DBD9] flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                    Corridor buffer
                  </span>
                  <span className="font-amount-sm text-amount-sm text-[#0F5560] font-semibold tabular-nums">
                    {inTransitCount > 0 ? `${inTransitCount} in-transit` : '100% atomic synchronized'}
                  </span>
                </div>
                <span className="font-body-sm text-[11px] text-outline">
                  {inTransitCount > 0
                    ? 'Dual-regulator settlement committed • Awaiting final leg credits'
                    : 'RBI-MAS atomic bridge linked • Zero settlement backlog'}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Operational Keyboard & Shortcut Footer Micro-bar */}
      <footer className="w-full border-t border-[#D3DBD9] bg-white px-margin-lg py-2.5 select-none mt-auto">
        <div className="max-w-[1580px] mx-auto flex items-center justify-between text-xs text-outline font-body-sm">
          <div className="flex items-center gap-4">
            <span>
              Session token:{' '}
              <span className="font-amount-sm text-primary font-medium tabular-nums">SEC-RBI-MAS-9941</span>
            </span>
            <span>•</span>
            <span>
              Node: <span className="text-primary font-medium">SG-MAS-PRIME-01</span>
            </span>
            <span>•</span>
            <span>
              Ledger commit block:{' '}
              <span className="font-amount-sm text-primary font-medium tabular-nums">#982,104</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-container rounded border border-[#D3DBD9] font-amount-sm text-[10px]">
                H
              </kbd>{' '}
              Place hold
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-container rounded border border-[#D3DBD9] font-amount-sm text-[10px]">
                C
              </kbd>{' '}
              Commit ticket
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface-container rounded border border-[#D3DBD9] font-amount-sm text-[10px]">
                ↑↓
              </kbd>{' '}
              Navigate rails
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
