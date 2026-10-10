import React from 'react';
import { ScreenId } from './Header';
import { Account } from '../types';
import { formatMinorUnits } from '../api';

interface SidebarProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  accounts: Account[];
  activeTradeCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  accounts,
  activeTradeCount,
}) => {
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

  return (
    <aside className="fixed left-0 top-24 bottom-0 w-64 bg-surface-container-lowest border-r border-[#D3DBD9] z-40 flex flex-col justify-between py-space-md select-none">
      <div className="flex flex-col">
        {/* Settlement Rails Section */}
        <div className="px-space-md py-space-sm">
          <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
            Settlement Rails
          </span>
        </div>
        <nav className="flex flex-col gap-space-xs px-space-sm">
          <button
            onClick={() => onNavigate('desk')}
            className={`flex items-center justify-between px-space-md py-2 rounded transition-colors text-left font-label-md text-label-md ${
              currentScreen === 'desk'
                ? 'bg-surface-container text-on-surface font-semibold shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              Bilateral Execution
            </span>
            <span className="font-amount-sm text-amount-sm text-secondary">INR/SGD</span>
          </button>

          <button
            onClick={() => onNavigate('trades')}
            className={`flex items-center justify-between px-space-md py-2 rounded transition-colors text-left font-label-md text-label-md ${
              currentScreen === 'trades'
                ? 'bg-surface-container text-on-surface font-semibold shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">view_timeline</span>
              Commit Pipeline
            </span>
            <span className="font-amount-sm text-amount-sm text-outline">
              {activeTradeCount > 0 ? activeTradeCount : '4'}
            </span>
          </button>

          <button
            onClick={() => onNavigate('approvals')}
            className={`flex items-center justify-between px-space-md py-2 rounded transition-colors text-left font-label-md text-label-md ${
              currentScreen === 'approvals'
                ? 'bg-surface-container text-on-surface font-semibold shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">vpn_key</span>
              Dual Authorization
            </span>
            <span className="font-amount-sm text-amount-sm text-tertiary-fixed-dim">2</span>
          </button>

          <button
            onClick={() => onNavigate('regulator')}
            className={`flex items-center justify-between px-space-md py-2 rounded transition-colors text-left font-label-md text-label-md ${
              currentScreen === 'regulator'
                ? 'bg-surface-container text-on-surface font-semibold shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">policy</span>
              Regulator Audit
            </span>
            <span className="font-label-sm text-[10px] text-amber-600 bg-amber-50 px-1 rounded">RBI/MAS</span>
          </button>

          <button
            onClick={() => onNavigate('auditor')}
            className={`flex items-center justify-between px-space-md py-2 rounded transition-colors text-left font-label-md text-label-md ${
              currentScreen === 'auditor'
                ? 'bg-surface-container text-on-surface font-semibold shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              Auditor Reconstruction
            </span>
            <span className="font-label-sm text-[10px] text-purple-600 bg-purple-50 px-1 rounded">Proof</span>
          </button>
        </nav>

        {/* Liquidity Reservoirs Section */}
        <div className="px-space-md pt-space-lg pb-space-sm">
          <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
            Liquidity Reservoirs
          </span>
        </div>
        <div className="flex flex-col gap-space-xs px-space-md">
          {/* INR Float */}
          <div className="p-space-sm bg-surface-container-low rounded border border-[#D3DBD9]/50">
            <div className="flex justify-between items-center">
              <span className="font-label-sm text-label-sm text-on-surface-variant">INR Float</span>
              <span className="font-amount-sm text-amount-sm text-on-tertiary-container font-semibold">
                {inrAccount ? formatMinorUnits(inrAccount.available, 'INR') : '₹ 0.00'}
              </span>
            </div>
            <div className="w-full bg-surface-container-high h-1.5 rounded mt-space-xs overflow-hidden">
              <div
                className="bg-[#D9922B] h-full rounded transition-all duration-500"
                style={{ width: `${inrPct}%` }}
                title={`Available ${inrPct}%`}
              ></div>
            </div>
            <div className="flex justify-between items-center text-[10px] text-outline mt-1 font-mono">
              <span>Held: {inrAccount ? formatMinorUnits(inrAccount.held, 'INR') : '₹ 0.00'}</span>
              <span>{inrAccount ? 'Active' : 'Unallocated'}</span>
            </div>
          </div>

          {/* SGD Float */}
          <div className="p-space-sm bg-surface-container-low rounded border border-[#D3DBD9]/50">
            <div className="flex justify-between items-center">
              <span className="font-label-sm text-label-sm text-on-surface-variant">SGD Float</span>
              <span className="font-amount-sm text-amount-sm text-on-secondary-container font-semibold">
                {sgdAccount ? formatMinorUnits(sgdAccount.available, 'SGD') : 'S$ 0.00'}
              </span>
            </div>
            <div className="w-full bg-surface-container-high h-1.5 rounded mt-space-xs overflow-hidden">
              <div
                className="bg-[#167C8B] h-full rounded transition-all duration-500"
                style={{ width: `${sgdPct}%` }}
                title={`Available ${sgdPct}%`}
              ></div>
            </div>
            <div className="flex justify-between items-center text-[10px] text-outline mt-1 font-mono">
              <span>Held: {sgdAccount ? formatMinorUnits(sgdAccount.held, 'SGD') : 'S$ 0.00'}</span>
              <span>{sgdAccount ? 'Active' : 'Unallocated'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Gateway Telemetry Footer */}
      <div className="px-space-md">
        <div className="p-space-sm bg-surface-container rounded border border-[#D3DBD9]/70">
          <div className="flex items-center gap-space-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span>
            <span className="font-label-sm text-label-sm text-on-surface font-semibold">
              RBI • MAS Gateway
            </span>
          </div>
          <span className="font-body-sm text-[11px] text-outline block mt-space-xs font-mono">
            Latency: 18ms • Block #982,104
          </span>
        </div>
      </div>
    </aside>
  );
};
