import { apiFetch as fetch } from '../../../services/apiFetch.js';
import React, { useState, useEffect } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { ExternalLink, Eye, Share2, ThumbsUp, X, ArrowLeft } from 'lucide-react';
import { extractPostLinks } from '../../../utils/postLinks';
import { copyPostPermalink } from '../../../utils/postPermalink';
import { formatPostTime } from '../../../utils/postTime';

import { currentUser } from '../Data/forumData';
import CommentForm from './CommentForm';
import CommentThread from './CommentThread';

const cleanText = (str) => {
  if (!str) return '';
  return String(str)
    .replace(/Tr\?n Trung Ki\?n/g, 'Trần Trung Kiên')
    .replace(/Tr\?n/g, 'Trần')
    .replace(/Ki\?n/g, 'Kiên')
    .replace(/Nguy\?n Minh Nh\?t/g, 'Nguyễn Minh Nhật')
    .replace(/Nguy\?n/g, 'Nguyễn')
    .replace(/Nh\?t/g, 'Nhật')
    .replace(/Theo b\?n/g, 'Theo bạn')
    .replace(/vi\?c/g, 'việc')
    .replace(/l\?a ch\?n/g, 'lựa chọn')
    .replace(/ng\?n ng\?/g, 'ngôn ngữ')
    .replace(/l\?p tr\?nh/g, 'lập trình')
    .replace(/ph\? h\?p/g, 'phù hợp')
    .replace(/ph\?t tri\?n/g, 'phát triển')
    .replace(/ph\?n m\?m/g, 'phần mềm')
    .replace(/b\?o tr\?/g, 'bảo trì')
    .replace(/qu\?n l\?/g, 'quản lý')
    .replace(/gi\?i th\?ch/g, 'giải thích')
    .replace(/s\? l\?a ch\?n/g, 'sự lựa chọn');
};

export default function PostDetailModal({
  isOpen,
  onClose,
  post,
  onOpenPdfModal,
  onShowToast,
  onRequireLogin,
  isLecturer = false,
  lecturerProfile = null,
  onToggleVerify = null
}) {
  const isCurrentLecturer = isLecturer || (() => {
    try {
      const role = sessionStorage.getItem('saf-auth-role');
      return role === 'lecturer' || window.location.pathname.includes('/giang-vien');
    } catch { return false; }
  })();

  const activeLecturerProfile = lecturerProfile || (() => {
    try {
      return JSON.parse(sessionStorage.getItem('saf-account-profile') || '{}');
    } catch { return {}; }
  })();

  const checkLogin = () => {
    if (isCurrentLecturer) return true;
    if (onRequireLogin) return onRequireLogin();
    return true;
  };

  const [commentsList, setCommentsList] = useState(post?.comments || []);
  const [isUpvoted, setIsUpvoted] = useState(post?.stats?.isUpvoted || false);
  const [upvotesCount, setUpvotesCount] = useState(post?.stats?.upvotes || 0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const publishedTime = formatPostTime(post?.createdAt, nowMs);
  const { nextUpdateAt } = publishedTime;

  useEffect(() => {
    if (!isOpen || nextUpdateAt == null) return undefined;
    const delay = Math.max(1, nextUpdateAt - Date.now() + 1);
    const timer = window.setTimeout(() => setNowMs(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [isOpen, nextUpdateAt]);

  // Đồng bộ bình luận và dữ liệu khi mở modal hoặc post thay đổi
  useEffect(() => {
    if (!post) return;
    setCommentsList(Array.isArray(post.comments) ? post.comments : []);
    setIsUpvoted(post.stats?.isUpvoted || false);
    setUpvotesCount(post.stats?.upvotes || 0);

    // Tự động tải bình luận mới nhất từ backend database
    if (post.id && !isNaN(Number(post.id))) {
      fetch(`/api/posts/${post.id}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.comments)) {
            setCommentsList(data.comments);
          }
          if (data?.stats) {
            if (typeof data.stats.isUpvoted === 'boolean') setIsUpvoted(data.stats.isUpvoted);
            if (typeof data.stats.upvotes === 'number') setUpvotesCount(data.stats.upvotes);
          }
        })
        .catch((err) => console.warn('Lỗi tải chi tiết bình luận:', err));
    }
  }, [post, isOpen]);

  // Lắng nghe sự kiện Giảng viên trả lời câu hỏi theo thời gian thực
  useEffect(() => {
    const handleRealtimeComment = (e) => {
      if (!e.detail || !post) return;
      const { postTitle, postId, comment } = e.detail;
      const isMatch =
        (postId && String(post.id) === String(postId)) ||
        (postTitle && post.title && postTitle.trim().toLowerCase() === post.title.trim().toLowerCase());

      if (isMatch && comment) {
        setCommentsList((prev) => {
          if (prev.some((c) => String(c.id) === String(comment.id) && c.content === comment.content)) {
            return prev;
          }
          return [...prev, comment];
        });
      }
    };

    window.addEventListener('saf-comment-added', handleRealtimeComment);
    return () => window.removeEventListener('saf-comment-added', handleRealtimeComment);
  }, [post]);

  // Lắng nghe sự kiện Like comment và Upvote post realtime
  useEffect(() => {
    const handleCommentLiked = (e) => {
      if (!e.detail?.commentId) return;
      const { commentId, likesCount } = e.detail;
      setCommentsList((prev) =>
        prev.map((c) =>
          String(c.id) === String(commentId)
            ? { ...c, upvotesCount: likesCount, likes: likesCount }
            : c
        )
      );
    };

    const handlePostUpvoted = (e) => {
      if (!e.detail || !post) return;
      if (String(e.detail.postId) === String(post.id)) {
        setUpvotesCount(e.detail.upvotesCount);
      }
    };

    window.addEventListener('saf-comment-liked', handleCommentLiked);
    window.addEventListener('saf-post-upvoted', handlePostUpvoted);
    return () => {
      window.removeEventListener('saf-comment-liked', handleCommentLiked);
      window.removeEventListener('saf-post-upvoted', handlePostUpvoted);
    };
  }, [post]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !post) return null;

  const { bodyText: detailBodyText, links: detailReferenceLinks } = extractPostLinks(cleanText(post.content));

  const handleToggleUpvote = async () => {
    if (!checkLogin()) return;
    const newUpvoted = !isUpvoted;
    const newCount = newUpvoted ? upvotesCount + 1 : Math.max(0, upvotesCount - 1);
    setIsUpvoted(newUpvoted);
    setUpvotesCount(newCount);

    if (post.id && !isNaN(Number(post.id))) {
      try {
        await fetch(`/api/posts/${post.id}/${newUpvoted ? 'upvote' : 'unlike'}`, { method: 'POST' });
      } catch (e) {
        console.warn('Lỗi gọi API upvote/unlike post:', e);
      }
    }

    window.dispatchEvent(new CustomEvent('saf-post-upvoted', {
      detail: { postId: post.id, upvotesCount: newCount, isUpvoted: newUpvoted }
    }));
  };

  const handleVerifyAnswer = async (cmt, newStatus) => {
    const lecturerName = activeLecturerProfile.fullName || activeLecturerProfile.name || 'Giảng viên';
    if (onToggleVerify) {
      onToggleVerify(cmt, newStatus);
    } else if (post.id) {
      try {
        await fetch(`/api/posts/${post.id}/comments/${cmt.id}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verified: newStatus,
            lecturerName,
            lecturerCode: 'GV-00128'
          })
        });
      } catch (e) {
        console.warn('Lỗi gọi API verify comment:', e);
      }
    }

    setCommentsList((prev) =>
      prev.map((c) => {
        if (String(c.id) === String(cmt.id)) {
          return {
            ...c,
            isVerifiedChoice: newStatus,
            isVerified: newStatus,
            verifiedBy: newStatus ? lecturerName : null
          };
        }
        return c;
      })
    );

    window.dispatchEvent(
      new CustomEvent('saf-answer-verified', {
        detail: {
          postId: post.id,
          commentId: cmt.id,
          isVerified: newStatus
        }
      })
    );
  };

  const handleAddComment = async (commentInput, commentImage, parentCommentId = null) => {
    if (!checkLogin()) return false;
    if (!commentInput?.trim() && !commentImage) return false;

    let authorName = 'Sinh viên';
    let authorId = '29204665230';
    let authorRole = 'student';
    let authorAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128';

    if (isCurrentLecturer) {
      authorRole = 'lecturer';
      authorName = activeLecturerProfile.name || 'ThS. Nguyễn Minh Nhật';
      authorId = 'GV-00128';
      authorAvatar = activeLecturerProfile.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128';
    } else {
      const userProfile = (() => {
        try {
          return JSON.parse(sessionStorage.getItem('saf-student-profile') || '{}');
        } catch {
          return {};
        }
      })();
      authorName = (userProfile.fullName || currentUser.name || 'Sinh viên')
        .replace(/Tr\?n/g, 'Trần')
        .replace(/Ki\?n/g, 'Kiên')
        .replace(/\?/g, 'ầ');
      authorId = userProfile.studentId || currentUser.studentId || '29204665230';
      authorAvatar = userProfile.avatarUrl || currentUser.avatar;
    }

    const normalizedParentId =
      parentCommentId !== null && parentCommentId !== undefined && String(parentCommentId).trim() !== ''
        ? parentCommentId
        : null;
    const numericParentId =
      normalizedParentId !== null && !isNaN(Number(normalizedParentId))
        ? Number(normalizedParentId)
        : null;

    const newComment = {
      id: `cmt_${Date.now()}`,
      parentCommentId: numericParentId ?? normalizedParentId,
      author: authorName,
      authorName,
      avatar: authorAvatar,
      authorAvatar,
      role: authorRole,
      authorRole,
      content: (commentInput || '').trim(),
      imageUrl: commentImage || null,
      time: 'Vừa xong',
      createdAt: new Date().toISOString()
    };

    // Gửi lên backend DB nếu post có id số
    if (post.id && !isNaN(Number(post.id))) {
      try {
        const res = await fetch(`/api/posts/${post.id}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            parentCommentId: numericParentId,
            content: (commentInput || '').trim(),
            imageUrl: commentImage || null,
            authorId: String(authorId),
            authorName,
            authorRole,
            authorAvatar
          })
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          onShowToast?.(errBody.message || 'Không thể lưu bình luận. Vui lòng thử lại.', 'error');
          return false;
        }
        const savedData = await res.json();
        if (savedData) {
          if (savedData.id) newComment.id = savedData.id;
          if (savedData.parentCommentId !== undefined) {
            newComment.parentCommentId = savedData.parentCommentId;
          }
          if (savedData.createdAt) newComment.createdAt = savedData.createdAt;
          if (savedData.authorName) {
            newComment.author = savedData.authorName;
            newComment.authorName = savedData.authorName;
          }
          if (savedData.authorRole) {
            newComment.role = savedData.authorRole;
            newComment.authorRole = savedData.authorRole;
          }
          if (savedData.authorAvatar) {
            newComment.avatar = savedData.authorAvatar;
            newComment.authorAvatar = savedData.authorAvatar;
          }
        }
      } catch (e) {
        console.warn('Lỗi gửi bình luận lên backend:', e);
        onShowToast?.('Không thể kết nối máy chủ để lưu bình luận.', 'error');
        return false;
      }
    }

    setCommentsList((previousComments) => [...previousComments, newComment]);

    try {
      localStorage.setItem('saf_last_comment_event', JSON.stringify({
        postId: post.id,
        postTitle: post.title,
        comment: newComment,
        timestamp: Date.now()
      }));
    } catch {}

    // Đồng bộ vào localStorage saf_custom_posts để đồng bộ ngay lập tức sang cả tab Giảng viên
    try {
      const customPosts = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
      let matched = false;
      const updated = customPosts.map(p => {
        const isMatch = (post.id && String(p.id) === String(post.id)) ||
                        (p.title && post.title && p.title.trim().toLowerCase() === post.title.trim().toLowerCase());
        if (isMatch) {
          matched = true;
          const prevComments = Array.isArray(p.comments) ? p.comments : [];
          const newCount = Math.max(Number(p.stats?.comments) || 0, Number(p.commentsCount) || 0, prevComments.length) + 1;
          return {
            ...p,
            commentsCount: newCount,
            stats: { ...p.stats, comments: newCount },
            comments: [...prevComments, newComment]
          };
        }
        return p;
      });
      if (!matched && post.id) {
        const baseComments = Array.isArray(post.comments) ? post.comments : [];
        const newCount = Math.max(Number(post.stats?.comments) || 0, Number(post.commentsCount) || 0, baseComments.length) + 1;
        updated.unshift({
          ...post,
          commentsCount: newCount,
          stats: { ...post.stats, comments: newCount },
          comments: [...baseComments, newComment]
        });
      }
      localStorage.setItem('saf_custom_posts', JSON.stringify(updated));
    } catch {}

    // Dispatch event để các nơi khác cập nhật
    window.dispatchEvent(
      new CustomEvent('saf-comment-added', {
        detail: {
          postId: post.id,
          postTitle: post.title,
          comment: newComment
        }
      })
    );

    onShowToast?.(isCurrentLecturer ? 'Đã gửi câu trả lời của thầy!' : 'Đã gửi câu trả lời của bạn!', 'success');
    return true;
  };

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        padding: '16px'
      }}
      onClick={onClose}
      role="presentation"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col text-left"
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '768px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
          position: 'relative',
          margin: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="p-4 bg-[#0F2942] text-white flex items-center justify-between border-b border-[#183a5c]"
          style={{
            backgroundColor: '#0F2942',
            color: '#ffffff',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #183a5c'
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer mr-1 shrink-0 active:scale-95 border border-white/10"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                marginRight: '4px'
              }}
              title="Quay lại"
            >
              <ArrowLeft size={16} />
              <span>Quay lại</span>
            </button>
            <span
              className="text-xs bg-[#C8102E] text-white font-bold px-2 py-0.5 rounded shrink-0"
              style={{
                backgroundColor: '#C8102E',
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: 'bold',
                padding: '2px 8px',
                borderRadius: '4px'
              }}
            >
              #{post.subjectCode || 'CMU-SE450'}
            </span>
            <span className="font-bold text-sm sm:text-base text-white truncate" style={{ fontWeight: 'bold', color: '#ffffff' }}>
              Chi tiết thảo luận học thuật
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '6px',
              borderRadius: '8px'
            }}
            aria-label="Đóng chi tiết thảo luận"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div className="flex items-center gap-3">
            <AccountAvatar name={post.author?.name || 'Tác giả'} src={post.author?.avatar} className="w-12 h-12 ring-2 ring-blue-500/60" />
            <div>
              <h3 className="font-bold text-sm text-[#0F2942]">{cleanText(post.author?.name || 'Sinh viên')}</h3>
              <p className="text-xs text-slate-500">
                {post.author?.role || 'Sinh viên'} • {post.author?.cohort || 'Khóa K28'} •{' '}
                <time
                  dateTime={publishedTime.iso}
                  title={publishedTime.exact}
                  className="text-slate-400"
                >
                  {publishedTime.label}
                </time>
              </p>
            </div>
          </div>

          <div>
            <h1 className="text-base sm:text-lg font-black text-[#0F2942] leading-snug mb-3">
              {cleanText(post.title)}
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {detailBodyText}
            </p>

            {detailReferenceLinks.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {detailReferenceLinks.map((item) => (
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
                        <p className="text-[11px] text-slate-500 truncate">{item.url}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-blue-600 shrink-0">Mở liên kết</span>
                  </a>
                ))}
              </div>
            )}

            {post.imageUrl && (
              <div className="mt-3">
                <img
                  src={post.imageUrl}
                  alt="Ảnh đính kèm bài đăng"
                  className="max-h-80 w-auto rounded-xl border border-slate-200 object-contain cursor-pointer shadow-xs"
                  onClick={() => window.open(post.imageUrl, '_blank')}
                />
              </div>
            )}

            {post.attachedDoc && (
              <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-red-100 text-[#C8102E] flex items-center justify-center font-bold text-xs shrink-0">
                    {post.attachedDoc.format || (post.attachedDoc.name?.endsWith('.zip') ? 'ZIP' : post.attachedDoc.name?.endsWith('.docx') ? 'DOC' : 'PDF')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {post.attachedDoc.name}
                    </p>
                    <p className="text-[11px] text-slate-400">{post.attachedDoc.size}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (post.attachedDoc.url && (post.attachedDoc.url.startsWith('data:image/') || post.attachedDoc.name?.match(/\.(png|jpg|jpeg|gif)$/i))) {
                        window.open(post.attachedDoc.url, '_blank');
                      } else {
                        onOpenPdfModal({
                          title: post.attachedDoc.name,
                          size: post.attachedDoc.size,
                          format: 'PDF',
                          url: post.attachedDoc.url
                        });
                      }
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Eye size={13} />
                    <span>Xem tài liệu</span>
                  </button>
                  {post.attachedDoc.url && (
                    <a
                      href={post.attachedDoc.url}
                      download={post.attachedDoc.name}
                      className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                      title="Tải về máy"
                    >
                      <span>Tải về</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 mt-3">
              {(post.tags || []).map((tag) => (
                <span
                  key={tag}
                  className="text-xs bg-blue-50 text-blue-700 font-semibold px-2.5 py-0.5 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="py-2.5 px-3 bg-slate-50 rounded-xl flex items-center justify-between">
            <button
              type="button"
              onClick={handleToggleUpvote}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                isUpvoted
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ThumbsUp size={14} className={isUpvoted ? 'fill-white' : ''} />
              <span>Hữu ích ({upvotesCount})</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await copyPostPermalink(post.id);
                  onShowToast?.('Đã sao chép liên kết bài viết!', 'info');
                } catch (error) {
                  onShowToast?.(error.message, 'error');
                }
              }}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
            >
              <Share2 size={14} />
              <span>Chia sẻ</span>
            </button>
          </div>

          <CommentThread
            comments={commentsList}
            postId={post.id}
            postTitle={post.title}
            isLecturer={isCurrentLecturer}
            currentUserName={activeLecturerProfile.fullName || activeLecturerProfile.name || 'Giảng viên'}
            onReplySubmit={handleAddComment}
            onToggleVerify={handleVerifyAnswer}
            onRequireLogin={checkLogin}
            onShowToast={onShowToast}
          />
        </div>

        <CommentForm onRequireLogin={checkLogin} onSubmitComment={handleAddComment} />
      </div>
    </div>
  );
}
