import React from 'react';
import { Image, MessageCircle, Send, Share2, ThumbsUp, X } from 'lucide-react';

export default function PostActions({
  post,
  isAuthenticated,
  quickComment,
  onQuickCommentChange,
  quickCommentImage,
  onQuickCommentImageChange,
  onQuickCommentSubmit,
  onRequireLogin,
  onOpenPostDetail,
  onShowToast,
  onToggleUpvote
}) {
  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    if (onShowToast) onShowToast('Đã sao chép link chia sẻ bài viết!', 'info');
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      if (onShowToast) onShowToast('Kích thước ảnh tối đa là 5MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      onQuickCommentImageChange?.(uploadEvent.target?.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <>
      <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onToggleUpvote}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              post.stats.isUpvoted
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ThumbsUp size={14} className={post.stats.isUpvoted ? 'fill-white' : ''} />
            <span>Hữu ích ({post.stats.upvotes})</span>
          </button>
          <button
            type="button"
            onClick={onOpenPostDetail}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <MessageCircle size={14} />
            <span>Thảo luận ({post.stats.comments})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
        >
          <Share2 size={14} />
          <span className="hidden sm:inline">Chia sẻ</span>
          <span>({post.stats.shares})</span>
        </button>
      </div>

      <div className="px-5 sm:px-6 py-2.5 border-t border-slate-100 bg-white">
        {quickCommentImage && (
          <div className="mb-2 p-1.5 bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-2">
            <img
              src={quickCommentImage}
              alt="Ảnh đính kèm"
              className="w-10 h-10 rounded-md object-cover border border-slate-200"
            />
            <span className="text-[11px] text-slate-500 font-medium">Đã đính kèm 1 ảnh</span>
            <button
              type="button"
              onClick={() => onQuickCommentImageChange?.(null)}
              className="p-1 text-slate-400 hover:text-red-500 rounded-full cursor-pointer"
              title="Xóa ảnh"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder={
              isAuthenticated
                ? 'Viết câu trả lời hoặc thảo luận...'
                : 'Đăng nhập để tham gia thảo luận...'
            }
            readOnly={!isAuthenticated}
            onFocus={() => {
              if (!isAuthenticated) onRequireLogin();
            }}
            value={quickComment}
            onChange={(event) => onQuickCommentChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onQuickCommentSubmit();
            }}
            className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <label
            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 bg-white rounded-lg cursor-pointer transition-colors flex items-center justify-center shrink-0"
            title="Thêm hình ảnh vào bình luận"
          >
            <Image size={15} />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
              onClick={() => {
                if (!isAuthenticated) onRequireLogin();
              }}
            />
          </label>

          <button
            type="button"
            onClick={onQuickCommentSubmit}
            disabled={!quickComment.trim() && !quickCommentImage}
            className="p-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-lg transition-colors cursor-pointer shrink-0"
            title="Gửi câu trả lời"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
