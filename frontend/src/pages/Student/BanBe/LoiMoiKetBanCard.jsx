import React from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { Check, X } from 'lucide-react';

export default function LoiMoiKetBanCard({ request, onAccept, onReject }) {
  return (
    <article className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <AccountAvatar name={request.name} className="w-11 h-11 ring-1 ring-slate-200" />
        <div className="min-w-0">
          <h4 className="font-bold text-sm text-[#0F2942]">{request.name}</h4>
          <p className="text-xs text-slate-500">
            {request.major} • {request.faculty}
          </p>
          <p className="text-xs text-slate-700 mt-1 italic bg-slate-50 p-2 rounded-lg border border-slate-100">
            "{request.message}"
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
        <button
          type="button"
          onClick={onAccept}
          className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow-sm"
        >
          <Check size={14} />
          <span>Đồng ý</span>
        </button>
        <button
          type="button"
          onClick={onReject}
          className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer"
        >
          <X size={14} />
          <span>Từ chối</span>
        </button>
      </div>
    </article>
  );
}
