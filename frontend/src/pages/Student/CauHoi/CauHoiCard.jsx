import React from 'react';
import { CheckCircle2, Clock3, MessageCircle, Paperclip, ThumbsUp, XCircle } from 'lucide-react';

export default function CauHoiCard({ question, onOpenDetails }) {
  const attached = question.rawPost?.attachedDoc;

  return (
    <article className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded">
              {question.subject}
            </span>
            {question.status === 'pending' ? (
              <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-300 font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <Clock3 size={11} className="text-amber-600" />
                <span>Chờ quản trị viên duyệt</span>
              </span>
            ) : question.status === 'rejected' ? (
              <span className="text-[10px] bg-red-50 text-red-700 border border-red-300 font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <XCircle size={11} className="text-red-600" />
                <span>Bị từ chối duyệt</span>
              </span>
            ) : question.hasVerified ? (
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded flex items-center gap-1">
                <CheckCircle2 size={11} />
                <span>Xác nhận bởi {question.verifiedBy}</span>
              </span>
            ) : (
              <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <CheckCircle2 size={11} className="text-emerald-600" />
                <span>Đang thảo luận trên bảng tin</span>
              </span>
            )}
            <span className="text-[11px] text-slate-400">{question.time}</span>
          </div>

          <h3 
            onClick={onOpenDetails}
            className="font-extrabold text-sm sm:text-base text-[#0F2942] hover:text-blue-600 transition-colors leading-snug cursor-pointer"
          >
            {question.title}
          </h3>

          {/* Hiển thị tệp đính kèm nếu có */}
          {attached && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg font-medium">
              <Paperclip size={12} className="text-blue-600 shrink-0" />
              <span className="font-semibold text-slate-800 truncate max-w-[240px]">{attached.name}</span>
              <span className="text-[11px] text-slate-400">({attached.size})</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 font-semibold text-slate-700">
            <ThumbsUp size={13} className="text-blue-600" />
            <span>{question.upvotes} hữu ích</span>
          </span>
          <span className="flex items-center gap-1 font-semibold text-slate-700">
            <MessageCircle size={13} className="text-emerald-600" />
            <span>{question.answers} phản hồi</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenDetails}
          className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
        >
          Xem chi tiết & Thảo luận →
        </button>
      </div>
    </article>
  );
}
