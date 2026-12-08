import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FolderOpen, LockKeyhole, LogOut, MessageCircle, MoreHorizontal, Plus, QrCode, RefreshCw, Search, Send, Settings, Trash2, Users, Wifi, WifiOff } from 'lucide-react';
import DirectChatPage from '../../components/chat/DirectChatPage';
import LecturerGroupCreate from '../../components/chat/LecturerGroupCreate';
import { ChatAttachmentPreview, ChatAttachmentTile, ChatPlusMenu } from '../../components/chat/ChatAttachmentControls';
import { validateChatFile } from '../../components/chat/chatAttachmentUtils';
import AccountAvatar from '../../components/common/AccountAvatar';
import useGroupChat from '../Student/Nhom/useGroupChat';
import { createChatMessageId, lecturerGroupApi } from '../../services/chatApi';
import { GroupLeaveModal, GroupMembersModal, GroupResourcesModal, GroupSettingsModal } from './LecturerGroupModals';
import './LecturerChat.css';

function GroupThread({ group, onBack, onInvite, onGroupUpdated, onGroupLeft, onMemberRemoved }) {
  const room = useGroupChat(group.id, 'lecturer-groups');
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [uploaded, setUploaded] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const menuRef = useRef(null);
  const messagesRef = useRef(null);
  const retryId = useRef(null);
  const myId = (() => { try { return JSON.parse(sessionStorage.getItem('saf-account-profile') || 'null')?.userId; } catch { return null; } })();
  const connected = room.status === 'Connected';
  const statusLabel = connected ? 'Đã kết nối' : room.status === 'Reconnecting' ? 'Đang kết nối lại' : room.status === 'Connecting' ? 'Đang kết nối' : 'Mất kết nối';

  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);
  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight });
  }, [room.messages]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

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

  const clearFile = () => {
    setFile(null);
    setFilePreview(null);
    setUploaded(null);
    setUploadProgress(null);
  };

  const loadAttachmentBlob = useCallback(
    (attachment) => lecturerGroupApi.blob(group.id, attachment),
    [group.id]
  );

  const downloadAttachment = useCallback(
    (attachment) => lecturerGroupApi.download(group.id, attachment).catch((failure) => setError(failure.message)),
    [group.id]
  );

  const send = async (event) => {
    event.preventDefault();
    if ((!draft.trim() && !file) || sending) return;
    setSending(true); setError('');
    try {
      retryId.current ||= createChatMessageId();
      let attachment = uploaded;
      if (file && !attachment) {
        attachment = await lecturerGroupApi.upload(group.id, file, setUploadProgress);
        setUploaded(attachment);
      }
      const message = await lecturerGroupApi.send(
        group.id,
        draft.trim(),
        retryId.current,
        attachment ? [attachment.id] : []
      );
      room.add(message);
      setDraft('');
      clearFile();
      retryId.current = null;
    } catch (failure) { setError(failure.message); }
    finally { setSending(false); setUploadProgress(null); }
  };
  return <div className="lecturer-group__thread">
    <header className="lecturer-group__thread-head">
      <button type="button" className="lecturer-group__back" onClick={onBack} aria-label="Quay lại danh sách nhóm"><ArrowLeft size={18} /></button>
      <span className="lecturer-group__thread-icon"><Users size={21} /></span>
      <div className="lecturer-group__thread-identity"><strong>{group.name}</strong><span className="lecturer-group__thread-meta">{group.code && <span>{group.code}</span>}<span className={`lecturer-group__status ${connected ? 'is-connected' : ''}`} role="status">{connected ? <Wifi size={12} /> : <WifiOff size={12} />}{statusLabel}</span></span></div>
      <div className="lecturer-group__head-actions">
        {group.role === 'OWNER' && <button type="button" className="lecturer-group__head-action" onClick={() => onInvite(group)}><QrCode size={16} /><span>Mã QR</span></button>}
        <div className="lecturer-group__more" ref={menuRef}>
          <button
            type="button"
            className={`lecturer-group__head-action lecturer-group__more-btn${menuOpen ? ' is-open' : ''}`}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Tùy chọn nhóm"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreHorizontal size={17} />
          </button>
          {menuOpen && (
            <div className="lecturer-group__menu" role="menu">
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setActiveModal('members'); }}>
                <Users size={15} />
                <span>Xem thành viên</span>
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setActiveModal('settings'); }}>
                <Settings size={15} />
                <span>Cài đặt nhóm</span>
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setActiveModal('resources'); }}>
                <FolderOpen size={15} />
                <span>Tài liệu &amp; link đã gửi</span>
              </button>
              <div className="lecturer-group__menu-divider" />
              <button type="button" role="menuitem" className="is-danger" onClick={() => { setMenuOpen(false); setActiveModal('leave'); }}>
                {group.role === 'OWNER' ? <Trash2 size={15} /> : <LogOut size={15} />}
                <span>{group.role === 'OWNER' ? 'Giải tán nhóm' : 'Rời nhóm'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
    {(room.error || error) && <p role="alert" className="lecturer-group__error">{room.error || error}</p>}
    <div ref={messagesRef} className="lecturer-group__messages">
      {room.hasMore && <button type="button" onClick={room.loadOlder} className="lecturer-group__load-older">Tải tin nhắn cũ</button>}
      {!room.loading && !room.messages.length && <div className="lecturer-group__empty-messages"><span><MessageCircle size={26} /></span><strong>Bắt đầu cuộc trò chuyện</strong><p>Trao đổi tài liệu, bài tập và giải đáp thắc mắc cùng các thành viên trong nhóm.</p></div>}
      {room.messages.map((message) => {
        const mine = String(message.senderAccountId) === String(myId);
        return <div key={message.id} className={`lecturer-group__message-row ${mine ? 'is-mine' : ''}`}>
          {!mine && <AccountAvatar name={message.senderName} className="lecturer-group__sender-avatar" />}
          <div className="lecturer-group__bubble">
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
            <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</time>
          </div>
        </div>;
      })}
    </div>
    <ChatAttachmentPreview file={file} previewUrl={filePreview} progress={uploadProgress} onRemove={clearFile} />
    <form
      onSubmit={send}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files?.[0]); }}
      className="lecturer-group__composer"
    >
      <ChatPlusMenu onSelectFile={chooseFile} disabled={sending} />
      <input
        aria-label="Nhập tin nhắn nhóm"
        value={draft}
        maxLength={2000}
        onChange={(event) => { setDraft(event.target.value); retryId.current = null; room.typing(); }}
        onPaste={(event) => {
          const image = [...event.clipboardData.items].find((item) => item.type.startsWith('image/'))?.getAsFile();
          if (image) {
            event.preventDefault();
            chooseFile(new File([image], image.type === 'image/jpeg' ? 'screenshot.jpg' : 'screenshot.png', { type: image.type }));
          }
        }}
        placeholder="Nhập tin nhắn cho nhóm..."
      />
      <button type="submit" disabled={sending || (!draft.trim() && !file)} aria-label="Gửi tin nhắn nhóm"><Send size={18} /></button>
    </form>
    {activeModal === 'members' && (
      <GroupMembersModal
        group={group}
        onClose={() => setActiveModal(null)}
        onMemberRemoved={onMemberRemoved}
      />
    )}
    {activeModal === 'settings' && (
      <GroupSettingsModal
        group={group}
        onClose={() => setActiveModal(null)}
        onUpdated={onGroupUpdated}
        onOpenInvite={onInvite}
        onRequestLeave={() => setActiveModal('leave')}
      />
    )}
    {activeModal === 'resources' && (
      <GroupResourcesModal
        group={group}
        messages={room.messages}
        onClose={() => setActiveModal(null)}
      />
    )}
    {activeModal === 'leave' && (
      <GroupLeaveModal
        group={group}
        onClose={() => setActiveModal(null)}
        onLeft={onGroupLeft}
      />
    )}
  </div>;
}

function LecturerGroups() {
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [inviteGroup, setInviteGroup] = useState(null);
  const filteredGroups = groups.filter(group => `${group.name} ${group.code || ''} ${group.faculty || ''}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const refresh = async () => {
    setLoading(true);
    try {
      const items = await lecturerGroupApi.list();
      setGroups(items);
      setSelected(previous => items.find(item => item.id === previous?.id) || items[0] || null);
      setError('');
    } catch (failure) { setError(failure.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);
  const showInvite = async group => {
    try { const result = await lecturerGroupApi.invite(group.id); setInviteGroup({ group, inviteToken: result.inviteToken }); setError(''); }
    catch (failure) { setError(failure.message); }
  };
  return <section className="lecturer-chat__groups">
    <div className="lecturer-group__toolbar">
      <div className="lecturer-group__heading"><span className="lecturer-group__heading-icon"><Users size={20} /></span><div><h2>Nhóm học tập</h2><p>Không gian trao đổi cùng sinh viên và đồng nghiệp</p></div></div>
      <div className="lecturer-group__toolbar-actions">
        <button type="button" onClick={refresh} disabled={loading} className="lecturer-group__refresh"><RefreshCw size={16} className={loading ? 'is-spinning' : ''} /><span>Làm mới</span></button>
        <button type="button" onClick={() => setShowCreate(true)} className="lecturer-group__create"><Plus size={18} /><span>Tạo nhóm</span></button>
      </div>
    </div>
    {error && <p role="alert" className="lecturer-group__error">{error}</p>}
    <div className={`lecturer-group__layout ${selected ? 'has-selection' : ''}`}>
      <aside className="lecturer-group__sidebar" aria-label="Danh sách nhóm học tập">
        <div className="lecturer-group__sidebar-top"><span>Danh sách nhóm <b>{groups.length}</b></span><label className="lecturer-group__search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tìm nhóm học tập" aria-label="Tìm nhóm học tập" /></label></div>
        <div className="lecturer-group__list">
          {filteredGroups.map(group => <div key={group.id} className={`lecturer-group__list-item ${selected?.id === group.id ? 'is-selected' : ''}`}>
            <button type="button" className="lecturer-group__select" onClick={() => setSelected(group)} aria-current={selected?.id === group.id ? 'true' : undefined}>
              <span className="lecturer-group__item-icon"><Users size={19} /></span>
              <span className="lecturer-group__item-copy"><strong>{group.name}</strong><small>{group.faculty || group.code || 'Nhóm học tập'}</small><span className="lecturer-group__item-tags"><span className={group.isPublic ? 'is-public' : 'is-private'}>{group.isPublic ? <Users size={11} /> : <LockKeyhole size={11} />}{group.isPublic ? 'Công khai' : 'Riêng tư'}</span>{group.role === 'OWNER' && <em>Nhóm của bạn</em>}</span></span>
            </button>
          </div>)}
          {!loading && !filteredGroups.length && <div className="lecturer-group__empty-list"><Users size={22} /><strong>{search ? 'Không tìm thấy nhóm' : 'Chưa có nhóm nào'}</strong><p>{search ? 'Thử tìm với tên hoặc mã nhóm khác.' : 'Tạo nhóm mới để bắt đầu trao đổi với sinh viên.'}</p></div>}
        </div>
      </aside>
      {selected ? (
        <GroupThread
          key={selected.id}
          group={selected}
          onBack={() => setSelected(null)}
          onInvite={showInvite}
          onGroupUpdated={(updated) => {
            setGroups((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
            setSelected((previous) => (previous?.id === updated.id ? updated : previous));
          }}
          onGroupLeft={(leftId) => {
            setGroups((previous) => {
              const remaining = previous.filter((item) => item.id !== leftId);
              setSelected(remaining[0] || null);
              return remaining;
            });
          }}
          onMemberRemoved={(groupId) => {
            setGroups((previous) =>
              previous.map((item) =>
                item.id === groupId ? { ...item, membersCount: Math.max(1, (item.membersCount || 1) - 1) } : item
              )
            );
            setSelected((previous) =>
              previous?.id === groupId ? { ...previous, membersCount: Math.max(1, (previous.membersCount || 1) - 1) } : previous
            );
          }}
        />
      ) : <div className="lecturer-group__welcome"><span><MessageCircle size={30} /></span><h3>Trao đổi trong nhóm học tập</h3><p>Chọn một nhóm ở bên trái để xem tin nhắn và trò chuyện cùng các thành viên.</p><button type="button" onClick={() => setShowCreate(true)}><Plus size={16} /> Tạo nhóm mới</button></div>}
    </div>
    {showCreate && <LecturerGroupCreate onClose={() => setShowCreate(false)} onCreated={group => { setGroups(previous => [group, ...previous]); setSelected(group); }} />}
    {inviteGroup && <LecturerGroupCreate initialCreated={inviteGroup} onClose={() => setInviteGroup(null)} />}
  </section>;
}

export default function ChatPage() {
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'groups' ? 'groups' : 'direct');
  return <section className="page-content lecturer-chat" aria-label="Tin nhắn giảng viên">
    <div className="lecturer-chat__tabs" role="tablist" aria-label="Loại tin nhắn">
      <button type="button" id="lecturer-direct-tab" role="tab" aria-selected={tab === 'direct'} aria-controls="lecturer-chat-panel"
        className={tab === 'direct' ? 'is-active' : ''} onClick={() => setTab('direct')}>
        <MessageCircle size={17} /><span>Tin nhắn riêng</span>
      </button>
      <button type="button" id="lecturer-groups-tab" role="tab" aria-selected={tab === 'groups'} aria-controls="lecturer-chat-panel"
        className={tab === 'groups' ? 'is-active' : ''} onClick={() => setTab('groups')}>
        <Users size={17} /><span>Nhóm học tập</span>
      </button>
    </div>
    <div id="lecturer-chat-panel" className="lecturer-chat__panel" role="tabpanel" aria-labelledby={tab === 'direct' ? 'lecturer-direct-tab' : 'lecturer-groups-tab'}>
      {tab === 'direct' ? <DirectChatPage hideTitle /> : <LecturerGroups />}
    </div>
  </section>;
}
