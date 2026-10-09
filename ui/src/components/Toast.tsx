import React from 'react';
import { ToastMessage } from '../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      data-toast
      className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none select-none"
    >
      {toasts.map((toast) => {
        let borderClass = 'border-emerald-500 bg-white text-slate-800';
        let iconName = 'check_circle';
        let iconColor = 'text-emerald-600';
        let badge = null;

        if (toast.type === 'refused') {
          borderClass = 'border-amber-500 bg-amber-50 text-slate-900';
          iconName = 'warning';
          iconColor = 'text-amber-600';
          badge = (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-amber-200 text-amber-900">
              REFUSED (Committed)
            </span>
          );
        } else if (toast.type === 'error') {
          borderClass = 'border-red-500 bg-red-50 text-slate-900';
          iconName = 'error';
          iconColor = 'text-red-600';
        } else if (toast.type === 'success') {
          borderClass = 'border-emerald-500 bg-white text-slate-900';
          iconName = 'task_alt';
          iconColor = 'text-emerald-600';
          badge = (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-emerald-100 text-emerald-800">
              LEDGER OK
            </span>
          );
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-lg border-l-4 shadow-xl flex items-start gap-3 transition-all duration-300 animate-slide-up ${borderClass}`}
          >
            <span className={`material-symbols-outlined text-[24px] shrink-0 mt-0.5 ${iconColor}`}>
              {iconName}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline-sm text-xs font-bold text-primary">{toast.title}</span>
                {badge}
              </div>
              <p className="font-body-sm text-xs mt-1 text-slate-700 break-words">{toast.message}</p>
              {toast.txId && (
                <div className="mt-1 text-[11px] font-mono text-slate-500 flex items-center gap-1">
                  <span>Tx:</span>
                  <span className="font-semibold text-slate-700 truncate max-w-[280px]">
                    {toast.txId}
                  </span>
                </div>
              )}
              {toast.reasonCode && (
                <div className="mt-1 text-[11px] font-mono text-amber-800">
                  Code: <strong className="font-bold">{toast.reasonCode}</strong>
                  {toast.ruleVersion !== undefined && ` (Rule v${toast.ruleVersion})`}
                </div>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
