import React, { useState, useEffect } from 'react';
import { api, formatMinorUnits } from '../api';
import { TradeComposite, HistoryEntry, ToastMessage, MeResponse } from '../types';
import { ScreenId } from './Header';

interface TradeDetailProps {
  tradeId: string;
  trades?: TradeComposite[];
  onSelectTrade?: (tradeId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (toast: ToastMessage) => void;
  onRefreshTrades: () => void;
  currentPort?: number;
  me?: MeResponse | null;
  onSwitchNode?: (port: number) => void;
}

export const TradeDetail: React.FC<TradeDetailProps> = ({
  tradeId,
  trades = [],
  onSelectTrade,
  onNavigate,
  onToast,
  onRefreshTrades,
  currentPort,
  me,
  onSwitchNode,
}) => {
  const sortedTrades = [...trades].sort((a, b) => Number(b.trade?.createdAt || 0) - Number(a.trade?.createdAt || 0));
  const activeTradeId =
    tradeId && tradeId !== 'T-1042'
      ? tradeId
      : sortedTrades[0]?.trade?.tradeId || tradeId || 'T-1042';

  const [tradeData, setTradeData] = useState<TradeComposite | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [allHistory, setAllHistory] = useState<HistoryEntry[]>([]);
  const [trailFilter, setTrailFilter] = useState<'selected' | 'all'>('selected');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(false);
  const [acceptDetails, setAcceptDetails] = useState('');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const fetchTrade = async () => {
    if (!activeTradeId || activeTradeId === 'T-1042') return;
    try {
      setLoading(true);
      const data = await api.getTrade(activeTradeId);
      setTradeData(data);
      const hist = await api.getTradeHistory(activeTradeId);
      setHistory(hist || []);
      const allHist = await api.getAllTradesHistory();
      setAllHistory(allHist || []);
    } catch (err: any) {
      console.warn('Could not load trade details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrade();
    const interval = setInterval(fetchTrade, 3000);
    return () => clearInterval(interval);
  }, [activeTradeId]);

  // Auto-populate bilateral agreement details from localStorage if available
  useEffect(() => {
    if (activeTradeId && activeTradeId !== 'T-1042') {
      const saved = localStorage.getItem('atomic_details_' + activeTradeId);
      if (saved) {
        setAcceptDetails(saved);
      } else {
        const latest = localStorage.getItem('atomic_latest_details');
        if (latest) {
          try {
            const parsed = JSON.parse(latest);
            if (parsed.tradeId === activeTradeId) {
              setAcceptDetails(latest);
            }
          } catch {}
        }
      }
    }
  }, [activeTradeId]);

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setAcceptDetails(text);
    } catch (err) {
      console.warn('Clipboard read failed:', err);
    }
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();

    const targetAcceptPort = (trade?.cparty === 'BankB1MSP' || !trade?.cparty) ? 3004 : 3003;
    const counterpartyLabel = trade?.cparty === 'BankB1MSP' ? 'Bank B1 (:3004)' : 'Bank A1 (:3003)';

    // Verify caller node authorization
    if (me?.msp && trade?.cparty && me.msp !== trade.cparty) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Action Requires Counterparty Node',
        message: `Current node is ${me.org || me.msp} (Proposer). Only counterparty ${trade.cparty} can accept this trade. Switching node to ${counterpartyLabel}...`,
        timestamp: Date.now(),
      });
      if (onSwitchNode) {
        onSwitchNode(targetAcceptPort);
      }
      return;
    }

    if (!acceptDetails.trim()) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Missing Trade Agreement',
        message: 'Please paste the bilateral details JSON from the proposer.',
        timestamp: Date.now(),
      });
      return;
    }

    let parsed: any;
    try {
      parsed = JSON.parse(acceptDetails);
    } catch {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Invalid JSON',
        message: 'The pasted trade details must be valid JSON.',
        timestamp: Date.now(),
      });
      return;
    }

    setActionInProgress('accept');
    try {
      // Ensure API operator matches the current connected node
      const currentOp = api.getOperator();
      if (!currentOp || (me?.identities && !me.identities.includes(currentOp))) {
        const safeOp = me?.default || me?.identities?.[0] || (currentPort === 3004 ? 'b1-trader' : 'a1-trader');
        api.setOperator(safeOp);
      }

      const res = await api.acceptTrade(activeTradeId, parsed);
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Bilateral Trade Accepted',
        message: 'Counterparty hold placed successfully in private data collection.',
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchTrade();
      onRefreshTrades();
    } catch (err: any) {
      if (err.data && err.data.status === 'REFUSED') {
        onToast({
          id: String(Date.now()),
          type: 'refused',
          title: 'Accept Refused',
          message: 'The acceptance violated policy rules.',
          reasonCode: err.data.reasonCode,
          ruleVersion: err.data.ruleVersion,
          timestamp: Date.now(),
        });
      } else {
        const errorMsg = err.message || '';
        if (errorMsg.includes('not trade counterparty') || errorMsg.includes('Node Mismatch')) {
          onToast({
            id: String(Date.now()),
            type: 'error',
            title: 'Accept Failed — Wrong Node',
            message: `Current node is not counterparty ${trade?.cparty || 'BankB1MSP'}. Please switch to ${counterpartyLabel}.`,
            timestamp: Date.now(),
          });
        } else {
          onToast({
            id: String(Date.now()),
            type: 'error',
            title: 'Accept Failed',
            message: errorMsg,
            timestamp: Date.now(),
          });
        }
      }
    } finally {
      setActionInProgress(null);
    }
  };

  const handleSettle = async () => {
    setActionInProgress('settle');
    try {
      const currentOp = api.getOperator();
      if (!currentOp || (me?.identities && !me.identities.includes(currentOp))) {
        const safeOp = me?.default || me?.identities?.[0] || (currentPort === 3004 ? 'b1-trader' : 'a1-trader');
        api.setOperator(safeOp);
      }
      const res = await api.settleTrade(activeTradeId);
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Atomic Settlement Committed',
        message: 'Dual-regulator endorsed settlement committed to ledger.',
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchTrade();
      onRefreshTrades();
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Settle Failed',
        message: err.message,
        timestamp: Date.now(),
      });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleLegAction = async (leg: 'A' | 'B', action: 'debit' | 'credit' | 'return') => {
    const key = `${action}-${leg.toLowerCase()}`;
    setActionInProgress(key);
    try {
      const currentOp = api.getOperator();
      if (!currentOp || (me?.identities && !me.identities.includes(currentOp))) {
        const safeOp = me?.default || me?.identities?.[0] || (currentPort === 3004 ? 'b1-trader' : 'a1-trader');
        api.setOperator(safeOp);
      }
      const res = await api.legAction(activeTradeId, leg, action);
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: `Leg ${leg} ${action.toUpperCase()} Executed`,
        message: `Action executed successfully on ledger.`,
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchTrade();
      onRefreshTrades();
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: `Leg ${leg} ${action} Failed`,
        message: err.message,
        timestamp: Date.now(),
      });
    } finally {
      setActionInProgress(null);
    }
  };

  const trade = tradeData?.trade;
  const legA = tradeData?.legA;
  const legB = tradeData?.legB;
  const status = trade?.status || 'PROPOSED';
  const isSettled = status === 'SETTLED';
  const isAccepted = status === 'ACCEPTED';

  // Identify trade parties and roles
  const proposerMsp = trade?.proposer || trade?.proposerMsp || 'BankA1MSP';
  const counterpartyMsp = trade?.cparty || trade?.counterpartyMsp || 'BankB1MSP';
  const currentMsp = me?.msp || (currentPort === 3004 ? 'BankB1MSP' : 'BankA1MSP');
  const isProposer = currentMsp === proposerMsp;
  const isCounterparty = currentMsp === counterpartyMsp;
  const targetAcceptPort = counterpartyMsp === 'BankB1MSP' ? 3004 : 3003;
  const counterpartyLabel = counterpartyMsp === 'BankB1MSP' ? 'Bank B1 (:3004)' : 'Bank A1 (:3003)';

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="p-margin-lg max-w-[1580px] w-full mx-auto space-y-space-lg">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => onNavigate('desk')}
            className="inline-flex items-center gap-space-xs font-label-md text-label-md text-outline hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">west</span>
            <span>Back to all trades</span>
          </button>
          <div className="flex items-center gap-space-sm font-label-sm text-label-sm text-outline">
            <span>Corridor contract reference:</span>
            <span className="font-amount-sm text-amount-sm text-on-surface font-mono">
              {trade?.reference || 'CC-INRSGD-2025-0488'}
            </span>
          </div>
        </div>

        {/* Trade Header & Context Block */}
        <div className="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] space-y-space-md shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-space-md">
            <div className="flex items-center gap-space-md">
              {/* Overlap Lens Motif */}
              <div className="relative flex items-center w-9 h-6 select-none">
                <span className="w-6 h-6 rounded-full bg-[#D9922B] opacity-95 inline-block"></span>
                <span className="w-6 h-6 rounded-full bg-[#167C8B] opacity-95 -ml-3 inline-block"></span>
                <span className="absolute inset-y-0 left-3 w-3 h-6 bg-[#0C454E] rounded-full opacity-40"></span>
              </div>
              <div className="flex items-center gap-space-sm flex-wrap">
                <span
                  data-bind="trade-id"
                  className="font-headline-sm text-headline-sm text-primary tracking-tight font-bold"
                >
                  Trade {trade?.tradeId || activeTradeId}
                </span>
                <span
                  data-bind="trade-status"
                  className={`font-label-sm text-label-sm px-2.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                    isSettled
                      ? 'bg-emerald-100 text-emerald-800'
                      : isAccepted
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {status}
                </span>

                {trades.length > 0 && (
                  <select
                    value={activeTradeId}
                    onChange={(e) => onSelectTrade?.(e.target.value)}
                    className="bg-white border border-[#D3DBD9] text-xs font-mono rounded px-2 py-1 text-primary cursor-pointer hover:border-primary focus:outline-none shadow-xs font-medium"
                    title="Switch active trade ticket"
                  >
                    {sortedTrades.map((t) => (
                      <option key={t.trade.tradeId} value={t.trade.tradeId}>
                        {t.trade.tradeId} ({t.trade.status || 'PENDING'} • {t.trade.ccyA}/{t.trade.ccyB})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Countdown Badge */}
            <div className="flex items-center gap-space-sm px-space-md py-1.5 rounded-[6px] bg-surface-container-low border border-[#D3DBD9]">
              <span className="w-2 h-2 rounded-full bg-[#B5413A] animate-pulse"></span>
              <span className="font-label-sm text-label-sm text-[#7C8A96]">Cut-off 14:00 UTC</span>
              <span className="font-label-sm text-label-sm text-[#7C8A96]">•</span>
              <span className="font-amount-sm text-amount-sm text-primary font-medium">42 min left</span>
            </div>
          </div>

          <div className="space-y-space-xs pt-space-xs">
            <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight font-semibold">
              {trade?.proposerMsp || 'Bank A1'} sells {trade?.ccyA || 'INR'} to{' '}
              {trade?.counterpartyMsp || 'Bank B1'}
            </h1>
            {/* Status Banner */}
            <div className="flex items-center gap-space-sm p-space-sm rounded-[6px] bg-[#F8FAF9] border border-[#D3DBD9] mt-space-sm">
              <div className="flex items-center w-8 h-4 rounded overflow-hidden border border-[#D3DBD9]">
                <div className="w-4 h-4 bg-[#D9922B]"></div>
                <div className="w-4 h-4 bg-[#167C8B]"></div>
              </div>
              <p className="font-body-md text-body-md text-on-surface">
                {isSettled
                  ? 'Settlement completed! Mutual non-repudiation signed and dual regulator endorsed.'
                  : isAccepted
                  ? 'Both sides are on hold in private data collections. Ready for dual-regulator settle.'
                  : 'Proposer hold escrowed. Awaiting counterparty acceptance.'}
              </p>
            </div>
          </div>
        </div>

        {/* Large Twin-Lane Settlement Rail Panel */}
        <div className="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] space-y-space-lg shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-space-sm">
            <div>
              <h2 className="font-headline-sm text-headline-sm text-primary font-semibold">
                Bilateral atomic settlement rail
              </h2>
              <p className="font-body-sm text-body-sm text-outline mt-0.5">
                Both transfers execute in exact atomic synchrony at cryptographic commit point.
              </p>
            </div>
            <div className="text-right">
              <div className="font-label-sm text-label-sm text-outline">Agreed rate</div>
              <div className="font-amount-md text-amount-md text-primary font-bold">
                {trade?.fxRate || '0.016000'}{' '}
                <span className="font-body-sm text-body-sm text-outline font-normal">INR/SGD</span>
              </div>
            </div>
          </div>

          {/* Rail Canvas */}
          <div className="relative w-full pt-6 pb-2">
            {/* Center Commit Rule */}
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 flex flex-col items-center z-20 pointer-events-none">
              <div className="px-space-sm py-0.5 bg-[#12263F] text-on-primary rounded text-[10px] font-label-sm whitespace-nowrap shadow-sm mb-1 font-bold">
                {isSettled ? 'COMMIT FINALIZED' : 'Commit line (both settle or neither)'}
              </div>
              <div className="w-0.5 flex-1 bg-[#12263F]"></div>
              <div className="w-2 h-2 rounded-full bg-[#12263F] -mb-1"></div>
            </div>

            {/* Rail Lanes */}
            <div className="space-y-space-md">
              {/* Lane 1: Leg A (INR) */}
              <div className="space-y-space-xs">
                <div className="flex justify-between items-center px-1">
                  <div className="flex items-center gap-space-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D9922B]"></span>
                    <span className="font-label-md text-label-md text-[#8A5A0B] font-bold">
                      {trade?.ccyA || 'INR'} Leg
                    </span>
                    <span className="font-body-sm text-body-sm text-outline">
                      • RBI RTGS Escrow Channel 04
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-label-sm text-label-sm font-mono">
                    <span className={legA?.holdStatus === 'DEBITED' ? 'text-blue-600 font-bold' : 'text-outline'}>
                      Hold: {legA?.holdStatus || 'HELD'}
                    </span>
                    <span>•</span>
                    <span className={legA?.creditStatus === 'CREDITED' ? 'text-emerald-600 font-bold' : isSettled ? 'text-amber-600 animate-pulse font-bold' : 'text-outline'}>
                      Credit: {legA?.creditStatus || (isSettled ? 'IN TRANSIT' : 'NONE')}
                    </span>
                  </div>
                </div>

                <div className="w-full h-16 flex rounded overflow-hidden border border-[#D3DBD9] bg-surface-container-low relative">
                  <div
                    className={`w-1/2 h-full relative flex items-center justify-between px-space-md ${
                      legA?.creditStatus === 'CREDITED'
                        ? 'bg-[#D9922B] text-white'
                        : isSettled
                        ? 'bg-[#D9922B]/90 text-white'
                        : 'bg-white border-r-2 border-[#12263F]'
                    }`}
                  >
                    <div className="relative z-10 flex flex-col">
                      <span className={`font-label-sm text-label-sm font-semibold ${isSettled ? 'text-white' : 'text-[#8A5A0B]'}`}>
                        {trade?.proposerMsp || 'Bank A1'} committed
                      </span>
                      <span className={`font-body-sm text-body-sm ${isSettled ? 'text-white/80' : 'text-on-surface'}`}>
                        {legA?.holdStatus === 'DEBITED' ? 'Debited from RTGS hold' : isSettled ? 'Settled on ledger' : 'Hold in RTGS vault'}
                      </span>
                    </div>
                    <div className="relative z-10 text-right">
                      <span className={`font-amount-lg text-amount-lg font-bold tabular-nums ${isSettled ? 'text-white' : 'text-[#8A5A0B]'}`}>
                        {formatMinorUnits(trade?.amountA || '100000000', trade?.ccyA || 'INR')}
                      </span>
                    </div>
                  </div>

                  <div className={`w-1/2 h-full flex items-center justify-between px-space-md ${
                    legA?.creditStatus === 'CREDITED'
                      ? 'bg-emerald-50'
                      : isSettled
                      ? 'bg-amber-50/60'
                      : 'bg-[#FAFBFB]'
                  }`}>
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-outline">Destination</span>
                      <span className="font-body-sm text-body-sm text-outline">
                        {trade?.counterpartyMsp || 'Bank B1'} receives
                      </span>
                    </div>
                    <div className={`flex items-center gap-space-xs px-space-sm py-1 rounded border ${
                      legA?.creditStatus === 'CREDITED'
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                        : isSettled
                        ? 'border-amber-300 bg-amber-100 text-amber-800 animate-pulse'
                        : 'border-dashed border-[#D3DBD9] bg-white text-outline'
                    }`}>
                      <span className="material-symbols-outlined text-[16px]">
                        {legA?.creditStatus === 'CREDITED' ? 'check_circle' : isSettled ? 'hourglass_top' : 'lock'}
                      </span>
                      <span className="font-label-sm text-label-sm font-semibold">
                        {legA?.creditStatus === 'CREDITED' ? 'Credited & Cleared' : isSettled ? 'In Transit (Pending Credit)' : 'Awaiting settlement'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lane 2: Leg B (SGD) */}
              <div className="space-y-space-xs">
                <div className="flex justify-between items-center px-1">
                  <div className="flex items-center gap-space-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#167C8B]"></span>
                    <span className="font-label-md text-label-md text-[#0F5560] font-bold">
                      {trade?.ccyB || 'SGD'} Leg
                    </span>
                    <span className="font-body-sm text-body-sm text-outline">
                      • MAS MEPS+ Escrow Channel 02
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-label-sm text-label-sm font-mono">
                    <span className={legB?.holdStatus === 'DEBITED' ? 'text-blue-600 font-bold' : 'text-outline'}>
                      Hold: {legB?.holdStatus || (isAccepted ? 'HELD' : 'NONE')}
                    </span>
                    <span>•</span>
                    <span className={legB?.creditStatus === 'CREDITED' ? 'text-emerald-600 font-bold' : isSettled ? 'text-amber-600 animate-pulse font-bold' : 'text-outline'}>
                      Credit: {legB?.creditStatus || (isSettled ? 'IN TRANSIT' : 'NONE')}
                    </span>
                  </div>
                </div>

                <div className="w-full h-16 flex rounded overflow-hidden border border-[#D3DBD9] bg-surface-container-low relative">
                  <div
                    className={`w-1/2 h-full relative flex items-center justify-between px-space-md ${
                      legB?.creditStatus === 'CREDITED'
                        ? 'bg-[#167C8B] text-white'
                        : isSettled
                        ? 'bg-[#167C8B]/90 text-white'
                        : isAccepted
                        ? 'bg-white border-r-2 border-[#12263F]'
                        : 'bg-slate-50'
                    }`}
                  >
                    <div className="relative z-10 flex flex-col">
                      <span className={`font-label-sm text-label-sm font-semibold ${isSettled ? 'text-white' : 'text-[#0F5560]'}`}>
                        {trade?.counterpartyMsp || 'Bank B1'} committed
                      </span>
                      <span className={`font-body-sm text-body-sm ${isSettled ? 'text-white/80' : 'text-on-surface'}`}>
                        {legB?.holdStatus === 'DEBITED' ? 'Debited from MEPS+ hold' : isSettled ? 'Settled on ledger' : isAccepted ? 'Hold in MEPS+ vault' : 'Pending accept'}
                      </span>
                    </div>
                    <div className="relative z-10 text-right">
                      <span className={`font-amount-lg text-amount-lg font-bold tabular-nums ${isSettled ? 'text-white' : 'text-[#0F5560]'}`}>
                        {formatMinorUnits(trade?.amountB || '1600000', trade?.ccyB || 'SGD')}
                      </span>
                    </div>
                  </div>

                  <div className={`w-1/2 h-full flex items-center justify-between px-space-md ${
                    legB?.creditStatus === 'CREDITED'
                      ? 'bg-emerald-50'
                      : isSettled
                      ? 'bg-amber-50/60'
                      : 'bg-[#FAFBFB]'
                  }`}>
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-outline">Destination</span>
                      <span className="font-body-sm text-body-sm text-outline">
                        {trade?.proposerMsp || 'Bank A1'} receives
                      </span>
                    </div>
                    <div className={`flex items-center gap-space-xs px-space-sm py-1 rounded border ${
                      legB?.creditStatus === 'CREDITED'
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                        : isSettled
                        ? 'border-amber-300 bg-amber-100 text-amber-800 animate-pulse'
                        : 'border-dashed border-[#D3DBD9] bg-white text-outline'
                    }`}>
                      <span className="material-symbols-outlined text-[16px]">
                        {legB?.creditStatus === 'CREDITED' ? 'check_circle' : isSettled ? 'hourglass_top' : 'lock'}
                      </span>
                      <span className="font-label-sm text-label-sm font-semibold">
                        {legB?.creditStatus === 'CREDITED' ? 'Credited & Cleared' : isSettled ? 'In Transit (Pending Credit)' : 'Awaiting settlement'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls & Bilateral Acceptance Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          {/* Bilateral Acceptance Box (Counterparty action) */}
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">how_to_reg</span>
                <h3 className="font-headline-sm text-sm font-bold text-primary">
                  Bilateral Acceptance Form
                </h3>
              </div>
              <button
                data-action="paste-clipboard"
                onClick={handlePasteClipboard}
                className="px-2.5 py-1 text-xs bg-surface-container hover:bg-surface-container-high text-primary rounded font-label-md flex items-center gap-1 border border-[#D3DBD9]"
              >
                <span className="material-symbols-outlined text-[14px]">content_paste</span>
                <span>Paste from Clipboard</span>
              </button>
            </div>

            {/* Status & Guidance Alert */}
            {!isAccepted && !isSettled ? (
              isCounterparty ? (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-[8px] text-xs text-teal-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-teal-600">verified_user</span>
                    <span>Connected as <strong>{me?.org || 'Bank B1'}</strong> (Counterparty). Ready to accept and place SGD escrow hold.</span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-[8px] text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-[20px] text-amber-600 mt-0.5 shrink-0">warning</span>
                    <div>
                      <p className="font-bold text-amber-950">Awaiting Counterparty Acceptance ({counterpartyMsp})</p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        You are connected to <strong>{me?.org || currentMsp}</strong> (: {currentPort || 3003}). In PvP settlement, Bank A1 proposes and Bank B1 accepts. Switch to Bank B1 to execute counterparty acceptance.
                      </p>
                    </div>
                  </div>
                  {onSwitchNode && (
                    <button
                      type="button"
                      onClick={() => onSwitchNode(targetAcceptPort)}
                      className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-[6px] text-xs font-bold whitespace-nowrap flex items-center gap-1 shadow-xs transition-colors shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      <span>Switch to {counterpartyLabel} &rarr;</span>
                    </button>
                  )}
                </div>
              )
            ) : isAccepted ? (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-[8px] text-xs text-blue-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-blue-600">check_circle</span>
                <span><strong>Trade Accepted:</strong> Counterparty hold placed on ledger. Ready for dual-regulator settlement.</span>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-[8px] text-xs text-emerald-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-emerald-600">task_alt</span>
                <span><strong>Atomic Settlement Complete:</strong> Both legs are settled. Proceed with debit/credit lifecycle steps.</span>
              </div>
            )}

            <form data-action="accept" onSubmit={handleAccept} className="flex flex-col gap-3">
              <label className="text-xs text-outline font-label-md">
                Paste bilateral TradeDetail JSON (including agreement salt from proposer):
              </label>
              <textarea
                name="details"
                value={acceptDetails}
                onChange={(e) => setAcceptDetails(e.target.value)}
                placeholder='Paste bilateral TradeDetail JSON (e.g. {"tradeId":"...", "salt":"..."})...'
                className="w-full h-28 p-3 text-xs font-mono bg-surface-container-low border border-[#D3DBD9] rounded-[6px] focus:outline-none focus:bg-white resize-none"
              ></textarea>
              <div className="flex justify-end gap-2 items-center">
                {!isCounterparty && !isAccepted && !isSettled && onSwitchNode && (
                  <button
                    type="button"
                    onClick={() => onSwitchNode(targetAcceptPort)}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-label-md font-bold rounded-[6px] transition-colors shadow-xs flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                    <span>Switch to {counterpartyLabel} to Accept &rarr;</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={actionInProgress === 'accept' || isAccepted || isSettled}
                  data-action="accept"
                  className={`px-5 py-2 text-white text-xs font-label-md font-bold rounded-[6px] transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5 ${
                    !isCounterparty && !isAccepted && !isSettled
                      ? 'bg-primary/70 hover:bg-primary'
                      : 'bg-primary hover:bg-primary-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">done_all</span>
                  <span>
                    {actionInProgress === 'accept'
                      ? 'Accepting...'
                      : isAccepted
                      ? 'Already Accepted'
                      : isSettled
                      ? 'Already Settled'
                      : 'Accept Bilateral Trade'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Lifecycle Execution Triggers */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Lifecycle Execution Triggers
              </h3>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">
                Direct Ledger Calls
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {/* Dual Settle */}
              <button
                data-action="settle"
                onClick={handleSettle}
                disabled={actionInProgress === 'settle'}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] font-label-md text-xs font-bold transition-all shadow-sm flex items-center justify-between disabled:opacity-50"
              >
                <span className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                  <span>Dual-Regulator Settle</span>
                </span>
                <span className="text-[11px] opacity-80 font-mono">Both Regulators Endorse</span>
              </button>

              {/* Credit Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  data-action="credit-a"
                  onClick={() => handleLegAction('A', 'credit')}
                  disabled={actionInProgress === 'credit-a'}
                  className="py-2 px-3 bg-white border border-[#D3DBD9] hover:bg-surface-container text-primary rounded-[6px] font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-amber-600">add_circle</span>
                  <span>Credit Leg A</span>
                </button>
                <button
                  data-action="credit-b"
                  onClick={() => handleLegAction('B', 'credit')}
                  disabled={actionInProgress === 'credit-b'}
                  className="py-2 px-3 bg-white border border-[#D3DBD9] hover:bg-surface-container text-primary rounded-[6px] font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-teal-600">add_circle</span>
                  <span>Credit Leg B</span>
                </button>
              </div>

              {/* Debit Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  data-action="debit-a"
                  onClick={() => handleLegAction('A', 'debit')}
                  disabled={actionInProgress === 'debit-a'}
                  className="py-1.5 px-3 bg-white border border-[#D3DBD9] hover:bg-surface-container text-on-surface-variant rounded-[6px] font-label-md text-xs transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[14px]">remove_circle</span>
                  <span>Debit Leg A</span>
                </button>
                <button
                  data-action="debit-b"
                  onClick={() => handleLegAction('B', 'debit')}
                  disabled={actionInProgress === 'debit-b'}
                  className="py-1.5 px-3 bg-white border border-[#D3DBD9] hover:bg-surface-container text-on-surface-variant rounded-[6px] font-label-md text-xs transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[14px]">remove_circle</span>
                  <span>Debit Leg B</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Ledger History Trail Sheet */}
        <div className="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm space-y-space-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#D3DBD9] gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[20px]">history</span>
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Immutable Ledger Trail Sheet
              </h3>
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
                  <th className="py-2.5 px-3">Mutation Value</th>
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
                          <span>No ledger history events recorded yet for this trade key.</span>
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

                  return displayHistory.map((h, idx) => {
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
                      <tr key={idx} className="hover:bg-surface-bright/50 transition-colors">
                        <td data-bind="history-tx" className="py-2.5 px-3 font-mono text-primary font-medium">
                          {h.txId ? (h.txId.length > 20 ? `${h.txId.slice(0, 18)}...` : h.txId) : `TX-HIST-${idx}`}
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
        </div>
      </div>
    </div>
  );
};
