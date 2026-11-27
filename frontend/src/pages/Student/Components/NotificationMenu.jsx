import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BookOpen, CheckCircle, MessageCircle } from 'lucide-react';

import { apiFetch } from '../../../services/apiFetch';
import useHeaderMenu from './useHeaderMenu';

function formatRelativeTime(createdAt) {
  if (!createdAt) return 'Vừa xong';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return String(createdAt);
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return 'Vừa xong';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;
  return date.toLocaleDateString('vi-VN');
}

function NotificationIcon({ type }) {
  if (type === 'LECTURER_POST') {
    return (
      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
        <BookOpen size={16} />
      </div>
    );
  }
  if (type === 'LECTURER_REPLY_COMMENT' || type === 'LECTURER_COMMENT_POST') {
    return (
      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
        <MessageCircle size={16} />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
      <CheckCircle size={16} />
    </div>
  );
}

export default function NotificationMenu({
  authRole,
  activeMenu,
  onMenuActivate,
  onMenuDeactivate,
  posts = [],
  onOpenPostDetail
}) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const { isOpen, menuRef, toggleMenu, closeMenu } = useHeaderMenu(
    'notifications',
    activeMenu,
    onMenuActivate,
    onMenuDeactivate
  );

  const fetchNotifications = useCallback(async ({ silent = false } = {}) => {
    if (authRole && authRole !== 'student') return;
    if (!silent) setLoading(true);
    try {
      const response = await apiFetch('/api/notifications?limit=30');
      if (!response.ok) return;
      const items = await response.json();
      if (Array.isArray(items)) {
        setNotifications(items);
      }
    } catch {
      // Ignore transient network errors when polling notifications.
    } finally {
      if (!silent) setLoading(false);
    }
  }, [authRole]);

  useEffect(() => {
    fetchNotifications();
    const intervalId = window.setInterval(() => {
      fetchNotifications({ silent: true });
    }, 30000);

    const handleRealtimeNotification = (event) => {
      const incoming = event.detail;
      if (!incoming || incoming.id == null) return;
      setNotifications((previous) => {
        const filtered = previous.filter((item) => String(item.id) !== String(incoming.id));
        return [incoming, ...filtered].slice(0, 30);
      });
    };

    const handleWindowFocus = () => fetchNotifications({ silent: true });
    const handleStorageChange = (event) => {
      if (event.key === 'saf_custom_posts' || event.key === 'saf_last_comment_event') {
        fetchNotifications({ silent: true });
      }
    };

    window.addEventListener('saf-forum-notification', handleRealtimeNotification);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('saf-forum-notification', handleRealtimeNotification);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (isOpen) {
      fetchNotifications({ silent: true });
    } else {
      setShowAll(false);
    }
  }, [isOpen, fetchNotifications]);

  const unreadCount = notifications.filter((notification) => notification.unread).length;
  const visibleNotifications = showAll ? notifications : notifications.slice(0, 8);

  const markAllAsRead = async () => {
    setNotifications((previousNotifications) =>
      previousNotifications.map((notification) => ({ ...notification, unread: false }))
    );
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch {
      // Optimistic update already applied.
    }
  };

  const handleNotificationClick = async (item) => {
    if (item.unread) {
      setNotifications((previous) =>
        previous.map((entry) =>
          String(entry.id) === String(item.id) ? { ...entry, unread: false } : entry
        )
      );
      apiFetch(`/api/notifications/${item.id}/read`, { method: 'POST' }).catch(() => {});
    }

    closeMenu();

    if (item.postId && onOpenPostDetail) {
      try {
        const response = await apiFetch(`/api/posts/${item.postId}`);
        if (response.ok) {
          const freshPost = await response.json();
          if (freshPost) {
            onOpenPostDetail(freshPost);
            return;
          }
        }
      } catch {
        // Fallback to cached posts list below.
      }
      const fallbackPost = posts.find((post) => String(post.id) === String(item.postId));
      if (fallbackPost) {
        onOpenPostDetail(fallbackPost);
      }
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={toggleMenu}
        className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 relative transition-colors cursor-pointer"
        title="Thông báo học thuật"
        aria-label="Thông báo học thuật"
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-4 h-4 px-1 bg-[#C8102E] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed left-3 right-3 top-[72px] z-[60] w-auto max-w-lg mx-auto bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mx-0 sm:mt-2 sm:w-96 sm:max-w-none">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-[#0F2942]">Thông báo học thuật</span>
              {unreadCount > 0 && (
                <span className="bg-red-100 text-[#C8102E] text-xs font-semibold px-2 py-0.5 rounded-full">
                  {unreadCount} mới
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
              >
                Đánh dấu đã đọc
              </button>
            )}
          </div>

          <div className="max-h-[calc(100dvh-180px)] overflow-y-auto divide-y divide-slate-100 sm:max-h-80">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Đang tải thông báo...
              </div>
            ) : visibleNotifications.length === 0 ? (
              <div className="p-6 text-center">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <Bell size={18} />
                </div>
                <p className="text-xs font-semibold text-slate-700">Chưa có thông báo học thuật nào</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Khi giảng viên đăng bài mới hoặc trả lời bình luận của bạn, thông báo sẽ hiển thị tại đây.
                </p>
              </div>
            ) : (
              visibleNotifications.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3 cursor-pointer ${
                    item.unread ? 'bg-blue-50/50' : ''
                  }`}
                >
                  <NotificationIcon type={item.type} />
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-xs ${
                        item.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                      {item.desc || item.description}
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {item.time || formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  {item.unread && (
                    <span className="w-2 h-2 rounded-full bg-[#C8102E] shrink-0 mt-1.5" />
                  )}
                </button>
              ))
            )}
          </div>

          <div className="p-2.5 text-center bg-slate-50 border-t border-slate-200">
            {notifications.length > 8 ? (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="text-xs text-slate-600 hover:text-blue-600 font-medium cursor-pointer"
              >
                {showAll ? 'Thu gọn danh sách' : `Xem tất cả thông báo (${notifications.length})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={closeMenu}
                className="text-xs text-slate-600 hover:text-blue-600 font-medium cursor-pointer"
              >
                Đóng thông báo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
