import React, { useState } from 'react';
import { Image, Send, X } from 'lucide-react';

export default function CommentForm({ onRequireLogin, onSubmitComment }) {
  const [commentInput, setCommentInput] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Kích thước ảnh tối đa là 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setSelectedImage(event.target?.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || (!commentInput.trim() && !selectedImage)) return;
    setIsSubmitting(true);
    try {
      const success = await onSubmitComment(commentInput, selectedImage, null);
      if (success) {
        setCommentInput('');
        setSelectedImage(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-3 bg-slate-50 border-t border-slate-200">
      {selectedImage && (
        <div className="mb-2 p-1.5 bg-white border border-slate-200 rounded-xl inline-flex items-center gap-2 shadow-xs">
          <img
            src={selectedImage}
            alt="Đính kèm"
            className="w-12 h-12 rounded-lg object-cover border border-slate-100"
          />
          <span className="text-[11px] text-slate-500 font-medium pr-1">Đã chọn 1 ảnh</span>
          <button
            type="button"
            onClick={() => setSelectedImage(null)}
            className="p-1 text-slate-400 hover:text-red-500 rounded-full cursor-pointer"
            title="Xóa ảnh"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Nhập câu trả lời hoặc trao đổi thêm..."
          value={commentInput}
          onChange={(event) => setCommentInput(event.target.value)}
          onFocus={() => onRequireLogin()}
          className="flex-1 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />

        <label
          className="p-2.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 bg-white rounded-xl cursor-pointer transition-colors flex items-center justify-center shrink-0"
          title="Thêm hình ảnh vào câu trả lời"
        >
          <Image size={18} />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageChange}
            onClick={() => onRequireLogin()}
          />
        </label>

        <button
          type="submit"
          disabled={isSubmitting || (!commentInput.trim() && !selectedImage)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shrink-0"
        >
          <Send size={14} />
          <span>Gửi</span>
        </button>
      </div>
    </form>
  );
}
