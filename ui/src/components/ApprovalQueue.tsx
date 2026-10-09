import React, { useState } from 'react';
import { ToastMessage } from '../types';
import { ScreenId } from './Header';

interface ApprovalQueueProps {
  onNavigate: (screen: ScreenId) => void;
  onToast: (toast: ToastMessage) => void;
}

export const ApprovalQueue: React.FC<ApprovalQueueProps> = ({ onNavigate, onToast }) => {
  const [filter, setFilter] = useState<'action' | 'cosigned' | 'disputed'>('action');
  const [approvedMap, setApprovedMap] = useState<Record<string, boolean>>({});

  const handleCoSign = (ticketId: string) => {
    setApprovedMap((prev) => ({ ...prev, [ticketId]: true }));
    onToast({
      id: String(Date.now()),
      type: 'success',
      title: 'Dual Authorization Co-Signed',
      message: `Approver 2 key applied to ticket ${ticketId}. Cryptographic threshold met.`,
      txId: `0x7b4a...${ticketId}`,
      timestamp: Date.now(),
    });
  };

  const handleReject = (ticketId: string) => {
    onToast({
      id: String(Date.now()),
      type: 'refused',
      title: 'Authorization Rejected',
      message: `Approver declined ticket ${ticketId}. Refusal record committed.`,
      reasonCode: 'APPROVER_REJECT',
      ruleVersion: 1,
      timestamp: Date.now(),
    });
  };

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="px-8 py-6 w-full max-w-[1600px] mx-auto space-y-6">
        {/* Operational Threshold Banner */}
        <div className="bg-surface-container-lowest p-5 rounded-[14px] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#D3DBD9]">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-[6px] bg-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[20px]">
                verified_user
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Dual-key authorization protocol
                </span>
                <span className="font-label-sm text-xs px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-semibold">
                  Protocol active
                </span>
              </div>
              <p className="font-body-md text-xs text-on-surface-variant mt-0.5">
                Dual authorization required for wholesale trades exceeding SGD 10,000,000 / INR 638,000,000 under MAS-RBI bilateral settlement treaty.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0 bg-surface-container-low px-4 py-2.5 rounded-[6px] border border-[#D3DBD9]/60">
            <div className="flex flex-col text-right">
              <span className="font-label-sm text-[11px] text-outline">Active operator key slot</span>
              <span className="font-label-md text-xs font-bold text-primary">
                Approver 2 of 2 : Senior Treasury Officer
              </span>
            </div>
            <div className="w-7 h-7 rounded-full bg-secondary text-on-secondary flex items-center justify-center font-label-sm text-xs font-bold">
              YT
            </div>
          </div>
        </div>

        {/* Main Grid: Left Queue (8 cols) & Right Inspection (4 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-6">
            {/* Filter Bar */}
            <div className="bg-surface-container-lowest p-4 rounded-[14px] flex items-center justify-between shadow-sm border border-[#D3DBD9]">
              <div className="flex items-center gap-3">
                <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Pending dual authorization
                </span>
                <span className="font-label-md text-xs px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary font-bold">
                  2 trades pending
                </span>
              </div>
              <div className="bg-surface-container-low p-1 rounded-[6px] flex items-center gap-1 font-label-sm text-xs border border-[#D3DBD9]">
                <button
                  onClick={() => setFilter('action')}
                  className={`px-3 py-1 rounded transition-all font-semibold ${
                    filter === 'action'
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Action required (2)
                </button>
                <button
                  onClick={() => setFilter('cosigned')}
                  className={`px-3 py-1 rounded transition-all ${
                    filter === 'cosigned'
                      ? 'bg-surface-container-lowest text-primary shadow-xs font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Co-signed (5)
                </button>
                <button
                  onClick={() => setFilter('disputed')}
                  className={`px-3 py-1 rounded transition-all ${
                    filter === 'disputed'
                      ? 'bg-surface-container-lowest text-primary shadow-xs font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Disputed (0)
                </button>
              </div>
            </div>

            {/* Ticket 1: AT-2025-0902 */}
            <div className="bg-surface-container-lowest rounded-[14px] p-6 shadow-sm space-y-5 border border-[#D3DBD9]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-headline-md text-headline-md text-primary tracking-tight font-bold">
                      Trade #AT-2025-0902
                    </span>
                    <span className="font-label-sm text-xs px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold">
                      {approvedMap['AT-2025-0902']
                        ? 'Dual keys validated: ready for settle'
                        : 'Escrow locked: awaiting key 2'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-body-sm text-xs text-on-surface-variant">
                    <span>Bank B1 (SGD Sovereign Escrow)</span>
                    <span className="text-outline">↔</span>
                    <span>Bank A1 (INR Central Escrow)</span>
                  </div>
                </div>

                {/* Overlap Lens Status */}
                <div className="flex items-center gap-3 bg-surface-container-low px-3 py-2 rounded-[6px] border border-[#D3DBD9]">
                  <div className="relative w-11 h-6 flex items-center">
                    <div className="w-6 h-6 rounded-full bg-[#D9922B] opacity-90 absolute left-0 flex items-center justify-center">
                      <span className="text-[10px] text-white font-bold leading-none">₹</span>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full absolute right-0 flex items-center justify-center transition-all ${
                        approvedMap['AT-2025-0902']
                          ? 'bg-[#167C8B] text-white'
                          : 'border-2 border-dashed border-[#167C8B] bg-white text-[#0F5560]'
                      }`}
                    >
                      <span className="text-[10px] font-bold leading-none">S$</span>
                    </div>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="font-label-sm text-[10px] text-outline">Overlap lens status</span>
                    <span className="font-label-md text-xs text-on-surface font-bold">
                      {approvedMap['AT-2025-0902'] ? '2 of 2 validated' : '1 of 2 validated'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Currency Exchange Values */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-surface-container-low p-4 rounded-[6px] border border-[#D3DBD9]">
                <div>
                  <span className="font-label-sm text-xs text-outline block">Debit Singapore dollar (SGD)</span>
                  <div className="font-amount-lg text-lg text-[#0F5560] font-bold tabular-nums mt-0.5">
                    S$ 12,000,000.00
                  </div>
                </div>
                <div>
                  <span className="font-label-sm text-xs text-outline block">Credit Indian rupee (INR)</span>
                  <div className="font-amount-lg text-lg text-[#8A5A0B] font-bold tabular-nums mt-0.5">
                    ₹ 766,106,400.00
                  </div>
                </div>
                <div>
                  <span className="font-label-sm text-xs text-outline block">Agreed Corridor Rate</span>
                  <div className="font-amount-lg text-lg text-primary font-bold tabular-nums mt-0.5">
                    1 SGD = 63.8422 INR
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => handleReject('AT-2025-0902')}
                  className="px-4 py-2 border border-[#B5413A] text-[#B5413A] rounded-[6px] text-xs font-bold hover:bg-red-50 transition-colors"
                >
                  Reject with Refusal Log
                </button>
                <button
                  onClick={() => handleCoSign('AT-2025-0902')}
                  disabled={approvedMap['AT-2025-0902']}
                  className="px-6 py-2 bg-primary text-white rounded-[6px] text-xs font-bold hover:bg-primary-container transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">verified</span>
                  <span>
                    {approvedMap['AT-2025-0902']
                      ? 'Co-Signed & Authorized'
                      : 'Co-sign with Hardware Key'}
                  </span>
                </button>
              </div>
            </div>

            {/* Ticket 2: AT-2025-0908 */}
            <div className="bg-surface-container-lowest rounded-[14px] p-6 shadow-sm space-y-5 border border-[#D3DBD9]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-headline-md text-headline-md text-primary tracking-tight font-bold">
                      Trade #AT-2025-0908
                    </span>
                    <span className="font-label-sm text-xs px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold">
                      {approvedMap['AT-2025-0908']
                        ? 'Dual keys validated: ready for settle'
                        : 'Escrow locked: awaiting key 2'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-body-sm text-xs text-on-surface-variant">
                    <span>Bank A1 (Mumbai Desk)</span>
                    <span className="text-outline">↔</span>
                    <span>Bank B1 (Singapore Desk)</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-surface-container-low px-3 py-2 rounded-[6px] border border-[#D3DBD9]">
                  <div className="text-right">
                    <span className="font-label-sm text-[10px] text-outline">Threshold Check</span>
                    <span className="font-label-md text-xs text-on-surface font-bold block">
                      {approvedMap['AT-2025-0908'] ? '2 of 2 validated' : '1 of 2 validated'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-surface-container-low p-4 rounded-[6px] border border-[#D3DBD9]">
                <div>
                  <span className="font-label-sm text-xs text-outline block">Value Leg A</span>
                  <div className="font-amount-lg text-lg text-[#8A5A0B] font-bold tabular-nums mt-0.5">
                    ₹ 957,633,000.00
                  </div>
                </div>
                <div>
                  <span className="font-label-sm text-xs text-outline block">Value Leg B</span>
                  <div className="font-amount-lg text-lg text-[#0F5560] font-bold tabular-nums mt-0.5">
                    S$ 15,000,000.00
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => handleReject('AT-2025-0908')}
                  className="px-4 py-2 border border-[#B5413A] text-[#B5413A] rounded-[6px] text-xs font-bold hover:bg-red-50 transition-colors"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleCoSign('AT-2025-0908')}
                  disabled={approvedMap['AT-2025-0908']}
                  className="px-6 py-2 bg-primary text-white rounded-[6px] text-xs font-bold hover:bg-primary-container transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">verified</span>
                  <span>
                    {approvedMap['AT-2025-0908']
                      ? 'Co-Signed & Authorized'
                      : 'Co-sign Ticket'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Inspection & Compliance Pane */}
          <aside className="xl:col-span-4 bg-surface-container-lowest rounded-[14px] p-5 shadow-sm space-y-4 border border-[#D3DBD9]">
            <div className="flex items-center justify-between pb-3 border-b border-[#D3DBD9]">
              <h3 className="font-headline-sm text-sm font-bold text-primary">
                Multi-Sig Key Slot Inspector
              </h3>
              <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-mono font-bold">
                HSM Slot 2
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-outline">Key Slot 1 (Trader Proposer):</span>
                  <span className="font-bold text-emerald-700">Signed (OK)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">Key Slot 2 (Approver Officer):</span>
                  <span className="font-bold text-amber-700">Awaiting Signoff</span>
                </div>
              </div>

              <div className="p-3 bg-surface-container-low rounded border border-[#D3DBD9] space-y-1.5">
                <div className="font-bold text-primary">Sanctions & AML Compliance:</div>
                <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Screened against MAS & RBI Sanctions Lists (Clear)</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
