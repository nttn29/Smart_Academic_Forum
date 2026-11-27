import { apiFetch as fetch } from '../../../services/apiFetch.js';
import React, { useState } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { FileText, HelpCircle, Paperclip } from 'lucide-react';

import BaiVietCard from './BaiVietCard';
import BaiVietFilterBar from './BaiVietFilterBar';

export default function FeedView({
  accountProfile,
  isAuthenticated,
  posts,
  setPosts,
  onRequireLogin,
  onOpenCreatePost,
  onOpenPostDetail,
  onOpenPdfModal,
  onOpenReportModal,
  onShowToast,
  searchQuery = ''
}) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const filteredPosts = posts
    .filter((post) => {
      if (searchQuery && searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        if (q.startsWith('#')) {
          const tagOrSubject = q.substring(1).trim();
          if (tagOrSubject) {
            const matchSub = (post.subjectCode || '').toLowerCase().includes(tagOrSubject);
            const matchTag = Array.isArray(post.tags) && post.tags.some((t) => String(t).toLowerCase().includes(tagOrSubject));
            const matchTitle = (post.title || '').toLowerCase().includes(tagOrSubject);
            if (!matchSub && !matchTag && !matchTitle) return false;
          }
        } else {
          const matchTitle = (post.title || '').toLowerCase().includes(q);
          const matchContent = (post.content || '').toLowerCase().includes(q);
          const matchSub = (post.subjectCode || '').toLowerCase().includes(q);
          const matchAuthor = (post.author?.name || '').toLowerCase().includes(q);
          if (!matchTitle && !matchContent && !matchSub && !matchAuthor) return false;
        }
      }

      // BẢNG TIN: Chỉ hiển thị bài viết đã được quản trị viên duyệt
      if (post.status && post.status !== 'approved') return false;
      if (activeFilter === 'question' && post.type !== 'question') return false;
      if (activeFilter === 'article' && post.type !== 'article') return false;
      if (activeFilter === 'document' && post.type !== 'document') return false;
      if (activeFilter === 'verified' && !post.verifiedAnswer) return false;

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'upvotes') return b.stats.upvotes - a.stats.upvotes;
      if (sortBy === 'comments') return b.stats.comments - a.stats.comments;
      return 0;
    });

  const handleToggleUpvote = async postId => {
    if (!onRequireLogin()) return;
    const post = posts.find(item => item.id === postId);
    const liked = !post?.stats?.isUpvoted;
    try {
      const response = await fetch('/api/posts/' + postId + (liked ? '/upvote' : '/unlike'), { method: 'POST' });
      if (!response.ok) throw new Error('Không thể lưu lượt đánh giá.');
      const saved = await response.json();
      setPosts(items => items.map(item => item.id === postId ? { ...item, stats: { ...item.stats, isUpvoted: saved.isUpvoted, upvotes: saved.upvotes } } : item));
      window.dispatchEvent(new CustomEvent('saf-post-upvoted', { detail: { postId, upvotesCount: saved.upvotes, isUpvoted: saved.isUpvoted } }));
    } catch (error) { onShowToast?.(error.message, 'error'); }
  };

  const handleAddQuickComment = async (postId, text, image) => {
    if (!onRequireLogin() || (!text?.trim() && !image)) return false;
    try {
      const response = await fetch('/api/posts/' + postId + '/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text?.trim(), imageUrl: image }) });
      if (!response.ok) throw new Error('Không thể lưu bình luận.');
      const saved = await response.json(); const comment = { ...saved, author: saved.authorName, avatar: saved.authorAvatar, role: saved.authorRole };
      setPosts(items => items.map(post => post.id === postId ? { ...post, stats: { ...post.stats, comments: (post.stats?.comments || 0) + 1 }, comments: [...(post.comments || []), comment] } : post));
      onShowToast?.('Đã lưu bình luận.', 'success'); return true;
    } catch (error) { onShowToast?.(error.message, 'error'); return false; }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-3">
          <AccountAvatar name={accountProfile?.fullName || accountProfile?.name || 'Bạn'} src={accountProfile?.avatarUrl || accountProfile?.avatar} className="w-10 h-10 ring-2 ring-blue-500/70" />
          <button
            type="button"
            onClick={() => onOpenCreatePost('question')}
            className="flex-1 min-w-0 bg-slate-100 hover:bg-slate-200/80 text-slate-500 hover:text-slate-700 text-xs sm:text-sm text-left py-2.5 px-4 rounded-xl border border-slate-200 transition-colors cursor-pointer"
          >
            Bạn đang nghĩ gì? Chia sẻ câu hỏi, bài viết hoặc tài liệu học tập...
          </button>
          <button
            type="button"
            onClick={() => onOpenCreatePost('article')}
            className="shrink-0 p-2.5 rounded-xl text-emerald-600 hover:bg-emerald-50 transition-colors"
            title="Viết bài"
            aria-label="Viết bài"
          >
            <FileText size={19} />
          </button>
          <button
            type="button"
            onClick={() => onOpenCreatePost('document')}
            className="shrink-0 p-2.5 rounded-xl text-blue-600 hover:bg-blue-50 transition-colors"
            title="Đính kèm tài liệu"
            aria-label="Đính kèm tài liệu"
          >
            <Paperclip size={19} />
          </button>
        </div>
      </div>
      <BaiVietFilterBar
        activeFilter={activeFilter}
        onFilterChange={(filter) => {
          if (!isAuthenticated && filter !== 'all') {
            onRequireLogin?.();
            return;
          }
          setActiveFilter(filter);
        }}
        sortBy={sortBy}
        onSortChange={(nextSort) => {
          if (!isAuthenticated) {
            onRequireLogin?.();
            return;
          }
          setSortBy(nextSort);
        }}
        isAuthenticated={isAuthenticated}
        onRequireLogin={onRequireLogin}
      />

      <div className="space-y-5">
        {filteredPosts.length === 0 ? (
          <div className="bg-white rounded-xl p-8 border border-slate-200 text-center">
            <HelpCircle size={40} className="mx-auto text-slate-300 mb-2" />
            <h4 className="font-bold text-slate-700">Không tìm thấy bài đăng phù hợp</h4>
            <p className="text-xs text-slate-500 mt-1">
              Hãy thử chọn lại bộ lọc hoặc là người đầu tiên đặt câu hỏi trong môn học này!
            </p>
            <button
              type="button"
              onClick={() => onOpenCreatePost('question')}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Đặt câu hỏi ngay
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => (
            <BaiVietCard
              key={post.id}
              post={post}
              isAuthenticated={isAuthenticated}
              onRequireLogin={onRequireLogin}
              onOpenPostDetail={onOpenPostDetail}
              onOpenPdfModal={onOpenPdfModal}
              onOpenReportModal={onOpenReportModal}
              onShowToast={onShowToast}
              onToggleUpvote={handleToggleUpvote}
              onAddQuickComment={handleAddQuickComment}
            />
          ))
        )}
      </div>
    </div>
  );
}
