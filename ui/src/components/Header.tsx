import React from 'react';
import { MeResponse } from '../types';

export type ScreenId =
  | 'desk'
  | 'trades'
  | 'new-trade'
  | 'trade-detail'
  | 'execution'
  | 'approvals'
  | 'regulator'
  | 'auditor';

interface HeaderProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  me: MeResponse | null;
  activeOperator: string;
  onOperatorChange: (op: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onNavigate,
  me,
  activeOperator,
  onOperatorChange,
}) => {
  const orgDisplayName = me?.org
    ? me.org === 'banka1'
      ? 'Bank A1'
      : me.org === 'bankb1'
      ? 'Bank B1'
      : me.org === 'rega'
      ? 'Regulator A'
      : me.org === 'regb'
      ? 'Regulator B'
      : 'Auditor'
    : 'Connecting...';

  const navItems: { id: ScreenId; label: string; badge?: string }[] = [
    { id: 'desk', label: 'Desk' },
    { id: 'new-trade', label: '+ New Propose' },
    { id: 'trade-detail', label: 'Trade Detail' },
    { id: 'trades', label: 'Active Pipeline' },
    { id: 'execution', label: 'Execution Rail' },
    { id: 'approvals', label: 'Approvals' },
    { id: 'regulator', label: 'Regulator' },
    { id: 'auditor', label: 'Auditor' },
  ];

  return (
    <header className="fixed top-8 left-0 right-0 h-16 bg-primary-container z-50 flex items-center justify-between px-margin-lg border-b border-on-primary-fixed-variant/40 shadow-sm">
      <div className="flex items-center gap-space-lg">
        {/* AtomicBridge Brand & Logo with Overlap Lens */}
        <div
          onClick={() => onNavigate('desk')}
          className="flex items-center gap-space-sm cursor-pointer select-none"
        >
          <div className="relative flex items-center w-7 h-5">
            <div className="w-4 h-4 rounded-full bg-[#D9922B] opacity-90"></div>
            <div className="w-4 h-4 rounded-full bg-[#167C8B] opacity-90 -ml-2 mix-blend-screen"></div>
          </div>
          <div className="flex items-baseline gap-space-xs">
            <span className="font-headline-sm text-headline-sm text-on-primary tracking-tight font-medium">
              AtomicBridge
            </span>
            <span className="font-label-sm text-label-sm text-on-primary-container tracking-wider">
              PvP
            </span>
          </div>
        </div>

        <div className="h-5 w-px bg-outline/20 mx-space-xs"></div>

        {/* Top Navigation */}
        <nav className="flex items-center gap-space-xs overflow-x-auto py-1">
          {navItems.map((item) => {
            const isActive = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`font-label-md px-space-md py-1.5 rounded transition-all text-xs whitespace-nowrap ${
                  isActive
                    ? 'bg-primary text-on-primary font-bold shadow-xs'
                    : 'text-on-primary-container hover:text-on-primary hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right Controls: Live status & Operator Dropdown */}
      <div className="flex items-center gap-space-md shrink-0">
        <div className="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
          <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
          <span className="font-amount-sm text-amount-sm text-on-primary font-bold">LIVE</span>
          <span className="text-on-primary-container font-label-sm text-label-sm">•</span>
          <span className="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">
            {orgDisplayName}
          </span>
          <span className="font-label-sm text-label-sm text-outline-variant font-mono" data-bind="msp">
            {me?.msp || 'MSP'}
          </span>
        </div>

        <div className="h-6 w-px bg-on-primary-fixed-variant"></div>

        {/* Active Operator Dropdown */}
        <div className="flex items-center gap-space-sm">
          <div className="text-right">
            <div className="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">
              Active Operator
            </div>
            <select
              data-role="identity"
              value={activeOperator}
              onChange={(e) => onOperatorChange(e.target.value)}
              className="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"
            >
              {me?.identities && me.identities.length > 0 ? (
                me.identities.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))
              ) : (
                <option value="default">{activeOperator || 'default'}</option>
              )}
            </select>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center border border-white/10">
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </div>
        </div>
      </div>
    </header>
  );
};
