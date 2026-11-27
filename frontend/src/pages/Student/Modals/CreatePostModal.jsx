import React from 'react';
import { X } from 'lucide-react';

import PostComposerForm from './PostComposerForm';

export default function CreatePostModal({
  isOpen,
  onClose,
  initialTab = 'question',
  initialData = null,
  onPostCreated,
  onShowToast
}) {
  return (
    <div
      className={
        isOpen
          ? 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200'
          : 'hidden'
      }
      aria-hidden={!isOpen}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col text-left">
        <div className="p-4 bg-[#0F2942] text-white flex items-center justify-between border-b border-[#183a5c]">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-base text-white">Tạo Bài Đăng Mới Trên SAF</h3>
            <span className="text-[10px] bg-[#C8102E] text-white px-2 py-0.5 rounded font-semibold uppercase">
              Học Thuật DTU
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Đóng cửa sổ tạo bài đăng"
          >
            <X size={20} />
          </button>
        </div>

        <PostComposerForm
          postType={initialTab}
          initialData={initialData}
          onClose={onClose}
          onPostCreated={onPostCreated}
          onShowToast={onShowToast}
        />
      </div>
    </div>
  );
}
