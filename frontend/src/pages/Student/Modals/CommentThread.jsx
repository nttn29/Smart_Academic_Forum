import { apiFetch as fetch } from '../../../services/apiFetch.js';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { CheckCircle2, CornerDownRight, Flag, Image, MessageCircle, MoreHorizontal, Send, ShieldAlert, ShieldCheck, ThumbsUp, X } from 'lucide-react';
import { buildCommentTree } from './commentTree';

const cleanAuthorName = (name) => {
  if (!name) return 'Thành viên';
  return String(name)
    .replace(/Tr\?n Trung Ki\?n/g, 'Trần Trung Kiên')
    .replace(/Tr\?n/g, 'Trần')
    .replace(/Ki\?n/g, 'Kiên')
    .replace(/Nguy\?n Minh Nh\?t/g, 'Nguyễn Minh Nhật')
    .replace(/Nguy\?n/g, 'Nguyễn')
    .replace(/Nh\?t/g, 'Nhật')
    .replace(/Th\?o/g, 'Thảo')
    .replace(/lu\?n/g, 'luận')
    .replace(/\?/g, '');
};

const parseCommentDate = (value) => {
  if (!value) return null;
  if (Array.isArray(value) && value.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = value;
    const date = new Date(year, month - 1, day, hour, minute, second);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatCommentTime = (comment, nowMs) => {
  const createdDate = parseCommentDate(comment?.createdAt);
  if (!createdDate) {
    return {
      label: comment?.time || 'Vừa xong',
      exact: ''
    };
  }

  const exact = createdDate.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });

  const diffMs = Math.max(0, nowMs - createdDate.getTime());
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return { label: 'Vừa xong', exact };
  if (diffMins < 60) return { label: `${diffMins} phút trước`, exact };

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return { label: `${diffHours} giờ trước`, exact };

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return { label: `${diffDays} ngày trước`, exact };

  return { label: exact, exact };
};

export default function CommentThread({
  comments = [],
  postId = null,
  postTitle = '',
  isLecturer = false,
  currentUserName = '',
  onReplySubmit = null,
  onReplyToAuthor = null,
  onToggleVerify = null,
  onRequireLogin = null,
  onShowToast = null
}) {
  // Lấy vai trò và tên người dùng hiện tại
  const isCurrentLecturer = isLecturer || (() => {
    try {
      const role = sessionStorage.getItem('saf-auth-role');
      return role === 'lecturer' || window.location.pathname.includes('/giang-vien');
    } catch { return false; }
  })();

  const activeLecturerName = currentUserName || (() => {
    try {
      const profile = JSON.parse(sessionStorage.getItem('saf-account-profile') || '{}');
      return profile.fullName || profile.name || 'Giảng viên';
    } catch { return 'Giảng viên'; }
  })();

  const activeStudentProfile = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('saf-student-profile') || '{}');
    } catch { return {}; }
  })();

  const currentUserId = isCurrentLecturer
    ? 'lecturer_GV00128'
    : (activeStudentProfile.studentId || 'student_29204665230');
  const userLikeStorageKey = `saf_liked_comments_${currentUserId}`;

  // Quản lý trạng thái Thích (Like) lưu tại localStorage để đồng bộ & lưu DB
  const [likedMap, setLikedMap] = useState(() => {
    try {
      const perUser = JSON.parse(localStorage.getItem(userLikeStorageKey) || 'null');
      if (perUser) return perUser;
      return JSON.parse(localStorage.getItem('saf_liked_comments') || '{}');
    } catch {
      return {};
    }
  });

  const [likesCountMap, setLikesCountMap] = useState({});
  const [verifiedMap, setVerifiedMap] = useState({});

  const [activeMenuCommentId, setActiveMenuCommentId] = useState(null);
  const [reportTargetComment, setReportTargetComment] = useState(null);
  const [reportReason, setReportReason] = useState('inappropriate');
  const [reportDetail, setReportDetail] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const replyInputRef = useRef(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeReplyTarget =
    replyTarget && String(replyTarget.postId ?? '') === String(postId ?? '')
      ? replyTarget
      : null;

  useEffect(() => {
    if (activeReplyTarget && replyInputRef.current) {
      replyInputRef.current.focus();
    }
  }, [activeReplyTarget]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Đóng menu khi click bên ngoài
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.comment-more-menu-container')) {
        setActiveMenuCommentId(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  // Lắng nghe sự kiện Like và Xác nhận đúng realtime giữa Sinh viên và Giảng viên
  useEffect(() => {
    const handleRealtimeLike = (e) => {
      if (e.detail?.commentId != null) {
        const { commentId, likesCount } = e.detail;
        setLikesCountMap(prev => ({ ...prev, [commentId]: likesCount }));
      }
    };
    const handleStorageLike = (e) => {
      if (e.key === 'saf_comment_like_event' && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          if (data.commentId != null) {
            setLikesCountMap(prev => ({ ...prev, [data.commentId]: data.likesCount }));
          }
        } catch {}
      }
    };

    const handleRealtimeVerify = (e) => {
      if (e.detail?.commentId != null) {
        const { commentId, isVerified } = e.detail;
        setVerifiedMap(prev => ({ ...prev, [commentId]: isVerified }));
      }
    };
    const handleStorageVerify = (e) => {
      if (e.key === 'saf_comment_verified_event' && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          if (data.commentId != null) {
            setVerifiedMap(prev => ({ ...prev, [data.commentId]: data.isVerified }));
          }
        } catch {}
      }
    };

    window.addEventListener('saf-comment-liked', handleRealtimeLike);
    window.addEventListener('storage', handleStorageLike);
    window.addEventListener('saf-comment-verified', handleRealtimeVerify);
    window.addEventListener('storage', handleStorageVerify);
    return () => {
      window.removeEventListener('saf-comment-liked', handleRealtimeLike);
      window.removeEventListener('storage', handleStorageLike);
      window.removeEventListener('saf-comment-verified', handleRealtimeVerify);
      window.removeEventListener('storage', handleStorageVerify);
    };
  }, []);

  const handleLikeToggle = async (comment) => {
    if (onRequireLogin && !onRequireLogin()) return;

    const cmtId = comment.id;
    const isCurrentlyLiked = Boolean(likedMap[cmtId]);
    const newLiked = !isCurrentlyLiked;

    // Lấy số lượt thích hiện tại từ state map hoặc từ comment object
    const baseCount = likesCountMap[cmtId] ?? Number(comment.upvotesCount ?? comment.likes ?? 0);
    const newCount = newLiked ? baseCount + 1 : Math.max(0, baseCount - 1);

    // 1. Cập nhật state nội bộ ngay lập tức (0ms Optimistic UI)
    const updatedLikedMap = { ...likedMap, [cmtId]: newLiked };
    setLikedMap(updatedLikedMap);
    setLikesCountMap(prev => ({ ...prev, [cmtId]: newCount }));

    try {
      localStorage.setItem(userLikeStorageKey, JSON.stringify(updatedLikedMap));
      localStorage.setItem('saf_liked_comments', JSON.stringify(updatedLikedMap));
    } catch {}

    // 2. Cập nhật comment object trực tiếp
    comment.upvotesCount = newCount;
    comment.likes = newCount;
    comment.isLiked = newLiked;

    // 3. Bắn event đồng bộ realtime cho các component và các tab khác
    const targetPostId = postId || comment.postId || 1;
    window.dispatchEvent(new CustomEvent('saf-comment-liked', {
      detail: {
        commentId: cmtId,
        postId: targetPostId,
        likesCount: newCount,
        isLiked: newLiked
      }
    }));

    try {
      localStorage.setItem('saf_comment_like_event', JSON.stringify({
        commentId: cmtId,
        postId: targetPostId,
        likesCount: newCount,
        timestamp: Date.now()
      }));
    } catch {}

    // 4. Gửi request lưu vào SQL Server Database qua API backend
    try {
      const res = await fetch(`/api/posts/${targetPostId}/comments/${cmtId}/${newLiked ? 'like' : 'unlike'}`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.upvotesCount != null) {
          setLikesCountMap(prev => ({ ...prev, [cmtId]: data.upvotesCount }));
          comment.upvotesCount = data.upvotesCount;
          comment.likes = data.upvotesCount;
        }
      }
    } catch (e) {
      console.warn('Lỗi gọi API Like:', e);
    }
  };

  const handleVerifyClick = async (comment) => {
    if (!isCurrentLecturer) return;

    const currentStatus = verifiedMap[comment.id] !== undefined
      ? verifiedMap[comment.id]
      : Boolean(comment.isVerifiedChoice || comment.isVerified);
    const newStatus = !currentStatus;

    // Cập nhật state nội bộ ngay lập tức (0ms Optimistic UI)
    setVerifiedMap(prev => ({ ...prev, [comment.id]: newStatus }));
    comment.isVerifiedChoice = newStatus;
    comment.isVerified = newStatus;
    comment.verifiedBy = newStatus ? activeLecturerName : null;

    // Bắn event đồng bộ realtime cho các tab khác
    const targetPostId = postId || comment.postId || 1;
    window.dispatchEvent(new CustomEvent('saf-comment-verified', {
      detail: {
        commentId: comment.id,
        postId: targetPostId,
        isVerified: newStatus,
        verifiedBy: newStatus ? activeLecturerName : null
      }
    }));

    try {
      localStorage.setItem('saf_comment_verified_event', JSON.stringify({
        commentId: comment.id,
        postId: targetPostId,
        isVerified: newStatus,
        verifiedBy: newStatus ? activeLecturerName : null,
        timestamp: Date.now()
      }));
    } catch {}

    if (onToggleVerify) {
      onToggleVerify(comment, newStatus);
    } else {
      try {
        await fetch(`/api/posts/${targetPostId}/comments/${comment.id}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verified: newStatus,
            lecturerName: activeLecturerName,
            lecturerCode: 'GV-00128'
          })
        });
      } catch (err) {
        console.warn('Lỗi API verify comment:', err);
      }
    }

    if (onShowToast) {
      onShowToast(
        newStatus
          ? `Đã xác nhận câu trả lời của ${cleanAuthorName(comment.author || comment.authorName || 'sinh viên')} là câu trả lời đúng!`
          : 'Đã hủy xác nhận câu trả lời đúng.',
        'success'
      );
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTargetComment) return;

    setIsSubmittingReport(true);
    const targetPostId = postId || reportTargetComment.postId || 1;
    const reporterName = isCurrentLecturer
      ? activeLecturerName
      : (activeStudentProfile.fullName || 'Sinh viên');
    const reporterId = isCurrentLecturer ? 'GV-00128' : (activeStudentProfile.studentId || '29204665230');

    try {
      await fetch(`/api/posts/${targetPostId}/comments/${reportTargetComment.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: `${reportReason}: ${reportDetail.trim() || 'Không có mô tả thêm'}`,
          reporterId,
          reporterName,
          reporterRole: isCurrentLecturer ? 'lecturer' : 'student'
        })
      });
    } catch (e) {
      console.warn('Lỗi gửi báo cáo:', e);
    }

    setIsSubmittingReport(false);
    setReportTargetComment(null);
    setReportDetail('');

    if (onShowToast) {
      onShowToast('Đã gửi báo cáo bình luận vi phạm thành công tới ban kiểm duyệt!', 'success');
    }
  };

  const rawList = Array.isArray(comments) ? comments : [];
  const commentTree = useMemo(
    () => buildCommentTree(Array.isArray(comments) ? comments : []),
    [comments]
  );

  const closeReplyBox = () => {
    setReplyTarget(null);
    setReplyText('');
    setReplyImage(null);
  };

  const openReplyBox = (comment, authorName) => {
    if (onRequireLogin && !onRequireLogin()) return;

    if (onReplySubmit) {
      if (activeReplyTarget && String(activeReplyTarget.id) === String(comment.id)) {
        replyInputRef.current?.focus();
        return;
      }
      setReplyTarget({ id: comment.id, authorName, postId });
      setReplyText('');
      setReplyImage(null);
      return;
    }

    if (onReplyToAuthor) {
      onReplyToAuthor(authorName, comment);
    } else {
      const inputEl = document.querySelector('input[placeholder*="Nhập câu trả lời"], textarea.comment-input, textarea.gv-reply-textarea');
      if (inputEl) {
        inputEl.value = `@${authorName} ` + inputEl.value;
        inputEl.focus();
      }
    }
  };

  const handleReplyImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onShowToast?.('Kích thước ảnh tối đa là 5MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setReplyImage(event.target?.result || null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleInlineReplySubmit = async (e) => {
    e.preventDefault();
    if (!activeReplyTarget || !onReplySubmit || isSubmittingReply) return;
    if (!replyText.trim() && !replyImage) return;

    setIsSubmittingReply(true);
    try {
      const success = await onReplySubmit(replyText, replyImage, activeReplyTarget.id);
      if (success) {
        closeReplyBox();
      }
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const reportReasons = [
    { id: 'inappropriate', label: 'Ngôn từ không phù hợp, thiếu văn hóa' },
    { id: 'misleading', label: 'Sai lệch kiến thức chuyên môn nghiêm trọng' },
    { id: 'spam', label: 'Spam, quảng cáo dịch vụ làm thuê đồ án' },
    { id: 'other', label: 'Lý do khác' }
  ];

  const renderCommentNode = (node, depth = 0, parentAuthorName = null) => {
    const { comment, children } = node;
    const isNested = depth > 0;
    const authorName = cleanAuthorName(comment.author || comment.authorName || 'Thành viên');
    const { label: timeLabel, exact: exactTime } = formatCommentTime(comment, nowMs);
    const isLecturerAuthor =
      comment.role === 'lecturer' ||
      comment.authorRole === 'lecturer' ||
      authorName.includes('ThS') ||
      authorName.includes('TS') ||
      authorName.includes('Thầy') ||
      authorName.includes('GV');
    const isVerified = verifiedMap[comment.id] !== undefined
      ? verifiedMap[comment.id]
      : Boolean(comment.isVerifiedChoice || comment.isVerified);
    const verifiedLecturerName = cleanAuthorName(comment.verifiedBy || (isCurrentLecturer ? activeLecturerName : 'ThS. Nguyễn Minh Nhật'));
    const isLiked = likedMap[comment.id] ?? comment.isLiked ?? false;
    const likesCount = likesCountMap[comment.id] ?? Number(comment.upvotesCount ?? comment.likes ?? 0);
    const isReplyingHere = Boolean(activeReplyTarget && String(activeReplyTarget.id) === String(comment.id));

    const childrenContainerClass =
      depth === 0
        ? 'mt-2.5 ml-4 pl-5 border-l-2 border-slate-200 space-y-2.5'
        : depth === 1
          ? 'mt-2 ml-3.5 pl-4 border-l-2 border-slate-200/80 space-y-2'
          : 'mt-2 space-y-2';

    return (
      <div key={node.key} className="w-full">
        <div className="flex items-start gap-2.5 group">
          {/* 1. Avatar tròn */}
          <AccountAvatar
            name={authorName}
            src={comment.avatar || comment.authorAvatar}
            className={`${isNested ? 'w-7 h-7' : 'w-9 h-9'} ring-1 ring-slate-200 mt-0.5 shrink-0`}
          />

          <div className="flex-1 min-w-0">
            {/* 2. Bong bóng bình luận phong cách Facebook */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <div
                className={`bg-[#F0F2F5] hover:bg-[#EAECEF] transition-colors rounded-2xl inline-block max-w-[92%] text-left ${
                  isNested ? 'px-3 py-1.5' : 'px-3.5 py-2'
                }`}
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-[13px] text-slate-900 hover:underline cursor-pointer">
                    {authorName}
                  </span>
                  {isNested && parentAuthorName && (
                    <span className="text-[11px] text-slate-500 font-medium inline-flex items-center gap-0.5">
                      <CornerDownRight size={11} className="text-slate-400 shrink-0" />
                      <span>{parentAuthorName}</span>
                    </span>
                  )}
                  {isLecturerAuthor && (
                    <span className="px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full inline-flex items-center gap-0.5 shadow-2xs">
                      <ShieldCheck size={10} />
                      <span>Giảng viên</span>
                    </span>
                  )}
                  {isVerified && (
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10.5px] font-bold rounded-full inline-flex items-center gap-1 border border-emerald-300 shadow-2xs animate-in fade-in duration-200">
                      <CheckCircle2 size={11} className="text-emerald-700" />
                      <span>Câu trả lời đúng</span>
                    </span>
                  )}
                </div>

                <p className="text-[13px] text-slate-800 leading-snug whitespace-pre-line mt-0.5 font-normal">
                  {comment.content}
                </p>

                {comment.imageUrl && (
                  <div className="mt-2">
                    <img
                      src={comment.imageUrl}
                      alt="Ảnh đính kèm"
                      className="max-h-56 rounded-xl border border-slate-200 object-contain cursor-pointer shadow-2xs"
                      onClick={() => window.open(comment.imageUrl, '_blank')}
                    />
                  </div>
                )}
              </div>

              {/* 3. Nút ba chấm (...) tùy chọn kiểu Facebook */}
              <div className="relative comment-more-menu-container">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuCommentId(activeMenuCommentId === comment.id ? null : comment.id);
                  }}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 transition-colors cursor-pointer"
                  title="Tùy chọn bình luận"
                >
                  <MoreHorizontal size={15} />
                </button>

                {/* Dropdown Menu phân quyền Giảng viên & Sinh viên */}
                {activeMenuCommentId === comment.id && (
                  <div
                    className="absolute right-0 top-8 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl py-1.5 min-w-[280px] text-left animate-in fade-in zoom-in-95 duration-150 overflow-hidden ring-1 ring-slate-900/5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                      Tùy chọn bình luận
                    </div>

                    {/* Trường hợp 2: Giảng viên có quyền xác nhận câu trả lời đúng */}
                    {isCurrentLecturer && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMenuCommentId(null);
                          handleVerifyClick(comment);
                        }}
                        className={`w-full px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-all whitespace-nowrap ${
                          isVerified
                            ? 'hover:bg-red-50 text-red-600 hover:text-red-700'
                            : 'hover:bg-emerald-50 text-emerald-800 hover:text-emerald-900'
                        }`}
                      >
                        {isVerified ? (
                          <>
                            <div className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                              <X size={13} strokeWidth={2.5} />
                            </div>
                            <span className="font-semibold">Hủy xác nhận câu trả lời đúng</span>
                          </>
                        ) : (
                          <>
                            <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <CheckCircle2 size={14} strokeWidth={2.5} />
                            </div>
                            <span className="font-semibold">Xác nhận đây là câu trả lời đúng</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Cả Sinh viên và Giảng viên đều có quyền Báo cáo bình luận */}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMenuCommentId(null);
                        setReportTargetComment(comment);
                      }}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2.5 hover:bg-slate-50 text-slate-700 hover:text-red-600 cursor-pointer transition-all border-t border-slate-100 whitespace-nowrap"
                    >
                      <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                        <Flag size={12} strokeWidth={2.2} />
                      </div>
                      <span className="font-medium">Báo cáo bình luận</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 4. Dòng thông báo sau khi Giảng viên xác nhận câu trả lời đúng (Section 5) */}
            {isVerified && (
              <div className="mt-2 ml-2 sm:ml-3 inline-flex items-center gap-2 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50/40 border border-emerald-200/90 text-emerald-900 rounded-xl px-3 py-1.5 shadow-2xs text-xs font-medium animate-in fade-in zoom-in-95 duration-200">
                <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <CheckCircle2 size={13} className="text-white" strokeWidth={2.5} />
                </div>
                <span className="leading-tight">
                  Giảng viên <strong className="font-bold text-emerald-950">{verifiedLecturerName}</strong> đã xác nhận đây là câu trả lời đúng.
                </span>
              </div>
            )}

            {/* 5. Hàng hành động Facebook: Thời gian · Thích · Trả lời · Biểu tượng Like */}
            <div className="flex items-center gap-3.5 mt-1 ml-3 text-[12px] flex-wrap">
              <time
                dateTime={typeof comment.createdAt === 'string' ? comment.createdAt : undefined}
                title={exactTime || undefined}
                className="text-[#65676B] text-[12px] font-normal"
              >
                {timeLabel}
              </time>

              {/* Nút Thích phong cách Facebook (chỉ hiển thị trong khu vực bình luận) */}
              <button
                type="button"
                onClick={() => handleLikeToggle(comment)}
                className={`font-bold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  isLiked
                    ? 'text-[#1877F2] font-black'
                    : 'text-[#65676B] hover:underline'
                }`}
                title={isLiked ? 'Bỏ thích bình luận này' : 'Thích bình luận này'}
              >
                <ThumbsUp size={12} className={isLiked ? 'fill-[#1877F2] text-[#1877F2]' : 'text-[#65676B]'} />
                <span>{isLiked ? 'Đã thích' : 'Thích'}</span>
              </button>

              {/* Nút Trả lời phong cách Facebook */}
              <button
                type="button"
                onClick={() => openReplyBox(comment, authorName)}
                className={`font-bold cursor-pointer transition-colors ${
                  isReplyingHere
                    ? 'text-blue-600 underline'
                    : 'text-[#65676B] hover:underline'
                }`}
              >
                Trả lời
              </button>

              {/* Huy hiệu lượt thích Facebook: chỉ hiển thị nếu likesCount > 0 */}
              {likesCount > 0 && (
                <span
                  className="flex items-center gap-1 text-[11px] text-slate-600 font-semibold ml-auto mr-2 bg-white border border-slate-200 shadow-2xs rounded-full px-1.5 py-0.5 hover:bg-slate-50 transition-colors"
                  title={`${likesCount} người thích bình luận này`}
                >
                  <span className="w-4 h-4 rounded-full bg-[#1877F2] flex items-center justify-center text-white shrink-0 shadow-2xs">
                    <ThumbsUp size={9} className="fill-white text-white" />
                  </span>
                  <span className="tabular-nums font-bold text-slate-700">{likesCount}</span>
                </span>
              )}
            </div>

            {/* 6. Ô nhập trả lời trực tiếp ngay dưới bình luận được chọn */}
            {isReplyingHere && (
              <form
                onSubmit={handleInlineReplySubmit}
                className="mt-2 ml-2 bg-blue-50/50 border border-blue-200/90 rounded-xl p-2.5 space-y-2 animate-in fade-in duration-150"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <CornerDownRight size={12} className="text-blue-600 shrink-0" />
                    <span className="truncate">
                      Đang trả lời <strong className="text-slate-900">{authorName}</strong>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={closeReplyBox}
                    className="inline-flex items-center gap-0.5 text-slate-400 hover:text-slate-700 font-semibold cursor-pointer shrink-0"
                    title="Hủy trả lời"
                  >
                    <X size={13} />
                    <span>Hủy</span>
                  </button>
                </div>

                {replyImage && (
                  <div className="p-1.5 bg-white border border-slate-200 rounded-lg inline-flex items-center gap-2">
                    <img
                      src={replyImage}
                      alt="Ảnh trả lời"
                      className="w-10 h-10 rounded-md object-cover border border-slate-100"
                    />
                    <span className="text-[11px] text-slate-500 font-medium">Đã chọn 1 ảnh</span>
                    <button
                      type="button"
                      onClick={() => setReplyImage(null)}
                      className="p-0.5 text-slate-400 hover:text-red-500 rounded-full cursor-pointer"
                      title="Xóa ảnh"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    ref={replyInputRef}
                    type="text"
                    placeholder={`Viết câu trả lời cho ${authorName}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        closeReplyBox();
                      }
                    }}
                    className="flex-1 min-w-0 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
                  />

                  <label
                    className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 bg-white rounded-lg cursor-pointer transition-colors flex items-center justify-center shrink-0"
                    title="Đính kèm hình ảnh"
                  >
                    <Image size={15} />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleReplyImageChange}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmittingReply || (!replyText.trim() && !replyImage)}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Send size={12} />
                    <span>{isSubmittingReply ? 'Đang gửi...' : 'Gửi'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* 7. Danh sách các câu trả lời lồng bên dưới bình luận này */}
        {children.length > 0 && (
          <div className={childrenContainerClass}>
            {children.map((child) => renderCommentNode(child, depth + 1, authorName))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full">
      <h4 className="font-bold text-sm text-[#0F2942] mb-3 flex items-center gap-1.5">
        <MessageCircle size={16} className="text-blue-600" />
        <span>Thảo luận học thuật ({rawList.length})</span>
      </h4>

      {rawList.length === 0 ? (
        <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-500">
          Chưa có câu trả lời nào. Hãy là người đầu tiên chia sẻ góc nhìn hoặc giải đáp cho câu hỏi này!
        </div>
      ) : (
        <div className="space-y-3.5">
          {commentTree.map((rootNode) => renderCommentNode(rootNode, 0, null))}
        </div>
      )}

      {/* HỘP THOẠI BÁO CÁO BÌNH LUẬN (CHỨC NĂNG DẤU BA CHẤM ...) */}
      {reportTargetComment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150 text-left">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#C8102E] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} />
                <h3 className="font-bold text-sm">Báo cáo bình luận vi phạm</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportTargetComment(null)}
                className="p-1 text-white/80 hover:text-white rounded-lg cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="p-5 space-y-4">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                <span className="font-bold text-slate-900">Bình luận của:</span> {reportTargetComment.author || reportTargetComment.authorName}
                <p className="text-slate-500 italic mt-0.5 line-clamp-2">"{reportTargetComment.content}"</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Lý do báo cáo:
                </label>
                <div className="space-y-2">
                  {reportReasons.map((r) => (
                    <label
                      key={r.id}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        reportReason === r.id
                          ? 'border-red-500 bg-red-50/60 font-bold text-red-950'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="commentReportReason"
                        value={r.id}
                        checked={reportReason === r.id}
                        onChange={() => setReportReason(r.id)}
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mô tả chi tiết (tùy chọn):
                </label>
                <textarea
                  rows={2}
                  placeholder="Nhập thông tin bổ sung để giảng viên/quản trị viên xem xét..."
                  value={reportDetail}
                  onChange={(e) => setReportDetail(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReportTargetComment(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="px-4 py-1.5 bg-[#C8102E] hover:bg-red-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Send size={12} />
                  <span>{isSubmittingReport ? 'Đang gửi...' : 'Gửi báo cáo'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
