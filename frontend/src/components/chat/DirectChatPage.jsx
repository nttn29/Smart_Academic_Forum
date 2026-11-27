import { useCallback, useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { ArrowLeft, MessageCircle, Search, Send } from 'lucide-react';
import { directChatApi } from '../../services/chatApi';
import { initialForName } from '../common/initialForName';
import useGroupChat from '../../pages/Student/Nhom/useGroupChat';
import { ChatAttachmentPreview, ChatAttachmentTile, ChatPlusMenu } from './ChatAttachmentControls';
import { ChatNotificationToggle } from './ChatNotificationManager';
import { validateChatFile } from './chatAttachmentUtils';
import './DirectChatPage.css';

const timeLabel = (value) => value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';

export default function DirectChatPage({ selectedId }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(selectedId || null);
  const [showThread, setShowThread] = useState(Boolean(selectedId));
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [uploaded, setUploaded] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const retryId = useRef(null);
  const listRef = useRef(null);
  const readIdRef = useRef({});
  const refreshSeq = useRef(0);
  const activeIdRef = useRef(activeId);
  const room = useGroupChat(activeId, 'direct');
  const active = conversations.find((item) => item.id === activeId);
  const unreadTotal = conversations.reduce((sum, item) => sum + item.unreadCount, 0);
  const visible = conversations.filter((item) => `${item.peerName} ${item.peerCode}`.toLowerCase().includes(query.toLowerCase()));
  const myId = (() => { try { return JSON.parse(sessionStorage.getItem('saf-account-profile') || 'null')?.userId; } catch { return null; } })();

  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);

  const refresh = useCallback(async () => {
    const sequence = ++refreshSeq.current;
    try { const items = await directChatApi.list(); if (sequence === refreshSeq.current) { setConversations(items); setError(''); } }
    catch (failure) { if (sequence === refreshSeq.current) setError(failure.message); }
  }, []);
  const markRead = useCallback(async (id) => {
    try { await directChatApi.markRead(id); window.dispatchEvent(new Event('saf-direct-chat-read')); await refresh(); }
    catch (failure) { setError(failure.message); }
  }, [refresh]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (selectedId) { setActiveId(selectedId); setShowThread(true); } }, [selectedId]);
  useEffect(() => { activeIdRef.current = activeId; if (activeId) markRead(activeId); }, [activeId, markRead]);
  useEffect(() => {
    const last = room.messages.at(-1);
    if (last?.conversationId === activeId && last.senderId !== myId && last.id > (readIdRef.current[activeId] || 0)) {
      readIdRef.current[activeId] = last.id;
      markRead(activeId);
    }
  }, [room.messages, activeId, myId, markRead]);
  useEffect(() => {
    const token = sessionStorage.getItem('saf-chat-token');
    if (!token) return;
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${scheme}//${location.host}/ws-chat`,
      connectHeaders: { Authorization: `Bearer ${token}` }, reconnectDelay: 2000,
      onConnect: () => { client.subscribe('/user/queue/direct/inbox', refresh); refresh(); },
    });
    client.activate();
    return () => { client.deactivate(); };
  }, [refresh]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [room.messages]);

  const clearFile = () => {
    setFile(null);
    setFilePreview(null);
    setUploaded(null);
    setUploadProgress(null);
  };

  const open = (id) => {
    setActiveId(id);
    setShowThread(true);
    clearFile();
  };

  const chooseFile = (chosen) => {
    if (!chosen) return;
    const validationError = validateChatFile(chosen);
    if (validationError) { setError(validationError); return; }
    setError('');
    setFilePreview(chosen.type.startsWith('image/') ? URL.createObjectURL(chosen) : null);
    setFile(chosen);
    setUploaded(null);
    retryId.current = null;
  };

  const loadAttachmentBlob = useCallback(
    (attachment) => directChatApi.blob(activeId, attachment),
    [activeId]
  );

  const downloadAttachment = useCallback(
    (attachment) => directChatApi.download(activeId, attachment).catch((failure) => setError(failure.message)),
    [activeId]
  );

  const send = async (event) => {
    event.preventDefault();
    if (!activeId || (!draft.trim() && !file) || sending) return;
    setSending(true); setError('');
    retryId.current ||= crypto.randomUUID();
    try {
      let attachment = uploaded;
      if (file && !attachment) {
        attachment = await directChatApi.upload(activeId, file, setUploadProgress);
        setUploaded(attachment);
      }
      const message = await directChatApi.send(
        activeId,
        draft.trim(),
        retryId.current,
        attachment ? [attachment.id] : []
      );
      room.add(message);
      setDraft('');
      clearFile();
      retryId.current = null;
      refresh();
    } catch (failure) { setError(failure.message); }
    finally { setSending(false); setUploadProgress(null); }
  };

  const connection = room.status === 'Connected' ? 'Đã kết nối' : room.status === 'Reconnecting' ? 'Đang kết nối lại'
    : room.status === 'Connecting' ? 'Đang kết nối' : 'Mất kết nối';

  const lastPreview = (item) => {
    if (item.lastMessage?.content) return item.lastMessage.content;
    const firstFile = item.lastMessage?.attachments?.[0];
    if (firstFile) return `📎 ${firstFile.name}`;
    return item.peerCode;
  };

  return <section className="saf-direct-chat saf-direct-chat--without-title" aria-label="Tin nhắn riêng">
    {unreadTotal > 0 && <div className="saf-direct-chat__notice" role="status" aria-live="polite">
      <span className="saf-direct-chat__notice-dot" /> Bạn có <strong>{unreadTotal} tin nhắn chưa đọc</strong>
    </div>}
    {error && <p role="alert" className="saf-direct-chat__error">{error}</p>}
    <div className={`saf-direct-chat__body ${showThread ? 'is-thread' : ''}`}>
      <aside className="saf-direct-chat__inbox" aria-label="Danh sách hội thoại">
        <div className="saf-direct-chat__inbox-top">
          <strong>Hội thoại</strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ChatNotificationToggle />
            <span>{conversations.length}</span>
          </div>
        </div>
        <label className="saf-direct-chat__search"><Search size={17} /><input aria-label="Tìm hội thoại" value={query}
          onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc mã..." /></label>
        <div className="saf-direct-chat__conversation-list">
          {visible.map((item) => <button key={item.id} type="button" onClick={() => open(item.id)}
            className={`saf-direct-chat__conversation ${activeId === item.id ? 'is-active' : ''} ${item.unreadCount ? 'is-unread' : ''}`}
            aria-label={`${item.peerName}${item.unreadCount ? `, ${item.unreadCount} tin nhắn chưa đọc` : ''}`}>
            <span className="saf-direct-chat__avatar" aria-hidden="true">{initialForName(item.peerName)}</span>
            <span className="saf-direct-chat__conversation-copy">
              <span className="saf-direct-chat__conversation-top"><strong>{item.peerName}</strong><time dateTime={item.lastMessage?.createdAt}>{timeLabel(item.lastMessage?.createdAt)}</time></span>
              <span className="saf-direct-chat__conversation-bottom"><span>{lastPreview(item)}</span>
                {item.unreadCount > 0 && <b className="saf-direct-chat__unread-badge">{item.unreadCount > 99 ? '99+' : item.unreadCount}</b>}</span>
            </span>
          </button>)}
          {!visible.length && <p className="saf-direct-chat__empty-list">{query ? 'Không tìm thấy hội thoại.' : 'Chưa có hội thoại. Sinh viên có thể bấm “Hỏi bài” để bắt đầu.'}</p>}
        </div>
      </aside>
      <div className="saf-direct-chat__thread">
        {active ? <>
          <div className="saf-direct-chat__thread-head">
            <button type="button" onClick={() => setShowThread(false)} className="saf-direct-chat__back" aria-label="Quay lại hội thoại"><ArrowLeft size={19} /></button>
            <span className="saf-direct-chat__avatar" aria-hidden="true">{initialForName(active.peerName)}</span>
            <div className="saf-direct-chat__contact"><strong>{active.peerName}</strong><span>{active.peerRole === 'LECTURER' ? 'Giảng viên' : 'Sinh viên'} · {active.peerCode}</span></div>
            <span className={`saf-direct-chat__connection ${room.status === 'Connected' ? 'is-connected' : ''}`} role="status"><i />{connection}</span>
          </div>
          {room.error && <p role="alert" className="saf-direct-chat__error">{room.error}</p>}
          <div ref={listRef} className="saf-direct-chat__messages" aria-live="polite">
            {room.hasMore && <button type="button" onClick={room.loadOlder} disabled={room.loading} className="saf-direct-chat__older">{room.loading ? 'Đang tải...' : 'Tải tin nhắn cũ'}</button>}
            {!room.loading && !room.messages.length && <div className="saf-direct-chat__start"><MessageCircle size={24} /><strong>Bắt đầu trò chuyện</strong><span>Gửi tin nhắn đầu tiên để trao đổi bài học.</span></div>}
            {room.messages.map((message) => {
              const mine = String(message.senderId) === String(myId);
              return <div key={message.id} className={`saf-direct-chat__message ${mine ? 'is-mine' : ''}`}>
                <div className="saf-direct-chat__bubble">
                  {!mine && <strong>{message.senderName}</strong>}
                  {message.content && <p>{message.content}</p>}
                  {message.attachments?.map((attachment) => (
                    <ChatAttachmentTile
                      key={attachment.id}
                      attachment={attachment}
                      loadBlob={loadAttachmentBlob}
                      onDownload={downloadAttachment}
                      mine={mine}
                    />
                  ))}
                  <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('vi-VN')}</time>
                </div>
              </div>;
            })}
          </div>
          <ChatAttachmentPreview file={file} previewUrl={filePreview} progress={uploadProgress} onRemove={clearFile} />
          <form
            onSubmit={send}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files?.[0]); }}
            className="saf-direct-chat__composer"
          >
            <ChatPlusMenu onSelectFile={chooseFile} disabled={sending} />
            <input
              aria-label="Nhập tin nhắn"
              value={draft}
              maxLength={2000}
              onChange={(event) => { setDraft(event.target.value); retryId.current = null; }}
              onPaste={(event) => {
                const image = [...event.clipboardData.items].find((item) => item.type.startsWith('image/'))?.getAsFile();
                if (image) {
                  event.preventDefault();
                  chooseFile(new File([image], image.type === 'image/jpeg' ? 'screenshot.jpg' : 'screenshot.png', { type: image.type }));
                }
              }}
              placeholder="Viết tin nhắn..."
            />
            <button type="submit" disabled={sending || (!draft.trim() && !file)} aria-label="Gửi tin nhắn"><Send size={18} /></button>
          </form>
        </> : <div className="saf-direct-chat__idle"><span><MessageCircle size={30} /></span><strong>Chọn một hội thoại</strong><p>Nội dung trao đổi sẽ xuất hiện tại đây.</p></div>}
      </div>
    </div>
  </section>;
}
