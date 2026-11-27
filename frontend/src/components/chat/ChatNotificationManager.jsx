import { useCallback, useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { Bell, BellOff, BellRing, MessageCircle, Users, X } from 'lucide-react';
import { directChatApi } from '../../services/chatApi';
import {
  getChatNotifPref,
  isChatNotifEnabled,
  onChatNotifPrefChange,
  playMessageChime,
  requestChatNotificationPermission,
  setChatNotifPref,
  showBrowserNotification,
} from './chatNotificationUtils';
import './ChatNotificationManager.css';

function currentAccountId() {
  try {
    const stored = window.sessionStorage.getItem('saf-account-profile')
      || window.sessionStorage.getItem('saf-student-profile');
    return JSON.parse(stored || 'null')?.userId ?? null;
  } catch {
    return null;
  }
}

export function ChatNotificationToggle({ onShowToast }) {
  const [enabled, setEnabled] = useState(() => isChatNotifEnabled());

  useEffect(() => onChatNotifPrefChange((pref) => setEnabled(pref === 'enabled')), []);

  const toggle = async () => {
    if (enabled) {
      setChatNotifPref('dismissed');
      onShowToast?.('Đã tắt thông báo tin nhắn mới.', 'info');
      return;
    }
    const result = await requestChatNotificationPermission();
    if (result.browserPermission === 'denied') {
      onShowToast?.('Trình duyệt đang chặn thông báo hệ thống — bạn vẫn sẽ nhận thông báo trong trang.', 'info');
    } else {
      onShowToast?.('Đã bật thông báo khi có tin nhắn mới!', 'success');
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`saf-chat-notif-toggle${enabled ? ' is-on' : ''}`}
      title={enabled ? 'Đang bật thông báo tin nhắn (bấm để tắt)' : 'Bật thông báo khi có tin nhắn mới'}
      aria-label={enabled ? 'Tắt thông báo tin nhắn' : 'Bật thông báo tin nhắn'}
    >
      {enabled ? <BellRing size={14} /> : <BellOff size={14} />}
    </button>
  );
}

export default function ChatNotificationManager({ enabled = true, onOpenChat, onShowToast }) {
  const [pref, setPref] = useState(() => getChatNotifPref());
  const [promptVisible, setPromptVisible] = useState(false);
  const [banners, setBanners] = useState([]);
  const seenKeysRef = useRef(new Set());
  const latestDirectRef = useRef(new Map());
  const initializedDirectRef = useRef(false);
  const onOpenChatRef = useRef(onOpenChat);
  useEffect(() => {
    onOpenChatRef.current = onOpenChat;
  }, [onOpenChat]);

  useEffect(() => onChatNotifPrefChange((next) => {
    setPref(next);
    if (next) setPromptVisible(false);
  }), []);

  useEffect(() => {
    if (!enabled || pref != null) return undefined;
    const timer = window.setTimeout(() => {
      if (getChatNotifPref() == null) setPromptVisible(true);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [enabled, pref]);

  const dismissBanner = useCallback((id) => {
    setBanners((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerIncomingAlert = useCallback((payload) => {
    if (!isChatNotifEnabled()) return;
    if (!payload?.messageId) return;
    const myId = currentAccountId();
    if (myId != null && String(payload.senderAccountId) === String(myId)) return;

    const dedupeKey = `${payload.kind || 'direct'}:${payload.messageId}`;
    if (seenKeysRef.current.has(dedupeKey)) return;
    seenKeysRef.current.add(dedupeKey);
    if (seenKeysRef.current.size > 120) {
      const oldest = seenKeysRef.current.values().next().value;
      seenKeysRef.current.delete(oldest);
    }

    const isGroup = payload.kind === 'group';
    const title = isGroup
      ? `${payload.senderName || 'Thành viên'} · ${payload.groupName || 'Nhóm học tập'}`
      : (payload.senderName || 'Tin nhắn mới');
    const preview = payload.preview || 'Bạn có một tin nhắn mới';

    playMessageChime();

    const bannerId = `${dedupeKey}-${Date.now()}`;
    setBanners((prev) => [
      ...prev.slice(-2),
      {
        id: bannerId,
        kind: isGroup ? 'group' : 'direct',
        targetId: payload.targetId,
        title,
        preview,
      },
    ]);
    window.setTimeout(() => {
      setBanners((prev) => prev.filter((item) => item.id !== bannerId));
    }, 5500);

    showBrowserNotification({
      title,
      body: preview,
      tag: dedupeKey,
      onClick: () => onOpenChatRef.current?.({ kind: isGroup ? 'group' : 'direct', targetId: payload.targetId }),
    });
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const token = window.sessionStorage.getItem('saf-chat-token');
    if (!token) return undefined;

    let active = true;

    const syncDirectFallback = async (notifyNew) => {
      try {
        const conversations = await directChatApi.list();
        if (!active || !Array.isArray(conversations)) return;
        const nextMap = latestDirectRef.current;
        for (const conv of conversations) {
          const last = conv.lastMessage;
          if (!last?.id) continue;
          const prevId = nextMap.get(conv.id) || 0;
          if (initializedDirectRef.current && notifyNew && last.id > prevId) {
            const firstFile = last.attachments?.[0];
            triggerIncomingAlert({
              kind: 'direct',
              targetId: conv.id,
              senderAccountId: last.senderId,
              senderName: last.senderName || conv.peerName,
              preview: last.content || (firstFile ? `📎 ${firstFile.name}` : 'Tin nhắn mới'),
              messageId: last.id,
            });
          }
          if (last.id > prevId) nextMap.set(conv.id, last.id);
        }
        initializedDirectRef.current = true;
      } catch {
        // Ignore transient network errors.
      }
    };

    syncDirectFallback(false);

    const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${scheme}//${window.location.host}/ws-chat`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 2500,
      onConnect: () => {
        client.subscribe('/user/queue/chat/notifications', (frame) => {
          try {
            triggerIncomingAlert(JSON.parse(frame.body));
          } catch {
            // Ignore malformed notification frame.
          }
        });
        client.subscribe('/user/queue/direct/inbox', () => {
          syncDirectFallback(true);
        });
        client.subscribe('/user/queue/forum/notifications', (frame) => {
          try {
            const payload = JSON.parse(frame.body);
            window.dispatchEvent(new CustomEvent('saf-forum-notification', { detail: payload }));
          } catch {
            // Ignore malformed forum notification frame.
          }
        });
      },
    });
    client.activate();

    return () => {
      active = false;
      client.deactivate();
    };
  }, [enabled, triggerIncomingAlert]);

  const handleAccept = async () => {
    setPromptVisible(false);
    const result = await requestChatNotificationPermission();
    playMessageChime();
    if (result.browserPermission === 'denied') {
      onShowToast?.('Trình duyệt đang chặn thông báo hệ thống — bạn vẫn sẽ nhận thông báo tin nhắn trên trang.', 'info');
    } else {
      onShowToast?.('Đã bật thông báo khi nhận tin nhắn mới!', 'success');
    }
  };

  const handleDecline = () => {
    setPromptVisible(false);
    setChatNotifPref('dismissed');
  };

  if (!enabled) return null;

  return (
    <>
      {promptVisible && (
        <div className="saf-notif-prompt" role="dialog" aria-label="Xin quyền bật thông báo tin nhắn">
          <div className="saf-notif-prompt__head">
            <span className="saf-notif-prompt__icon" aria-hidden="true">
              <Bell size={18} />
            </span>
            <div className="saf-notif-prompt__copy">
              <strong>Bật thông báo tin nhắn?</strong>
              <p>Bạn có muốn nhận thông báo ngay khi có tin nhắn mới từ giảng viên, sinh viên hoặc nhóm học tập không?</p>
            </div>
            <button
              type="button"
              className="saf-notif-prompt__close"
              onClick={handleDecline}
              aria-label="Đóng"
            >
              <X size={15} />
            </button>
          </div>
          <div className="saf-notif-prompt__actions">
            <button type="button" className="saf-notif-prompt__later" onClick={handleDecline}>
              Để sau
            </button>
            <button type="button" className="saf-notif-prompt__allow" onClick={handleAccept}>
              Bật thông báo
            </button>
          </div>
        </div>
      )}

      {banners.length > 0 && (
        <div className="saf-notif-stack" aria-live="polite">
          {banners.map((item) => (
            <div key={item.id} className="saf-notif-card">
              <button
                type="button"
                className="saf-notif-card__body"
                onClick={() => {
                  dismissBanner(item.id);
                  onOpenChatRef.current?.({ kind: item.kind, targetId: item.targetId });
                }}
              >
                <span className={`saf-notif-card__badge${item.kind === 'group' ? ' is-group' : ''}`}>
                  {item.kind === 'group' ? <Users size={15} /> : <MessageCircle size={15} />}
                </span>
                <span className="saf-notif-card__text">
                  <strong>{item.title}</strong>
                  <span>{item.preview}</span>
                </span>
              </button>
              <button
                type="button"
                className="saf-notif-card__close"
                onClick={() => dismissBanner(item.id)}
                aria-label="Đóng thông báo"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
