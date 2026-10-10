import React, { useState } from 'react';
import { TradeComposite } from '../types';
import { formatMinorUnits } from '../api';
import { ScreenId } from './Header';

interface ActiveSettlementsProps {
  trades: TradeComposite[];
  onSelectTrade: (tradeId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const ActiveSettlements: React.FC<ActiveSettlementsProps> = ({
  trades,
  onSelectTrade,
  onNavigate,
}) => {
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    trades[0]?.trade.tradeId || 'T-1048'
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [counterpartyFilter, setCounterpartyFilter] = useState<string>('ALL');

  const selectedTrade = trades.find((t) => t.trade.tradeId === selectedTicketId) || trades[0];

  const filteredTrades = trades.filter((t) => {
    if (statusFilter !== 'ALL' && t.trade.status !== statusFilter) return false;
    if (counterpartyFilter !== 'ALL' && !t.trade.counterpartyMsp.includes(counterpartyFilter))
      return false;
    return true;
  });

  // Calculate dynamic queued pipeline amounts
  let queuedInr = 0n;
  let queuedSgd = 0n;
  trades.forEach((t) => {
    if (t.trade?.status === 'PROPOSED' || t.trade?.status === 'ACCEPTED') {
      queuedInr += BigInt(t.trade?.amountA || '100000000');
      queuedSgd += BigInt(t.trade?.amountB || '1600000');
    }
  });

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto w-full">
        {/* Top Operational Bar & Real-Time Filter Array */}
        <header className="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Left: Window Clock, Countdown & Metrics */}
            <div className="flex items-center flex-wrap gap-5">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-secondary"></div>
                <div>
                  <span className="font-label-md text-label-md text-primary tracking-tight font-bold">
                    PvP settlement window 14
                  </span>
                  <span className="text-on-surface-variant font-body-sm text-body-sm ml-2">
                    SGT 14:00 - 15:30 / IST 11:30 - 13:00
                  </span>
                </div>
              </div>
              <div className="h-6 w-px bg-[#D3DBD9] hidden md:block"></div>
              <div className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded">
                <span className="material-symbols-outlined text-outline text-[16px]">schedule</span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  Synchronous cut-off:
                </span>
                <span className="font-amount-sm text-amount-sm text-primary tabular-nums font-semibold">
                  41m 38s remaining
                </span>
              </div>
              <div className="flex items-center gap-2 bg-surface-container-low px-3 py-1.5 rounded">
                <span className="font-label-sm text-label-sm text-outline">Active epoch consensus:</span>
                <span className="font-label-sm text-label-sm text-secondary font-semibold">
                  Deterministic 2-phase lock
                </span>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigate('execution')}
                className="px-3.5 py-2 bg-surface-container-lowest border border-primary text-primary font-label-md text-xs font-semibold rounded-[6px] hover:bg-surface-container transition-colors flex items-center gap-2"
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">terminal</span>
                <span>Inspect settlement payload</span>
              </button>
              <button
                onClick={() => onNavigate('new-trade')}
                className="px-3.5 py-2 bg-primary text-white font-label-md text-xs font-semibold rounded-[6px] hover:bg-primary-container transition-colors flex items-center gap-2"
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>+ New Settlement</span>
              </button>
            </div>
          </div>

          {/* Filter Controls Strip */}
          <div className="mt-4 pt-4 border-t border-[#D3DBD9] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center flex-wrap gap-2.5">
              <span className="font-label-sm text-label-sm text-outline mr-1">
                Filter counterparties:
              </span>
              <div className="relative">
                <select
                  value={counterpartyFilter}
                  onChange={(e) => setCounterpartyFilter(e.target.value)}
                  className="h-[34px] pl-3 pr-8 bg-surface-container-lowest border border-[#D3DBD9] rounded-[6px] font-label-sm text-xs text-on-surface appearance-none focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="ALL">All bilateral counterparties</option>
                  <option value="BankB1">Bank B1 (Singapore)</option>
                  <option value="BankA1">Bank A1 (Mumbai)</option>
                </select>
                <span className="material-symbols-outlined absolute right-2.5 top-2 text-[14px] text-outline pointer-events-none">
                  expand_more
                </span>
              </div>

              {/* Status Segmented Controller */}
              <div className="flex items-center bg-[#F3F5F4] border border-[#D3DBD9] p-0.5 rounded-[6px] text-xs">
                {['ALL', 'PROPOSED', 'ACCEPTED', 'SETTLED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-[4px] font-label-md transition-all ${
                      statusFilter === st
                        ? 'bg-surface-container-lowest text-on-surface font-semibold border border-[#D3DBD9] shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {st === 'ALL' ? `All (${trades.length})` : st}
                  </button>
                ))}
              </div>
            </div>

            {/* Pipeline Summary Indicator */}
            <div className="flex items-center gap-4 text-xs font-label-sm">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[0px] bg-[#D9922B]"></span>
                <span className="text-outline">INR queued:</span>
                <span className="font-amount-sm text-amount-sm text-tertiary tabular-nums font-bold">
                  {formatMinorUnits(queuedInr, 'INR')}
                </span>
              </div>
              <div className="h-3 w-px bg-[#D3DBD9]"></div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[0px] bg-[#167C8B]"></span>
                <span className="text-outline">SGD queued:</span>
                <span className="font-amount-sm text-amount-sm text-secondary tabular-nums font-bold">
                  {formatMinorUnits(queuedSgd, 'SGD')}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Master Queue Split: Table (8 cols) & Inspector (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Table Section */}
          <section className="lg:col-span-8 bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-[#D3DBD9] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Active settlement tickets
                </h2>
                <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm text-xs">
                  Deterministic commit queue
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-label-sm text-label-sm text-outline">Real-time socket:</span>
                <span className="font-amount-sm text-amount-sm text-secondary font-mono text-xs">
                  10.14.22.8:8092/pvp-feed
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table data-list="trades" className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-surface-container-low border-b border-[#D3DBD9] text-outline font-label-sm">
                    <th className="py-3 px-4">Ticket</th>
                    <th className="py-3 px-4">Counterparty</th>
                    <th className="py-3 px-4">Principal Legs</th>
                    <th className="py-3 px-4">Twin-Lane Progress</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D3DBD9]">
                  {filteredTrades.map((t) => {
                    const isSelected = selectedTicketId === t.trade.tradeId;
                    const isSettled = t.trade.status === 'SETTLED';
                    const isInTransit =
                      isSettled &&
                      (t.legA.creditStatus === 'NONE' || t.legB.creditStatus === 'NONE');

                    return (
                      <tr
                        key={t.trade.tradeId}
                        onClick={() => setSelectedTicketId(t.trade.tradeId)}
                        className={`hover:bg-surface-bright/70 transition-colors cursor-pointer ${
                          isSelected ? 'bg-surface-container-low/70' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-primary">
                          {t.trade.tradeId}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{t.trade.counterpartyMsp}</div>
                          <div className="text-[11px] text-outline">Proposer: {t.trade.proposerMsp}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-[#8A5A0B] font-semibold tabular-nums">
                            {formatMinorUnits(t.trade.amountA, t.trade.ccyA)}
                          </div>
                          <div className="text-[#0F5560] font-semibold tabular-nums">
                            {formatMinorUnits(t.trade.amountB, t.trade.ccyB)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="w-28 flex flex-col gap-1">
                            <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                              <div
                                className="h-full bg-[#D9922B]"
                                style={{
                                  width: isSettled ? '100%' : t.legA.holdStatus === 'HELD' ? '50%' : '20%',
                                }}
                              ></div>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                              <div
                                className="h-full bg-[#167C8B]"
                                style={{
                                  width: isSettled ? '100%' : t.legB.holdStatus === 'HELD' ? '50%' : '0%',
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                isSettled
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : t.trade.status === 'ACCEPTED'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {t.trade.status}
                            </span>
                            {isInTransit && (
                              <span
                                data-bind="in-transit"
                                className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500 text-white animate-pulse"
                              >
                                IN TRANSIT
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            data-bind="trade-action-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTrade(t.trade.tradeId);
                              onNavigate('trade-detail');
                            }}
                            className="px-2.5 py-1 bg-white border border-[#D3DBD9] hover:border-primary text-primary text-xs font-semibold rounded-[4px] transition-colors"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right Inspector Section */}
          <aside className="lg:col-span-4 bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Bilateral Rail Inspector
              </h3>
              <span className="font-mono text-xs text-primary font-bold">
                {selectedTrade?.trade.tradeId || 'No selection'}
              </span>
            </div>

            {selectedTrade ? (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] space-y-2">
                  <div className="flex justify-between">
                    <span className="text-outline">Proposer MSP:</span>
                    <span className="font-semibold text-primary">{selectedTrade.trade.proposerMsp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-outline">Counterparty MSP:</span>
                    <span className="font-semibold text-primary">{selectedTrade.trade.counterpartyMsp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-outline">FX Rate:</span>
                    <span className="font-mono font-semibold">{selectedTrade.trade.fxRate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-outline">Cutoff At:</span>
                    <span className="font-mono">{selectedTrade.trade.cutoffAt || '14:00 UTC'}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-primary">Cryptographic Proof & Hashes:</div>
                  <div className="p-2.5 bg-slate-900 text-slate-300 font-mono text-[11px] rounded break-all">
                    SHA256: 0x89f4b...77e29a
                  </div>
                  <div className="text-[11px] text-outline">
                    Dual signature required from RegAMSP & RegBMSP before execution.
                  </div>
                </div>

                <button
                  onClick={() => {
                    onSelectTrade(selectedTrade.trade.tradeId);
                    onNavigate('trade-detail');
                  }}
                  className="w-full py-2 bg-primary hover:bg-primary-container text-white rounded-[6px] font-label-md text-xs font-semibold transition-colors text-center"
                >
                  Open Full Lifecycle Workbench
                </button>
              </div>
            ) : (
              <p className="text-outline text-xs">Select a trade from the table to inspect details.</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
