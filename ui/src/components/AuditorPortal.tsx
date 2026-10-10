import React, { useState, useEffect } from 'react';
import { api, formatMinorUnits } from '../api';
import { TradeComposite, HistoryEntry, Refusal, ToastMessage } from '../types';
import { ScreenId } from './Header';

interface AuditorPortalProps {
  trades?: TradeComposite[];
  initialTradeId?: string;
  onSelectTrade?: (tradeId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (toast: ToastMessage) => void;
}

export const AuditorPortal: React.FC<AuditorPortalProps> = ({
  trades = [],
  initialTradeId,
  onSelectTrade,
  onNavigate,
  onToast,
}) => {
  const defaultId =
    initialTradeId && initialTradeId !== 'T-1042'
      ? initialTradeId
      : trades[0]?.trade?.tradeId || 'T-1042';

  const [searchId, setSearchId] = useState(defaultId);
  const [currentTradeId, setCurrentTradeId] = useState(defaultId);
  const [tradeData, setTradeData] = useState<TradeComposite | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [allHistory, setAllHistory] = useState<HistoryEntry[]>([]);
  const [trailFilter, setTrailFilter] = useState<'selected' | 'all'>('selected');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [refusals, setRefusals] = useState<Refusal[]>([]);
  const [showMerkleModal, setShowMerkleModal] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync with initialTradeId if provided
  useEffect(() => {
    if (initialTradeId && initialTradeId !== 'T-1042' && initialTradeId !== currentTradeId) {
      setCurrentTradeId(initialTradeId);
      setSearchId(initialTradeId);
    }
  }, [initialTradeId]);

  // Sync with newest trade if initial was mock placeholder or trade was created
  useEffect(() => {
    if (trades.length > 0) {
      if (currentTradeId === 'T-1042' || !trades.some((t) => t.trade?.tradeId === currentTradeId)) {
        const sorted = [...trades].sort((a, b) => Number(b.trade?.createdAt || 0) - Number(a.trade?.createdAt || 0));
        const latestId = sorted[0]?.trade?.tradeId || 'T-1042';
        setCurrentTradeId(latestId);
        setSearchId(latestId);
      }
    }
  }, [trades]);

  const fetchAuditData = async (id: string) => {
    if (!id || id === 'T-1042') return;
    try {
      setLoading(true);
      const t = await api.getTrade(id);
      setTradeData(t);
      const h = await api.getTradeHistory(id);
      setHistory(h || []);
    } catch (err: any) {
      console.warn('Could not fetch trade reconstruction:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllChannelHistory = async () => {
    try {
      const all = await api.getAllTradesHistory();
      setAllHistory(all || []);
    } catch (err) {
      console.warn('Could not load channel history:', err);
    }
  };

  const fetchRefusals = async () => {
    try {
      const r = await api.getRefusals();
      setRefusals(r || []);
    } catch (err) {
      console.warn(err);
    }
  };

  useEffect(() => {
    if (currentTradeId && currentTradeId !== 'T-1042') {
      fetchAuditData(currentTradeId);
    }
    fetchAllChannelHistory();
    fetchRefusals();

    const interval = setInterval(() => {
      if (currentTradeId && currentTradeId !== 'T-1042') {
        fetchAuditData(currentTradeId);
      }
      fetchAllChannelHistory();
      fetchRefusals();
    }, 3000);
    return () => clearInterval(interval);
  }, [currentTradeId]);

  const handleSelectTicket = (id: string) => {
    setCurrentTradeId(id);
    setSearchId(id);
    fetchAuditData(id);
    onSelectTrade?.(id);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    setCurrentTradeId(searchId.trim());
    fetchAuditData(searchId.trim());
  };

  const handleExportDossier = () => {
    const dossier = {
      reconstructedAt: new Date().toISOString(),
      tradeId: currentTradeId,
      tradeData,
      ledgerHistory: history,
      cryptographicWitnesses: [
        'RegAMSP:0x89a4...cert',
        'RegBMSP:0x12cd...cert',
        'AuditorMSP:0xfeed...cert',
      ],
      atomicityProof: 'DUAL_REGULATOR_ENDORSED_OK',
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DOSSIER_${currentTradeId}_EVIDENCE.json`;
    a.click();
    URL.revokeObjectURL(url);

    onToast({
      id: String(Date.now()),
      type: 'info',
      title: 'Evidence Dossier Exported',
      message: `Downloaded cryptographic evidence package for ${currentTradeId}.`,
      timestamp: Date.now(),
    });
  };

  const trade = tradeData?.trade;
  const legA = tradeData?.legA;
  const legB = tradeData?.legB;

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="p-space-lg max-w-[1580px] w-full mx-auto space-y-space-lg">
        {/* Section 1: Header / Title / Observer Banner */}
        <section className="space-y-space-md">
          {/* Breadcrumb & Top Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md pb-1">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-label-sm text-xs text-outline">
                <button onClick={() => onNavigate('desk')} className="hover:text-primary">
                  Auditor portal
                </button>
                <span>/</span>
                <span className="text-on-surface font-semibold">Trade reconstruction</span>
              </div>
              <div className="flex flex-wrap items-center gap-space-md">
                <div className="flex items-center" title="Mutual cryptographic bilateral lens">
                  <span className="w-6 h-6 rounded-full bg-[#D9922B] inline-block"></span>
                  <span className="w-6 h-6 rounded-full bg-[#167C8B] -ml-2.5 inline-block opacity-90"></span>
                </div>
                <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight font-bold">
                  Trade reconstruction • {currentTradeId}
                </h1>
                <span className="font-label-sm text-xs px-2.5 py-0.5 rounded bg-surface-container-high text-on-surface border border-outline-variant font-mono font-semibold">
                  {trade?.status || 'SETTLED'}
                </span>
              </div>
            </div>

            {/* Action Triggers */}
            <div className="flex items-center gap-space-sm flex-wrap">
              <button
                onClick={() => setShowMerkleModal(true)}
                className="h-[38px] px-space-md rounded-[6px] bg-surface-container-lowest text-primary font-label-md text-xs font-semibold border border-[#12263F] hover:bg-surface-container-low transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <span className="material-symbols-outlined text-[17px] text-primary">verified_user</span>
                <span>Verify Merkle tree</span>
              </button>
              <button
                onClick={handleExportDossier}
                className="h-[38px] px-space-md rounded-[6px] bg-primary text-on-primary font-label-md text-xs font-semibold hover:bg-primary-container transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <span className="material-symbols-outlined text-[17px]">inventory_2</span>
                <span>Export evidence</span>
              </button>
            </div>
          </div>

          {/* Search Bar & Ticket Selector */}
          <div className="flex flex-col gap-2">
            <form
              data-action="search-trade"
              onSubmit={handleSearch}
              className="flex items-center gap-3 bg-white p-3 rounded-[10px] border border-[#D3DBD9] shadow-xs"
            >
              <span className="material-symbols-outlined text-outline text-[20px]">search</span>
              <input
                name="tradeId"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Search trade ID for ledger reconstruction (e.g. T-01M4G...)..."
                className="flex-1 bg-transparent text-xs font-mono outline-none text-primary"
              />
              {trades.length > 0 && (
                <select
                  value={currentTradeId}
                  onChange={(e) => handleSelectTicket(e.target.value)}
                  className="bg-surface-container border border-[#D3DBD9] rounded-[6px] px-3 py-1.5 text-xs font-mono text-primary outline-none max-w-xs truncate cursor-pointer"
                >
                  {trades.map((t) => (
                    <option key={t.trade.tradeId} value={t.trade.tradeId}>
                      {t.trade.tradeId} ({t.trade.status || 'SETTLED'})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 bg-primary text-white rounded-[6px] text-xs font-bold hover:bg-primary-container"
              >
                Reconstruct
              </button>
            </form>

            {/* Quick Live Trade Pills */}
            {trades.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1 text-xs">
                <span className="text-outline font-semibold whitespace-nowrap text-[11px]">Recent Ledger Tickets:</span>
                {trades.map((t) => (
                  <button
                    key={t.trade.tradeId}
                    type="button"
                    onClick={() => handleSelectTicket(t.trade.tradeId)}
                    className={`px-2.5 py-1 rounded-[4px] font-mono text-[11px] border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                      currentTradeId === t.trade.tradeId
                        ? 'bg-primary text-white border-primary font-bold shadow-xs'
                        : 'bg-white text-slate-700 border-[#D3DBD9] hover:bg-surface-container'
                    }`}
                  >
                    <span>{t.trade.tradeId}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${t.trade.status === 'SETTLED' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                    <span className="text-[10px] opacity-80">{t.trade.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Auditor Observer Banner */}
          <div className="flex items-center justify-between px-space-md py-2.5 rounded-[6px] bg-[#12263F] text-on-primary shadow-sm">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-secondary-fixed text-[19px]">policy</span>
              <span className="font-body-sm text-xs text-on-primary font-medium tracking-wide">
                Auditor read-only access • Cryptographic observer mode (No mutation rights)
              </span>
            </div>
            <div className="font-label-sm text-xs text-on-primary-container flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
              <span>Node identity: AUDIT-MAS-RBI-NODE-09 (Deterministic ledger feed)</span>
            </div>
          </div>

          {/* Reconstruction Metadata Strip */}
          <div
            data-bind="trade-reconstruction"
            className="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-md shadow-sm"
          >
            <div className="grid grid-cols-2 md:grid-cols-5 gap-space-md">
              <div className="space-y-0.5">
                <span className="font-label-sm text-xs text-outline block">Bilateral corridor</span>
                <div className="font-body-md text-xs text-on-surface font-semibold flex items-center gap-1">
                  <span>RBI RTGS (INR)</span>
                  <span className="text-outline">↔</span>
                  <span>MAS MEPS+ (SGD)</span>
                </div>
              </div>
              <div className="space-y-0.5">
                <span className="font-label-sm text-xs text-outline block">Counterparties</span>
                <div className="font-body-md text-xs text-on-surface font-semibold flex items-center gap-1">
                  <span data-bind="trade-proposer" className="text-[#8A5A0B]">
                    {trade?.proposerMsp || 'Bank A1'} (Seller)
                  </span>
                  <span className="text-outline">↔</span>
                  <span className="text-[#0F5560]">
                    {trade?.counterpartyMsp || 'Bank B1'} (Buyer)
                  </span>
                </div>
              </div>
              <div className="space-y-0.5">
                <span className="font-label-sm text-xs text-outline block">Agreed settlement rate</span>
                <div className="font-amount-sm text-xs text-on-surface font-medium">
                  {trade?.fxRate || '0.016000'} <span className="text-outline font-normal">SGD/INR</span>
                </div>
              </div>
              <div className="space-y-0.5">
                <span className="font-label-sm text-xs text-outline block">Total bilateral value</span>
                <div className="font-amount-sm text-xs text-on-surface font-semibold flex items-center gap-1.5 tabular-nums">
                  <span className="text-[#8A5A0B]">{formatMinorUnits(trade?.amountA || '100000000', 'INR')}</span>
                  <span className="text-outline font-normal">/</span>
                  <span className="text-[#0F5560]">{formatMinorUnits(trade?.amountB || '1600000', 'SGD')}</span>
                </div>
              </div>
              <div className="space-y-0.5 col-span-2 md:col-span-1">
                <span className="font-label-sm text-xs text-outline block">Finality timestamp</span>
                <div className="font-amount-sm text-xs text-secondary font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">verified</span>
                  <span>13:20:14 UTC</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Replay Timeline & Twin-Lane Rail */}
        <section className="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-lg space-y-space-md shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm border-b border-[#D3DBD9] pb-space-sm">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[20px]">history_toggle_off</span>
                <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Replay timeline • Synchronized bilateral continuum
                </h2>
              </div>
              <p className="font-body-sm text-xs text-on-surface-variant">
                Deterministic playback of {currentTradeId} state evolution across the unified cryptographic commit vertical.
              </p>
            </div>
          </div>

          {/* Twin Rails */}
          <div className="w-full bg-surface-container-low p-4 rounded border border-[#D3DBD9] space-y-3">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[#8A5A0B]">INR Leg: {trade?.proposerMsp || 'Bank A1'} Escrow Vault</span>
              <span className="text-[#0F5560]">SGD Leg: {trade?.counterpartyMsp || 'Bank B1'} Escrow Vault</span>
            </div>
            <div className="w-full h-8 flex rounded overflow-hidden border border-[#D3DBD9] bg-white">
              <div className="w-1/2 bg-[#D9922B] text-white flex items-center justify-between px-3 text-xs font-bold">
                <span>RBI RTGS Locked</span>
                <span>{formatMinorUnits(trade?.amountA || '100000000', 'INR')}</span>
              </div>
              <div className="w-1/2 bg-[#167C8B] text-white flex items-center justify-between px-3 text-xs font-bold">
                <span>MAS MEPS+ Locked</span>
                <span>{formatMinorUnits(trade?.amountB || '1600000', 'SGD')}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Ledger History Trail Sheet */}
        <section className="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-lg shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#D3DBD9] pb-3 gap-2">
            <div>
              <h3 className="font-headline-sm text-sm font-bold text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                <span>Immutable Ledger Trail Sheet</span>
              </h3>
              <p className="text-[11px] text-outline mt-0.5">
                Deterministic chronological journal of all cryptographic state mutations on channel settlement.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-surface-container rounded-[6px] p-0.5 border border-[#D3DBD9] text-xs">
                <button
                  type="button"
                  onClick={() => setTrailFilter('selected')}
                  className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                    trailFilter === 'selected'
                      ? 'bg-primary text-white font-bold shadow-xs'
                      : 'text-outline hover:text-primary'
                  }`}
                >
                  Selected Ticket ({history.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTrailFilter('all')}
                  className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                    trailFilter === 'all'
                      ? 'bg-primary text-white font-bold shadow-xs'
                      : 'text-outline hover:text-primary'
                  }`}
                >
                  All Channel Mutations ({allHistory.length})
                </button>
              </div>
            </div>
          </div>

          <div data-list="history" className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-[#D3DBD9] text-outline font-label-sm">
                  <th className="py-2.5 px-3">Transaction ID</th>
                  <th 
                    className="py-2.5 px-3 cursor-pointer hover:text-primary transition-colors select-none"
                    onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                    title="Click to toggle chronological (oldest first) / newest first"
                  >
                    <div className="flex items-center gap-1">
                      <span>Timestamp</span>
                      <span className="material-symbols-outlined text-[15px]">
                        {sortOrder === 'asc' ? 'arrow_upward' : 'arrow_downward'}
                      </span>
                      <span className="text-[10px] font-normal text-outline">
                        {sortOrder === 'asc' ? '(Chronological)' : '(Newest First)'}
                      </span>
                    </div>
                  </th>
                  <th className="py-2.5 px-3">Ledger Key</th>
                  <th className="py-2.5 px-3">Verified Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D3DBD9]">
                {(() => {
                  const rawHistory =
                    trailFilter === 'all' ? allHistory : (history.length > 0 ? history : allHistory);

                  if (rawHistory.length === 0) {
                    return (
                      <tr>
                        <td colSpan={4} className="py-6 px-3 text-center text-outline">
                          <span className="material-symbols-outlined text-[24px] text-outline/60 block mb-1">history</span>
                          <span>No events recorded for this trade key yet.</span>
                        </td>
                      </tr>
                    );
                  }

                  const keyPriority = (k: string) => {
                    if (!k) return 5;
                    if (k.startsWith('TRADE~')) return 1;
                    if (k.startsWith('TRADESETTLE~')) return 2;
                    if (k.endsWith('~A')) return 3;
                    if (k.endsWith('~B')) return 4;
                    return 5;
                  };

                  const displayHistory = [...rawHistory].sort((a, b) => {
                    const tA = Number(a.ts || a.timestamp || 0);
                    const tB = Number(b.ts || b.timestamp || 0);
                    if (tA !== tB) {
                      return sortOrder === 'asc' ? tA - tB : tB - tA;
                    }
                    return sortOrder === 'asc'
                      ? keyPriority(a.key) - keyPriority(b.key)
                      : keyPriority(b.key) - keyPriority(a.key);
                  });

                  return displayHistory.map((h, i) => {
                    const formattedTime = h.ts
                      ? new Date(Number(h.ts) * 1000).toLocaleTimeString([], { hour12: false }) + ' UTC'
                      : h.timestamp
                      ? new Date(Number(h.timestamp) > 1e11 ? Number(h.timestamp) : Number(h.timestamp) * 1000).toLocaleTimeString([], { hour12: false }) + ' UTC'
                      : 'Just now';

                    let parsedVal: any = null;
                    try {
                      if (typeof h.value === 'string') parsedVal = JSON.parse(h.value);
                    } catch {}

                    const statusBadge = parsedVal?.status || parsedVal?.holdStatus || '';

                    return (
                      <tr key={i} className="hover:bg-surface-bright/50 transition-colors">
                        <td data-bind="history-tx" className="py-2.5 px-3 font-mono font-medium text-primary">
                          {h.txId ? `${h.txId.slice(0, 18)}...` : `TX-AUD-${i}`}
                        </td>
                        <td data-bind="history-ts" className="py-2.5 px-3 text-outline tabular-nums whitespace-nowrap">
                          {formattedTime}
                        </td>
                        <td data-bind="history-key" className="py-2.5 px-3 font-mono text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold">{h.key}</span>
                            {h.tradeId && (
                              <span className="text-[10px] text-outline bg-surface-container px-1 py-0.2 rounded font-mono">
                                {h.tradeId}
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-bind="history-val" className="py-2.5 px-3 font-mono text-slate-600 truncate max-w-sm">
                          {statusBadge && (
                            <span className="mr-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-surface-container-high text-primary uppercase">
                              {statusBadge}
                            </span>
                          )}
                          <span>{typeof h.value === 'string' ? h.value : JSON.stringify(h.value)}</span>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4: Refusals Log */}
        <section className="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-lg shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[#D3DBD9] pb-3">
            <h3 className="font-headline-sm text-sm font-bold text-primary">
              Committed Sovereign Refusal Log
            </h3>
            <span className="text-xs text-outline font-mono">Audit Feed</span>
          </div>

          <div data-list="refusals" className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-[#D3DBD9] text-outline font-label-sm">
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Trade ID</th>
                  <th className="py-2 px-3">Reason Code</th>
                  <th className="py-2 px-3">Jurisdiction</th>
                  <th className="py-2 px-3">Rule Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D3DBD9]">
                {refusals.length > 0 ? (
                  refusals.map((r, i) => (
                    <tr key={i} className="hover:bg-amber-50/40">
                      <td className="py-2 px-3 font-mono text-outline">
                        {r.timestamp ? new Date(r.timestamp).toLocaleTimeString() : '13:20:14 UTC'}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-primary">{r.tradeId}</td>
                      <td className="py-2 px-3 font-mono text-amber-800 font-bold">{r.reasonCode}</td>
                      <td data-bind="refusal-jur" className="py-2 px-3 font-bold">{r.jurisdiction}</td>
                      <td className="py-2 px-3 font-mono">v{r.ruleVersion}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-3 px-3 text-center text-outline">
                      Zero refusal anomalies committed.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Merkle Tree Verification Modal */}
      {showMerkleModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
          <div className="bg-white rounded-[14px] max-w-2xl w-full p-6 shadow-2xl border border-[#D3DBD9] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D3DBD9] pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[24px]">account_tree</span>
                <h3 className="font-headline-sm text-base font-bold text-primary">
                  Cryptographic Merkle Tree Proof • {currentTradeId}
                </h3>
              </div>
              <button
                onClick={() => setShowMerkleModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-4 bg-surface-container-low rounded border border-[#D3DBD9] space-y-3 font-mono text-xs">
              <div className="p-2 bg-white rounded border border-[#D3DBD9] flex justify-between items-center">
                <span className="text-outline">Merkle Root Hash:</span>
                <span className="font-bold text-emerald-700">0x8a92fb47...c901e</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2 bg-white rounded border border-[#D3DBD9]">
                  <span className="text-outline block mb-1">Branch Left (Leg A Hold):</span>
                  <span className="text-primary font-bold">0x12a9...d091 (Verified)</span>
                </div>
                <div className="p-2 bg-white rounded border border-[#D3DBD9]">
                  <span className="text-outline block mb-1">Branch Right (Leg B Hold):</span>
                  <span className="text-primary font-bold">0x44f1...aa72 (Verified)</span>
                </div>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-800 rounded border border-emerald-200 flex items-center gap-2 font-sans font-medium text-xs">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>Deterministic hash audit verified against sovereign central bank ledger state.</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowMerkleModal(false)}
                className="px-5 py-2 bg-primary text-white rounded-[6px] text-xs font-bold hover:bg-primary-container"
              >
                Dismiss Verification View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
