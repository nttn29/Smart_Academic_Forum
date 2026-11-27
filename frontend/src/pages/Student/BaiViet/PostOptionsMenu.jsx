import React from 'react';
import { AlertTriangle, Bookmark, Copy, MoreHorizontal } from 'lucide-react';

export default function PostOptionsMenu({
  isOpen,
  onToggle,
  onSavePost,
  onCopyLink,
  onReport
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
      >
        <MoreHorizontal size={18} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1 z-30 text-xs">
          <button
            type="button"
            onClick={onSavePost}
            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
          >
            <Bookmark size={14} />
            <span>Lưu bài viết</span>
          </button>
          <button
            type="button"
            onClick={onCopyLink}
            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
          >
            <Copy size={14} />
            <span>Sao chép liên kết</span>
          </button>
          <div className="border-t border-slate-100 my-1" />
          <button
            type="button"
            onClick={onReport}
            className="w-full px-3 py-2 text-left hover:bg-red-50 text-red-600 flex items-center gap-2 font-medium"
          >
            <AlertTriangle size={14} />
            <span>Báo cáo vi phạm (Report)</span>
          </button>
        </div>
      )}
    </div>
  );
}
