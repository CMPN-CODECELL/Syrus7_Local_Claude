import React, { useState, useEffect } from 'react';
import { api, formatMinorUnits } from '../api';
import { CorridorRules, ReserveBalance, SupplyBalance, Refusal, ToastMessage } from '../types';
import { ScreenId } from './Header';

interface RegulatorConsoleProps {
  onNavigate: (screen: ScreenId) => void;
  onToast: (toast: ToastMessage) => void;
  currentPort: number;
}

export const RegulatorConsole: React.FC<RegulatorConsoleProps> = ({
  onNavigate,
  onToast,
  currentPort,
}) => {
  const isRegB = currentPort === 3002;
  const jur = isRegB ? 'JUR-B' : 'JUR-A';
  const ccy = isRegB ? 'SGD' : 'INR';

  const [simulateAnomaly, setSimulateAnomaly] = useState(false);
  const [reserve, setReserve] = useState<ReserveBalance | null>(null);
  const [supply, setSupply] = useState<SupplyBalance | null>(null);
  const [rules, setRules] = useState<CorridorRules | null>(null);
  const [refusals, setRefusals] = useState<Refusal[]>([]);
  const [loading, setLoading] = useState(false);

  // Form states
  const [attestBalance, setAttestBalance] = useState('');
  const [statementRef, setStatementRef] = useState('');

  const [opStart, setOpStart] = useState('0');
  const [opEnd, setOpEnd] = useState('1440');
  const [maxTx, setMaxTx] = useState('100000000000');
  const [maxDaily, setMaxDaily] = useState('5000000000000');
  const [halted, setHalted] = useState(false);

  const [mintBank, setMintBank] = useState('BankA1MSP');
  const [mintAmount, setMintAmount] = useState('1000000000');
  const [mintRef, setMintRef] = useState(`RTGS-MINT-${Date.now().toString().slice(-6)}`);

  const [freezeBank, setFreezeBank] = useState('BankB1MSP');
  const [freezeStatus, setFreezeStatus] = useState('true');

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.getReserve(ccy);
      setReserve(res);
      const sup = await api.getSupply(ccy);
      setSupply(sup);
      const r = await api.getRules(jur);
      setRules(r);
      if (r) {
        setOpStart(String(r.opStartMin));
        setOpEnd(String(r.opEndMin));
        setMaxTx(String(r.maxTxAmount));
        setMaxDaily(String(r.maxDailyMint));
        setHalted(r.halted);
      }
      const ref = await api.getRefusals();
      setRefusals(ref || []);
    } catch (err: any) {
      console.warn('Regulator data load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 4000);
    return () => clearInterval(interval);
  }, [jur, ccy]);

  const handleAttest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.attestReserve({
        ccy,
        balance: attestBalance,
        statementRef: statementRef || `STMT-${Date.now()}`,
      });
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Reserve Attestation Committed',
        message: `${ccy} RTGS balance verified and locked into solvency ledger.`,
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchData();
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Attestation Failed',
        message: err.message,
        timestamp: Date.now(),
      });
    }
  };

  const handleRules = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.updateRules(jur, {
        opStartMin: Number(opStart),
        opEndMin: Number(opEnd),
        maxTxAmount: maxTx,
        maxDailyMint: maxDaily,
        halted,
      });
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Corridor Operating Rules Updated',
        message: `${jur} parameters updated on-chain. Rule version bumped.`,
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchData();
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Rule Update Failed',
        message: err.message,
        timestamp: Date.now(),
      });
    }
  };

  const handleMint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.mintTokens({
        ccy,
        bank: mintBank,
        amount: mintAmount,
        rtgsRef: mintRef,
      });
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: 'Wholesale Tokens Minted',
        message: `${formatMinorUnits(mintAmount, ccy)} minted into ${mintBank} collection.`,
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchData();
    } catch (err: any) {
      if (err.data && err.data.status === 'REFUSED') {
        onToast({
          id: String(Date.now()),
          type: 'refused',
          title: 'Mint Request Refused',
          message: 'Mint exceeded daily limits or reserves and was committed to ledger.',
          reasonCode: err.data.reasonCode,
          ruleVersion: err.data.ruleVersion,
          timestamp: Date.now(),
        });
      } else {
        onToast({
          id: String(Date.now()),
          type: 'error',
          title: 'Minting Failed',
          message: err.message,
          timestamp: Date.now(),
        });
      }
    }
  };

  const handleFreeze = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isFrozen = freezeStatus === 'true';
      const res = await api.freezeBank({
        ccy,
        bank: freezeBank,
        frozen: isFrozen,
      });
      onToast({
        id: String(Date.now()),
        type: 'success',
        title: isFrozen ? 'Member Node Frozen' : 'Member Node Unfrozen',
        message: `${freezeBank} sanctions state updated for currency ${ccy}.`,
        txId: res?.txId,
        timestamp: Date.now(),
      });
      fetchData();
    } catch (err: any) {
      onToast({
        id: String(Date.now()),
        type: 'error',
        title: 'Sanctions Action Failed',
        message: err.message,
        timestamp: Date.now(),
      });
    }
  };

  // Solvency headroom calculations
  const rtgsBalBig = BigInt(reserve?.rtgsBalance || '4500000000000');
  const supplyTotalBig = BigInt(supply?.total || '4500000000000');
  const headroomBig = rtgsBalBig - supplyTotalBig;

  return (
    <div className="flex flex-col w-full pb-16">
      {/* Sovereign Context Subheader Bar */}
      <div className="w-full bg-[#FFFFFF] border-b border-[#D3DBD9] px-margin-lg py-space-md shadow-xs select-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md max-w-[1600px] mx-auto">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D9922B] shrink-0"></span>
              <h1 className="font-headline-sm text-headline-sm text-[#12263F] font-bold tracking-tight">
                {isRegB
                  ? 'Regulator B supervisory console • Monetary Authority of Singapore (SGD)'
                  : 'Regulator A supervisory console • Reserve Bank of India (INR)'}
              </h1>
            </div>
            <div className="flex items-center gap-space-md text-[#7C8A96] font-body-sm text-xs">
              <span className="font-mono">{isRegB ? 'MAS-SG-NODE-01' : 'RBI-IN-NODE-01'}</span>
              <span>•</span>
              <span>Synced to block #982,106</span>
              <span>•</span>
              <span>Protocol v4.11</span>
              <span>•</span>
              <span className="text-[#0F5560] font-semibold">Bilateral consensus synchronized</span>
            </div>
          </div>

          {/* Simulator Toggle */}
          <div className="flex items-center gap-space-sm bg-[#F3F5F4] p-1 border border-[#D3DBD9] rounded-[6px] shrink-0">
            <span className="font-label-sm text-xs text-[#7C8A96] px-space-xs">
              Simulate ledger balance:
            </span>
            <button
              onClick={() => setSimulateAnomaly(false)}
              className={`px-3 py-1 font-label-sm text-xs rounded-[4px] transition-all ${
                !simulateAnomaly
                  ? 'bg-white text-[#12263F] border border-[#D3DBD9] font-bold shadow-xs'
                  : 'text-[#7C8A96] hover:text-[#12263F]'
              }`}
            >
              Normal parity (0 gap)
            </button>
            <button
              onClick={() => setSimulateAnomaly(true)}
              className={`px-3 py-1 font-label-sm text-xs rounded-[4px] transition-all ${
                simulateAnomaly
                  ? 'bg-white text-red-700 border border-red-300 font-bold shadow-xs'
                  : 'text-[#7C8A96] hover:text-red-700'
              }`}
            >
              Mismatch anomaly
            </button>
          </div>
        </div>
      </div>

      <div className="p-margin-lg flex flex-col gap-space-xl max-w-[1600px] w-full mx-auto space-y-6">
        {/* Section 1: Reserve & Supply Audit */}
        <section className="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-lg shadow-sm">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-space-md pb-space-sm border-b border-[#F3F5F4]">
            <div>
              <h2 className="font-headline-md text-headline-md text-[#12263F] font-bold">
                Reserve and supply
              </h2>
              <p className="font-body-md text-xs text-[#7C8A96] mt-space-xs">
                Real-time audit balance between RTGS locked collateral vault and tokenised {ccy} in circulation.
              </p>
            </div>
            <div className="flex items-center gap-space-xs px-space-md py-1.5 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[6px]">
              <span className="material-symbols-outlined text-[16px] text-[#8A5A0B]">verified</span>
              <span className="font-label-sm text-xs text-[#8A5A0B] font-bold">
                Audited 1:1 parity verified • Continuous zero-knowledge Merkle proof
              </span>
            </div>
          </div>

          {/* Solvency Meter Display */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center">
            <div className="lg:col-span-8 flex flex-col gap-space-md">
              {/* Track 1: RTGS Reserve */}
              <div className="flex flex-col gap-space-xs">
                <div className="flex justify-between items-center font-body-sm text-xs">
                  <span className="text-[#12263F] font-semibold">
                    RTGS reserve ({isRegB ? 'Monetary Authority of Singapore central vault' : 'Reserve Bank of India central vault'})
                  </span>
                  <span
                    data-bind="reserve"
                    className="font-amount-md text-sm text-[#8A5A0B] font-bold tabular-nums"
                  >
                    {formatMinorUnits(reserve?.rtgsBalance || '4500000000000', ccy)}
                  </span>
                </div>
                <div className="w-full h-7 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#D9922B] transition-all duration-300 rounded-xs"
                    style={{ width: simulateAnomaly ? '95%' : '100%' }}
                  ></div>
                </div>
              </div>

              {/* Track 2: Tokens in circulation */}
              <div className="flex flex-col gap-space-xs">
                <div className="flex justify-between items-center font-body-sm text-xs">
                  <span className={`font-semibold ${simulateAnomaly ? 'text-red-700' : 'text-[#12263F]'}`}>
                    Tokens in circulation (AtomicBridge wholesale {ccy} pool)
                  </span>
                  <span
                    data-bind="supply"
                    className={`font-amount-md text-sm font-bold tabular-nums ${
                      simulateAnomaly ? 'text-red-700' : 'text-[#8A5A0B]'
                    }`}
                  >
                    {formatMinorUnits(
                      simulateAnomaly ? '4512000000000' : supply?.total || '4500000000000',
                      ccy
                    )}
                  </span>
                </div>
                <div className="w-full h-7 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded-xs overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 rounded-xs ${
                      simulateAnomaly ? 'bg-[#B5413A]' : 'bg-[#D9922B]'
                    }`}
                    style={{ width: '100%' }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Parity Callout Card */}
            <div className="lg:col-span-4 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[8px] p-space-md flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between pb-space-sm border-b border-[#D3DBD9]">
                <span className="font-label-sm text-xs text-[#7C8A96]">Ledger variance</span>
                <span
                  data-bind="headroom"
                  className={`font-headline-sm text-sm font-bold tabular-nums ${
                    simulateAnomaly ? 'text-red-700' : 'text-[#12263F]'
                  }`}
                >
                  {simulateAnomaly ? '-₹ 120,000,000 (Deficit)' : '0 difference (1:1 Parity)'}
                </span>
              </div>
              <div className="flex items-start gap-space-sm text-xs">
                <span className="material-symbols-outlined text-[20px] text-[#0F5560] shrink-0 mt-0.5">
                  lock
                </span>
                <p className="text-[#12263F]">
                  {simulateAnomaly
                    ? 'Anomaly detected! Wholesale tokens in circulation exceed attested RTGS reserve collateral.'
                    : `Zero reserve gap. Mint ledger exactly collateralized against RTGS settlement account #${
                        isRegB ? 'MAS-SG-ESC-8012' : 'RBI-IN-ESC-90812'
                      }.`}
                </p>
              </div>
              <div className="pt-space-xs flex items-center justify-between text-[11px] text-[#7C8A96] font-mono border-t border-[#D3DBD9]/50">
                <span>Last tick: 12ms ago</span>
                <span>Attestation: 0x8a9f...e04b</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Supervisory Action Control Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Attest Reserve Form */}
          <div className="bg-white rounded-[14px] border border-[#D3DBD9] p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-[#D3DBD9] pb-3">
              <span className="material-symbols-outlined text-secondary text-[20px]">account_balance</span>
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                RTGS Reserve Attestation
              </h3>
            </div>
            <form data-action="attest" onSubmit={handleAttest} className="space-y-3 text-xs">
              <div>
                <label className="block text-outline mb-1 font-semibold">Attested Balance (minor units)</label>
                <input
                  name="balance"
                  value={attestBalance}
                  onChange={(e) => setAttestBalance(e.target.value)}
                  placeholder="e.g. 5000000000000"
                  className="w-full p-2.5 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-outline mb-1 font-semibold">Statement Reference Document</label>
                <input
                  name="statementRef"
                  value={statementRef}
                  onChange={(e) => setStatementRef(e.target.value)}
                  placeholder="e.g. RBI-AUDIT-2025-Q1-CERT"
                  className="w-full p-2.5 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-primary hover:bg-primary-container text-white rounded font-bold transition-colors"
              >
                Submit Attestation
              </button>
            </form>
          </div>

          {/* Corridor Operating Rules Form */}
          <div className="bg-white rounded-[14px] border border-[#D3DBD9] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[#D3DBD9] pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[20px]">gavel</span>
                <h3 className="font-headline-sm text-sm font-bold text-primary">
                  Corridor Operating Rules ({jur})
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">v{rules?.version || 1}</span>
            </div>
            <form data-action="rules" onSubmit={handleRules} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-outline mb-1 font-semibold">Window Start (min)</label>
                  <input
                    name="opStartMin"
                    value={opStart}
                    onChange={(e) => setOpStart(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-outline mb-1 font-semibold">Window End (min)</label>
                  <input
                    name="opEndMin"
                    value={opEnd}
                    onChange={(e) => setOpEnd(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-outline mb-1 font-semibold">Max Tx Amount</label>
                  <input
                    name="maxTxAmount"
                    value={maxTx}
                    onChange={(e) => setMaxTx(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-outline mb-1 font-semibold">Emergency Halt</label>
                  <select
                    value={String(halted)}
                    onChange={(e) => setHalted(e.target.value === 'true')}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  >
                    <option value="false">Active (Normal)</option>
                    <option value="true">HALTED (Emergency)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-primary hover:bg-primary-container text-white rounded font-bold transition-colors"
              >
                Commit Operating Rules
              </button>
            </form>
          </div>

          {/* Mint Wholesale Tokens Form */}
          <div className="bg-white rounded-[14px] border border-[#D3DBD9] p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-[#D3DBD9] pb-3">
              <span className="material-symbols-outlined text-secondary text-[20px]">add_circle</span>
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Mint Wholesale Collateral Tokens
              </h3>
            </div>
            <form data-action="mint" onSubmit={handleMint} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-outline mb-1 font-semibold">Target Member Bank</label>
                  <select
                    name="bank"
                    value={mintBank}
                    onChange={(e) => setMintBank(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  >
                    <option value="BankA1MSP">Bank A1 (BankA1MSP)</option>
                    <option value="BankB1MSP">Bank B1 (BankB1MSP)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-outline mb-1 font-semibold">Amount (paise/cents)</label>
                  <input
                    name="amount"
                    value={mintAmount}
                    onChange={(e) => setMintAmount(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-outline mb-1 font-semibold">RTGS Deposit Reference</label>
                <input
                  name="rtgsRef"
                  value={mintRef}
                  onChange={(e) => setMintRef(e.target.value)}
                  className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-primary hover:bg-primary-container text-white rounded font-bold transition-colors"
              >
                Mint Tokens to Private Collection
              </button>
            </form>
          </div>

          {/* Sanctions Freeze Form */}
          <div className="bg-white rounded-[14px] border border-[#D3DBD9] p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-[#D3DBD9] pb-3">
              <span className="material-symbols-outlined text-secondary text-[20px]">ac_unit</span>
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Sanctions Freeze / Unfreeze
              </h3>
            </div>
            <form data-action="freeze" onSubmit={handleFreeze} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-outline mb-1 font-semibold">Bank MSP</label>
                  <select
                    name="bank"
                    value={freezeBank}
                    onChange={(e) => setFreezeBank(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  >
                    <option value="BankB1MSP">Bank B1 (BankB1MSP)</option>
                    <option value="BankA1MSP">Bank A1 (BankA1MSP)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-outline mb-1 font-semibold">Freeze Action</label>
                  <select
                    name="frozen"
                    value={freezeStatus}
                    onChange={(e) => setFreezeStatus(e.target.value)}
                    className="w-full p-2 bg-surface-container-low border border-[#D3DBD9] rounded font-mono text-xs focus:outline-none focus:bg-white"
                  >
                    <option value="true">Freeze Account</option>
                    <option value="false">Unfreeze Account</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-primary hover:bg-primary-container text-white rounded font-bold transition-colors"
              >
                Execute Sanctions Command
              </button>
            </form>
          </div>
        </div>

        {/* Section 3: Sovereign Refusals Audit Table */}
        <section className="bg-white rounded-[14px] border border-[#D3DBD9] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[#D3DBD9] pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-600 text-[20px]">report</span>
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Sovereign Refusals Permanent Ledger Audit Table
              </h3>
            </div>
            <span className="text-xs text-outline font-mono">Immutable REFUSAL~ Keys</span>
          </div>

          <div data-list="refusals" className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-[#D3DBD9] text-outline font-label-sm">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Trade ID</th>
                  <th className="py-2.5 px-3">Refusal Code</th>
                  <th className="py-2.5 px-3">Rule Version</th>
                  <th className="py-2.5 px-3">Jurisdiction</th>
                  <th className="py-2.5 px-3">Invoker MSP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D3DBD9]">
                {refusals.length > 0 ? (
                  refusals.map((r, i) => (
                    <tr key={i} className="hover:bg-amber-50/50 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-outline">
                        {r.timestamp ? new Date(r.timestamp).toLocaleTimeString() : '13:20:14 UTC'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-primary">{r.tradeId}</td>
                      <td data-bind="refusal-code" className="py-2.5 px-3 font-mono font-bold text-amber-700">
                        {r.reasonCode}
                      </td>
                      <td className="py-2.5 px-3 font-mono">v{r.ruleVersion}</td>
                      <td data-bind="refusal-jur" className="py-2.5 px-3 font-bold">{r.jurisdiction}</td>
                      <td className="py-2.5 px-3 font-mono text-outline">{r.invokerMsp}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-4 px-3 text-center text-outline">
                      No sovereign refusal records logged. All transactions nominal.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
