import React from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';

export default function VerifiedAnswerCard({ answer, onOpenDetails }) {
  return (
    <div className="mx-5 sm:mx-6 mb-4 mt-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-left">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 size={14} className="stroke-[2.5]" />
          </div>
          <span className="text-xs font-black text-emerald-800 tracking-wide uppercase">
            {answer.badgeText}
          </span>
        </div>
        <span className="text-[10px] text-emerald-600 font-medium">{answer.verifiedDate}</span>
      </div>

      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
        {answer.summary}
      </p>

      {answer.solutionSteps && (
        <div className="mt-3 pt-2.5 border-t border-emerald-200/70">
          <p className="text-[11px] font-bold text-emerald-900 mb-1.5">
            Các bước giải quyết do Giảng viên khuyến nghị:
          </p>
          <ul className="text-xs sm:text-sm text-slate-700 space-y-1.5 pl-4 list-disc leading-relaxed">
            {answer.solutionSteps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-emerald-200/50">
        <span className="text-[11px] text-emerald-800 font-semibold italic">
          Đã qua thẩm định học thuật chính thức
        </span>
        <button
          type="button"
          onClick={onOpenDetails}
          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 hover:underline cursor-pointer"
        >
          <span>Xem toàn bộ chi tiết</span>
          <ExternalLink size={12} />
        </button>
      </div>
    </div>
  );
}
