import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export default function ForumToastList({ toasts, onRemoveToast }) {
  if (!toasts?.length) return null;

  return (
    <div className="fixed bottom-6 left-6 z-[100000] flex flex-col gap-2 max-w-sm pointer-events-none" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto p-3.5 rounded-xl shadow-xl border flex items-center gap-3 text-xs font-semibold animate-in slide-in-from-bottom-3 duration-200 ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : toast.type === 'error'
                ? 'bg-red-600 text-white border-red-500'
                : toast.type === 'warning'
                  ? 'bg-amber-600 text-white border-amber-500'
                  : 'bg-[#0F2942] text-white border-slate-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle size={16} className="shrink-0" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle size={16} className="shrink-0" />
          ) : (
            <Info size={16} className="shrink-0 text-blue-400" />
          )}
          <span className="flex-1 leading-snug text-left">{toast.message}</span>
          <button
            type="button"
            onClick={() => onRemoveToast(toast.id)}
            className="p-1 hover:opacity-80 cursor-pointer shrink-0"
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
