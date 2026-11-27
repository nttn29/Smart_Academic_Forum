import { useCallback, useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { directChatApi } from '../../services/chatApi';

export default function useDirectUnread(enabled = true) {
  const [count, setCount] = useState(0);
  const refreshSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    if (!enabled || !sessionStorage.getItem('saf-chat-token')) {
      setCount(0);
      return;
    }
    try {
      const conversations = await directChatApi.list();
      if (sequence === refreshSequence.current)
        setCount(conversations.reduce((total, item) => total + (Number(item.unreadCount) || 0), 0));
    } catch {
      // Keep the last count during a temporary connection failure.
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !sessionStorage.getItem('saf-chat-token')) return undefined;
    refresh();
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${scheme}//${location.host}/ws-chat`,
      connectHeaders: { Authorization: `Bearer ${sessionStorage.getItem('saf-chat-token')}` },
      reconnectDelay: 2000,
      onConnect: () => {
        client.subscribe('/user/queue/direct/inbox', refresh);
        refresh();
      },
    });
    client.activate();
    const refreshWhenVisible = () => { if (!document.hidden) refresh(); };
    window.addEventListener('saf-direct-chat-read', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      refreshSequence.current += 1;
      client.deactivate();
      window.removeEventListener('saf-direct-chat-read', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [enabled, refresh]);

  return enabled ? count : 0;
}
