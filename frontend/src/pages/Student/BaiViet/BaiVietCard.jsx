import React, { useEffect, useState } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { Download, ExternalLink, Eye } from 'lucide-react';
import { extractPostLinks } from '../../../utils/postLinks';
import { copyPostPermalink } from '../../../utils/postPermalink';
import { formatPostTime } from '../../../utils/postTime';

import PostActions from './PostActions';
import PostOptionsMenu from './PostOptionsMenu';
import VerifiedAnswerCard from './VerifiedAnswerCard';

function PostBadge({ type }) {
  const badges = {
    question: {
      label: 'CÂU HỎI',
      className: 'bg-red-100 text-[#C8102E] border-red-200',
      dotClassName: 'bg-[#C8102E]'
    },
    article: {
      label: 'BÀI VIẾT HỌC THUẬT',
      className: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      dotClassName: 'bg-emerald-600'
    },
    document: {
      label: 'TÀI LIỆU PDF',
      className: 'bg-blue-100 text-blue-700 border-blue-200',
      dotClassName: 'bg-blue-600'
    }
  };
  const badge = badges[type];

  if (!badge) return null;

  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1 ${badge.className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClassName}`} />
      <span>{badge.label}</span>
    </span>
  );
}

export default function BaiVietCard({
  post,
  isAuthenticated,
  onRequireLogin,
  onOpenPostDetail,
  onOpenPdfModal,
  onOpenReportModal,
  onShowToast,
  onToggleUpvote,
  onAddQuickComment,
  onSubjectSelect
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [quickComment, setQuickComment] = useState('');
  const [quickCommentImage, setQuickCommentImage] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const createdTime = formatPostTime(post.createdAt, nowMs);
  const { nextUpdateAt } = createdTime;

  useEffect(() => {
    if (nextUpdateAt == null) return undefined;
    const delay = Math.max(1, nextUpdateAt - Date.now() + 1);
    const timer = window.setTimeout(() => setNowMs(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [nextUpdateAt]);

  const handleQuickCommentSubmit = async () => {
    const ok = await onAddQuickComment(post.id, quickComment, quickCommentImage);
    if (ok) {
      setQuickComment('');
      setQuickCommentImage(null);
    }
  };

  const handleCopyLink = async () => {
    setIsMenuOpen(false);
    try {
      await copyPostPermalink(post.id);
      onShowToast?.('Đã sao chép liên kết bài viết!', 'info');
    } catch (error) {
      onShowToast?.(error.message, 'error');
    }
  };

  const { bodyText, links: referenceLinks } = extractPostLinks(post.content);

  return (
    <article className="bg-white rounded-xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
      <div className="p-5 sm:p-6 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <AccountAvatar name={post.author.name} src={post.author?.avatar} className="w-10 h-10 ring-1 ring-slate-200" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-[#0F2942] hover:underline cursor-pointer">
                {post.author.name}
              </span>
              <PostBadge type={post.type} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {post.author.role} • {post.author.cohort} •{' '}
              <time
                dateTime={createdTime.iso}
                title={createdTime.exact || undefined}
                className="text-slate-400"
              >
                {createdTime.label}
              </time>
            </p>
          </div>
        </div>

        <PostOptionsMenu
          isOpen={isMenuOpen}
          onToggle={() => setIsMenuOpen((isOpen) => !isOpen)}
          onSavePost={() => {
            setIsMenuOpen(false);
            if (!onRequireLogin()) return;
            if (onShowToast) onShowToast('Đã lưu bài viết vào mục yêu thích!', 'info');
          }}
          onCopyLink={handleCopyLink}
          onReport={() => {
            setIsMenuOpen(false);
            if (onOpenReportModal) onOpenReportModal(post);
          }}
        />
      </div>

      <div className="px-5 sm:px-6 pb-3">
        <h2
          onClick={() => onOpenPostDetail(post)}
          className="font-extrabold text-base text-[#0F2942] hover:text-blue-600 transition-colors cursor-pointer leading-snug mb-2"
        >
          {post.title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line mb-3">
          {bodyText}
        </p>

        {referenceLinks.length > 0 && (
          <div className="mb-3 space-y-1.5">
            {referenceLinks.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-blue-50/70 hover:bg-blue-50 border border-blue-200/80 transition-colors group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <ExternalLink size={13} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-blue-700 group-hover:underline truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.host}</p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-blue-600 shrink-0">Mở liên kết</span>
              </a>
            ))}
          </div>
        )}

        {post.imageUrl && (
          <div className="mb-3">
            <img
              src={post.imageUrl}
              alt="Hình ảnh bài đăng"
              className="max-h-72 w-full object-cover rounded-xl border border-slate-200 cursor-pointer"
              onClick={() => onOpenPostDetail(post)}
            />
          </div>
        )}

        {post.attachedDoc && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-red-100 text-[#C8102E] flex items-center justify-center font-bold text-xs shrink-0">
                {post.attachedDoc.format || 'DOC'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{post.attachedDoc.name}</p>
                <p className="text-[11px] text-slate-400">{post.attachedDoc.size}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenPdfModal({
                    title: post.attachedDoc.name,
                    format: post.attachedDoc.format || 'PDF',
                    size: post.attachedDoc.size,
                    url: post.attachedDoc.url
                  })
                }
                className="px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <Eye size={13} />
                <span>Xem nhanh</span>
              </button>
              {post.attachedDoc.url ? (
                <a
                  href={post.attachedDoc.url}
                  download={post.attachedDoc.name}
                  className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer"
                  title="Tải xuống"
                >
                  <Download size={14} />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireLogin()) return;
                    if (onShowToast) {
                      onShowToast(`Bắt đầu tải ${post.attachedDoc.name}`, 'info');
                    }
                  }}
                  className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer"
                  title="Tải xuống"
                >
                  <Download size={14} />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {post.tags.map((tag) => (
            <span
              key={tag}
              onClick={() => onSubjectSelect(tag.replace('#', ''))}
              className="text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 rounded-full cursor-pointer transition-colors"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {post.verifiedAnswer && (
        <VerifiedAnswerCard
          answer={post.verifiedAnswer}
          onOpenDetails={() => onOpenPostDetail(post)}
        />
      )}

      <PostActions
        post={post}
        isAuthenticated={isAuthenticated}
        quickComment={quickComment}
        onQuickCommentChange={setQuickComment}
        quickCommentImage={quickCommentImage}
        onQuickCommentImageChange={setQuickCommentImage}
        onQuickCommentSubmit={handleQuickCommentSubmit}
        onRequireLogin={onRequireLogin}
        onOpenPostDetail={() => onOpenPostDetail(post)}
        onCopyLink={handleCopyLink}
        onShowToast={onShowToast}
        onToggleUpvote={() => onToggleUpvote(post.id)}
      />
    </article>
  );
}
