import React, { useState, useEffect, useCallback } from 'react';
import { api } from './api';
import { MeResponse, Account, TradeComposite, ToastMessage } from './types';
import { ConsortiumBar } from './components/ConsortiumBar';
import { Header, ScreenId } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { TraderDesk } from './components/TraderDesk';
import { NewTrade } from './components/NewTrade';
import { TradeDetail } from './components/TradeDetail';
import { ActiveSettlements } from './components/ActiveSettlements';
import { ExecutionDesk } from './components/ExecutionDesk';
import { ApprovalQueue } from './components/ApprovalQueue';
import { RegulatorConsole } from './components/RegulatorConsole';
import { AuditorPortal } from './components/AuditorPortal';

export function App() {
  const initialPort =
    typeof window !== 'undefined' && window.location.port
      ? parseInt(window.location.port) === 5173
        ? 3003
        : parseInt(window.location.port) || 3003
      : 3003;

  const [currentPort, setCurrentPort] = useState<number>(initialPort);
  const [activeOperator, setActiveOperator] = useState<string>('a1-trader');
  const [me, setMe] = useState<MeResponse | null>(null);
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('desk');
  const [selectedTradeId, setSelectedTradeId] = useState<string>('T-1042');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<TradeComposite[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((t: ToastMessage) => {
    setToasts((prev) => [...prev, t]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== t.id));
    }, 6000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Fetch /me & setup node identity
  const setupNode = useCallback(async (port: number) => {
    api.setPort(port);
    try {
      const meData = await api.getMe();
      setMe(meData);
      const defaultOp = meData.default || meData.identities?.[0] || 'default';
      setActiveOperator(defaultOp);
      api.setOperator(defaultOp);

      // Route screen based on node org type, but keep active screen if the user is viewing trade-detail or execution
      setCurrentScreen((prevScreen) => {
        if (prevScreen === 'trade-detail' || prevScreen === 'execution' || prevScreen === 'new-trade') {
          return prevScreen;
        }
        if (meData.orgType === 'regulator') return 'regulator';
        if (meData.orgType === 'auditor') return 'auditor';
        return 'desk';
      });
    } catch (err) {
      console.warn(`Failed to connect to node at :${port}`, err);
    }
  }, []);

  // Refresh accounts and trades
  const refreshData = useCallback(async (overrideTradeId?: string) => {
    try {
      const accts = await api.getAccounts();
      if (Array.isArray(accts)) {
        setAccounts(accts);
      }
    } catch (err) {
      // Node may be offline or in boot
    }

    try {
      const trs = await api.getTrades();
      if (Array.isArray(trs)) {
        const sorted = [...trs].sort(
          (a, b) => Number(b.trade?.createdAt || 0) - Number(a.trade?.createdAt || 0)
        );
        setTrades(sorted);
        if (overrideTradeId) {
          setSelectedTradeId(overrideTradeId);
        } else if (sorted.length > 0 && (selectedTradeId === 'T-1042' || !sorted.some((t) => t.trade?.tradeId === selectedTradeId))) {
          setSelectedTradeId(sorted[0].trade.tradeId);
        }
      }
    } catch (err) {
      // ignore
    }
  }, [selectedTradeId]);

  useEffect(() => {
    setupNode(currentPort);
  }, [currentPort, setupNode]);

  useEffect(() => {
    refreshData();
    const timer = setInterval(refreshData, 2000);
    return () => clearInterval(timer);
  }, [refreshData, activeOperator]);

  const handleSelectNode = async (port: number) => {
    setCurrentPort(port);
    await setupNode(port);
    addToast({
      id: String(Date.now()),
      type: 'info',
      title: 'Switched Consortium Node',
      message: `Connected to API port :${port}`,
      timestamp: Date.now(),
    });
  };

  const handleOperatorChange = (op: string) => {
    setActiveOperator(op);
    api.setOperator(op);
    addToast({
      id: String(Date.now()),
      type: 'info',
      title: 'Active Operator Set',
      message: `Sending X-Operator: ${op} on all ledger requests.`,
      timestamp: Date.now(),
    });
    refreshData();
  };

  const handleSelectTrade = (tId: string) => {
    setSelectedTradeId(tId);
    setCurrentScreen('trade-detail');
  };

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased flex flex-col font-body-md">
      {/* Fixed Multi-Node Quick Switcher Bar */}
      <ConsortiumBar currentPort={currentPort} onSelectNode={handleSelectNode} />

      {/* Main Top Header Navigation */}
      <Header
        currentScreen={currentScreen}
        onNavigate={setCurrentScreen}
        me={me}
        activeOperator={activeOperator}
        onOperatorChange={handleOperatorChange}
      />

      {/* Left Navigation Rails & Liquidity Sidebar */}
      <Sidebar
        currentScreen={currentScreen}
        onNavigate={setCurrentScreen}
        accounts={accounts}
        activeTradeCount={trades.length}
      />

      {/* Main Content Area */}
      <div className="pl-64 pt-24 flex-1 flex flex-col min-h-screen bg-background">
        <main className="flex-1 w-full flex flex-col">
          {currentScreen === 'desk' && (
            <TraderDesk
              accounts={accounts}
              trades={trades}
              onNavigate={setCurrentScreen}
              onSelectTrade={handleSelectTrade}
              onQuickAction={(action, payload) => {
                if (action === 'select-trade' && payload?.tradeId) {
                  handleSelectTrade(payload.tradeId);
                } else if (action === 'navigate' && payload?.screen) {
                  setCurrentScreen(payload.screen);
                }
              }}
              currentPort={currentPort}
              me={me}
            />
          )}

          {currentScreen === 'new-trade' && (
            <NewTrade
              onNavigate={setCurrentScreen}
              onTradeCreated={(tId) => {
                setSelectedTradeId(tId);
                refreshData(tId);
              }}
              onToast={addToast}
              accounts={accounts}
              currentPort={currentPort}
              me={me}
              onSwitchNode={handleSelectNode}
            />
          )}

          {currentScreen === 'trade-detail' && (
            <TradeDetail
              tradeId={selectedTradeId}
              trades={trades}
              onSelectTrade={handleSelectTrade}
              onNavigate={setCurrentScreen}
              onToast={addToast}
              onRefreshTrades={refreshData}
              currentPort={currentPort}
              me={me}
              onSwitchNode={handleSelectNode}
            />
          )}

          {currentScreen === 'trades' && (
            <ActiveSettlements
              trades={trades}
              onSelectTrade={handleSelectTrade}
              onNavigate={setCurrentScreen}
            />
          )}

          {currentScreen === 'execution' && (
            <ExecutionDesk
              onNavigate={setCurrentScreen}
              onToast={addToast}
              onTradeCreated={(tId) => {
                setSelectedTradeId(tId);
                refreshData(tId);
              }}
              accounts={accounts}
            />
          )}

          {currentScreen === 'approvals' && (
            <ApprovalQueue onNavigate={setCurrentScreen} onToast={addToast} />
          )}

          {currentScreen === 'regulator' && (
            <RegulatorConsole
              onNavigate={setCurrentScreen}
              onToast={addToast}
              currentPort={currentPort}
            />
          )}

          {currentScreen === 'auditor' && (
            <AuditorPortal
              trades={trades}
              initialTradeId={selectedTradeId}
              onSelectTrade={handleSelectTrade}
              onNavigate={setCurrentScreen}
              onToast={addToast}
            />
          )}
        </main>
      </div>

      {/* Real-Time Result Toast System */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
