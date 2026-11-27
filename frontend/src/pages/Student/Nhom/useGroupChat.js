import { useCallback, useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { chatApi, directChatApi, lecturerGroupApi } from '../../../services/chatApi';
import { mergeChatMessages } from './chatMessages';

export default function useGroupChat(groupId, kind = 'groups') {
  const historyApi = kind === 'direct' ? directChatApi : kind === 'lecturer-groups' ? lecturerGroupApi : chatApi;
  const queue = kind === 'direct' ? 'direct' : 'groups';
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState(groupId && chatApi.token() ? 'Connecting' : 'Disconnected');
  const [typingUsers, setTypingUsers] = useState({});
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const clientRef = useRef(null);
  const messagesRef = useRef([]);
  const typingTimer = useRef(null);
  const activeGroup = useRef(groupId);
  const sendTime = useRef(0);

  const add = useCallback((incoming) => {
    setMessages((previous) => {
      const next = mergeChatMessages(previous, Array.isArray(incoming) ? incoming : [incoming]);
      messagesRef.current = next;
      return next;
    });
  }, []);

  const loadOlder = useCallback(async () => {
    if (!groupId || loading || !hasMore || !messagesRef.current.length) return;
    setLoading(true);
    try {
      const page = await historyApi.history(groupId, messagesRef.current[0].id);
      if (activeGroup.current !== groupId) return;
      add(page); setHasMore(page.length === 30);
    } catch (e) { setError(e.message); }
    finally { if (activeGroup.current === groupId) setLoading(false); }
  }, [groupId, kind, loading, hasMore, add]);

  useEffect(() => {
    activeGroup.current = groupId;
    messagesRef.current = []; setMessages([]); setTypingUsers({}); setHasMore(false); setError('');
    setStatus(groupId ? 'Connecting' : 'Disconnected');
    if (!groupId || !chatApi.token()) return;
    let active = true; let connectedBefore = false; let revoked = false; let fatal = false; let syncRun = 0;
    const sync = async (run, reconnecting) => {
      setLoading(true);
      try {
        const knownId = reconnecting ? messagesRef.current.at(-1)?.id : null;
        let beforeId = null;
        do {
          const page = await historyApi.history(groupId, beforeId, reconnecting ? 50 : 30);
          if (!active || run !== syncRun) return;
          add(page);
          if (!reconnecting) { setHasMore(page.length === 30); break; }
          if (!page.length || page.some((message) => message.id <= knownId) || page.length < 50) break;
          beforeId = page[0].id;
        } while (active);
      } catch (e) { if (active) setError(e.message); }
      finally { if (active && run === syncRun) setLoading(false); }
    };
    const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${scheme}//${window.location.host}/ws-chat`,
      connectHeaders: { Authorization: `Bearer ${chatApi.token()}` },
      reconnectDelay: 2000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (!active) return;
        client.reconnectDelay = 2000;
        setStatus('Connected');
        client.subscribe(`/user/queue/${queue}/${groupId}`, (frame) => add(JSON.parse(frame.body)));
        if (kind !== 'direct') client.subscribe(`/user/queue/groups/${groupId}/typing`, (frame) => {
          const item = JSON.parse(frame.body);
          setTypingUsers((previous) => {
            const next = { ...previous };
            if (item.typing) next[item.senderId] = { name: item.senderName, expires: Date.now() + 3000 };
            else delete next[item.senderId];
            return next;
          });
        });
        if (kind !== 'direct') client.subscribe(`/user/queue/groups/${groupId}/revoked`, () => {
          revoked = true;
          messagesRef.current = []; setMessages([]); setTypingUsers({});
          setError('Bạn đã bị xóa khỏi nhóm.'); setStatus('Disconnected'); client.deactivate();
        });
        // Subscribe first, then load persisted messages to close the connection gap.
        sync(++syncRun, connectedBefore && messagesRef.current.length > 0); connectedBefore = true;
      },
      onWebSocketClose: () => {
        if (!active || revoked || fatal) return;
        setStatus('Reconnecting');
        client.reconnectDelay = Math.min((client.reconnectDelay || 2000) * 2, 15000);
      },
      onWebSocketError: () => { if (active) setStatus('Connection Error'); },
      onStompError: () => { if (active) { fatal = true; setStatus('Connection Error'); setError('Kết nối chat bị từ chối. Hãy đăng nhập lại hoặc kiểm tra quyền nhóm.'); client.deactivate(); } },
    });
    clientRef.current = client;
    sync(++syncRun, false);
    client.activate();
    let offlineStop = Promise.resolve();
    const offline = () => {
      if (!active || revoked || fatal) return;
      setStatus('Reconnecting');
      offlineStop = client.deactivate();
    };
    const online = () => {
      offlineStop.then(() => { if (active && !revoked && !fatal) client.activate(); });
    };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    const cleanup = window.setInterval(() => setTypingUsers((previous) =>
      Object.fromEntries(Object.entries(previous).filter(([, value]) => value.expires > Date.now()))), 1000);
    return () => {
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      active = false; window.clearInterval(cleanup); window.clearTimeout(typingTimer.current);
      client.deactivate(); if (clientRef.current === client) clientRef.current = null;
    };
  }, [groupId, kind, add]);

  const typing = useCallback(() => {
    const client = clientRef.current;
    if (!client?.connected || kind === 'direct') return;
    if (Date.now() - sendTime.current >= 1000) {
      sendTime.current = Date.now();
      client.publish({ destination: `/app/groups/${groupId}/typing`, body: JSON.stringify({ typing: true }) });
    }
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      if (client.connected) client.publish({ destination: `/app/groups/${groupId}/typing`, body: JSON.stringify({ typing: false }) });
    }, 2000);
  }, [groupId, kind]);

  return { messages, status, typingUsers, loading, hasMore, error, add, loadOlder, typing, setError };
}
