import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { chatApi, createChatMessageId } from '../../../services/chatApi';
import { ChatAttachmentPreview, ChatPlusMenu } from '../../../components/chat/ChatAttachmentControls';
import { validateChatFile } from '../../../components/chat/chatAttachmentUtils';
import useGroupChat from './useGroupChat';
import GroupMembersPanel from './GroupMembersPanel';
import GroupMessageList from './GroupMessageList';
import GroupSharedFiles from './GroupSharedFiles';

const statusText = {
  Connecting: 'Đang kết nối', Connected: 'Đã kết nối', Reconnecting: 'Đang kết nối lại',
  Disconnected: 'Mất kết nối', 'Connection Error': 'Lỗi kết nối',
};

export default function GroupRoom({ selectedGroup, setSelectedGroup, setGroups, onShowToast }) {
  const [chatTab, setChatTab] = useState('messages');
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);
  const [uploaded, setUploaded] = useState(null);
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [members, setMembers] = useState([]);
  const [inviteCode, setInviteCode] = useState('');
  const [lecturers, setLecturers] = useState([]);
  const [lecturerAccountId, setLecturerAccountId] = useState('');
  const [allFiles, setAllFiles] = useState([]);
  const [joining, setJoining] = useState(false);
  const retryId = useRef(null);
  const room = useGroupChat(selectedGroup?.role ? selectedGroup.id : null);
  const { setError } = room;
  const [hiddenConnectedKey, setHiddenConnectedKey] = useState(null);
  const connectedKey = room.status === 'Connected' ? `${selectedGroup?.id ?? ''}:Connected` : null;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHiddenConnectedKey(connectedKey);
    }, connectedKey ? 3000 : 0);
    return () => window.clearTimeout(timer);
  }, [connectedKey]);

  const showStatusPopup =
    Boolean(room.status) &&
    (room.status !== 'Connected' || hiddenConnectedKey !== connectedKey);

  useEffect(() => {
    if (!selectedGroup?.role) return;
    let active = true;
    chatApi.members(selectedGroup.id).then((result) => { if (active) setMembers(result); })
      .catch((error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [selectedGroup?.id, selectedGroup?.role, setError]);

  useEffect(() => {
    if (chatTab !== 'files' || !selectedGroup?.role) return;
    let active = true;
    chatApi.files(selectedGroup.id).then((items) => { if (active) setAllFiles(items); })
      .catch((error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [chatTab, selectedGroup?.id, selectedGroup?.role, setError]);

  useEffect(() => {
    if (selectedGroup?.role !== 'OWNER') return;
    fetch('/api/lecturers').then((response) => response.ok ? response.json() : [])
      .then(setLecturers).catch(() => setLecturers([]));
  }, [selectedGroup?.role]);

  if (!selectedGroup) return null;

  const join = async () => {
    setJoining(true);
    try {
      const group = await chatApi.join(selectedGroup.id);
      setGroups((previous) => previous.map((item) => item.id === group.id ? group : item));
      setSelectedGroup(group);
    } catch (error) { room.setError(error.message); }
    finally { setJoining(false); }
  };

  const invite = async (event) => {
    event.preventDefault();
    try {
      const group = await chatApi.invite(selectedGroup.id, inviteCode.trim());
      setSelectedGroup(group); setGroups((previous) => previous.map((item) => item.id === group.id ? group : item));
      setMembers(await chatApi.members(selectedGroup.id)); setInviteCode('');
      onShowToast?.('Đã thêm thành viên.', 'success');
    } catch (error) { room.setError(error.message); }
  };

  const inviteLecturer = async (event) => {
    event.preventDefault();
    try {
      const group = await chatApi.inviteLecturer(selectedGroup.id, lecturerAccountId);
      setSelectedGroup(group); setGroups((previous) => previous.map((item) => item.id === group.id ? group : item));
      setMembers(await chatApi.members(selectedGroup.id)); setLecturerAccountId('');
      onShowToast?.('Đã cấp quyền tham gia nhóm cho giảng viên.', 'success');
    } catch (error) { room.setError(error.message); }
  };

  const remove = async (studentCode) => {
    try {
      await chatApi.remove(selectedGroup.id, studentCode);
      setMembers((previous) => previous.filter((member) => member.studentId !== studentCode));
      setGroups((previous) => previous.map((item) => item.id === selectedGroup.id ? { ...item, membersCount: item.membersCount - 1 } : item));
    } catch (error) { room.setError(error.message); }
  };

  const removeLecturer = async (accountId) => {
    try {
      await chatApi.removeLecturer(selectedGroup.id, accountId);
      setMembers((previous) => previous.filter((member) => !(member.role === 'LECTURER' && member.id === accountId)));
      setGroups((previous) => previous.map((item) => item.id === selectedGroup.id ? { ...item, membersCount: item.membersCount - 1 } : item));
    } catch (error) { room.setError(error.message); }
  };

  const leave = async () => {
    try {
      await chatApi.leave(selectedGroup.id);
      setGroups((previous) => previous.map((item) => item.id === selectedGroup.id ? { ...item, role: null, membersCount: item.membersCount - 1 } : item));
      setSelectedGroup(null);
    } catch (error) { room.setError(error.message); }
  };

  const send = async (event) => {
    event.preventDefault();
    if (sending || (!draft.trim() && !file)) return;
    if (draft.length > 2000) return room.setError('Tin nhắn tối đa 2.000 ký tự.');
    setSending(true); room.setError('');
    try {
      retryId.current ||= createChatMessageId();
      let attachment = uploaded;
      if (file && !attachment) { attachment = await chatApi.upload(selectedGroup.id, file, setUploadProgress); setUploaded(attachment); }
      const message = await chatApi.send(selectedGroup.id, draft.trim(), retryId.current,
        attachment ? [attachment.id] : []);
      room.add(message); setDraft(''); setFile(null); setFilePreview(null); setUploaded(null); retryId.current = null;
    } catch (error) { room.setError(error.message); }
    finally { setSending(false); setUploadProgress(null); }
  };

  const chooseFile = (chosen) => {
    if (!chosen) return;
    const validationError = validateChatFile(chosen);
    if (validationError) {
      room.setError(validationError); return;
    }
    room.setError('');
    setFilePreview(chosen.type.startsWith('image/') ? URL.createObjectURL(chosen) : null);
    setFile(chosen); setUploaded(null); retryId.current = null;
  };

  const clearFile = () => {
    setFile(null);
    setFilePreview(null);
    setUploaded(null);
    setUploadProgress(null);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[min(740px,80vh)] min-h-[420px] text-left">
      <div className="p-3.5 bg-[#0F2942] text-white flex flex-wrap items-center justify-between gap-2 border-b border-[#183a5c]">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={() => setSelectedGroup(null)} aria-label="Quay lại danh sách nhóm" className="p-1.5 hover:bg-slate-700/80 rounded-lg text-slate-300"><ArrowLeft size={18} /></button>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-white truncate">{selectedGroup.name} <span className="text-[10px] bg-red-600 px-2 py-0.5 rounded">#{selectedGroup.code}</span></h3>
            <p className="text-[11px] text-slate-300">{selectedGroup.membersCount} thành viên • {selectedGroup.faculty} • {selectedGroup.role === 'OWNER' ? 'Trưởng nhóm' : selectedGroup.role ? 'Thành viên' : 'Chưa tham gia'}</p>
          </div>
        </div>
        {selectedGroup.role && <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg">
          <button type="button" onClick={() => setChatTab('messages')} className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${chatTab === 'messages' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-300 hover:text-white hover:bg-slate-700/70'}`}>Thảo luận</button>
          <button type="button" onClick={() => setChatTab('files')} className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${chatTab === 'files' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-300 hover:text-white hover:bg-slate-700/70'}`}>Tệp</button>
          <button type="button" onClick={() => setChatTab((current) => current === 'members' ? 'messages' : 'members')} className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${chatTab === 'members' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-300 hover:text-white hover:bg-slate-700/70'}`}>Thành viên</button>
        </div>}
      </div>

      {!selectedGroup.role ? <div className="flex-1 flex flex-col items-center justify-center p-6 text-sm text-slate-600 gap-3">
        <p>{selectedGroup.description}</p><p>Bạn cần tham gia nhóm để đọc và gửi tin nhắn.</p>
        {selectedGroup.isPublic && <button type="button" disabled={joining} onClick={join} className="bg-blue-600 text-white rounded-lg px-4 py-2">{joining ? 'Đang tham gia...' : 'Tham gia nhóm'}</button>}
        {!selectedGroup.isPublic && <p>Nhóm riêng tư cần trưởng nhóm thêm bạn bằng mã sinh viên.</p>}
      </div> : <div className="relative flex-1 flex flex-col min-h-0">
        {showStatusPopup && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20">
            <div
              role="status"
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-md border backdrop-blur-sm animate-in fade-in slide-in-from-top-2 duration-200 ${
                room.status === 'Connected'
                  ? 'bg-emerald-50/95 text-emerald-700 border-emerald-200/90'
                  : 'bg-amber-50/95 text-amber-800 border-amber-200/90'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full ${
                  room.status === 'Connected' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              <span>{statusText[room.status] || room.status}</span>
            </div>
          </div>
        )}
        {room.error && <p role="alert" className="px-4 py-2 text-xs bg-red-50 text-red-700">{room.error}</p>}
        {chatTab === 'members' ? (
          <GroupMembersPanel
            members={members}
            isOwner={selectedGroup.role === 'OWNER'}
            inviteCode={inviteCode}
            onInviteCodeChange={setInviteCode}
            onInviteStudent={invite}
            lecturers={lecturers}
            lecturerAccountId={lecturerAccountId}
            onLecturerAccountChange={setLecturerAccountId}
            onInviteLecturer={inviteLecturer}
            onRemoveMember={remove}
            onRemoveLecturer={removeLecturer}
            onLeaveGroup={leave}
          />
        ) : chatTab === 'messages' ? <div className="flex-1 flex flex-col min-h-0 bg-[#f8fbff]">
          <GroupMessageList group={selectedGroup} messages={room.messages} typingUsers={room.typingUsers}
            loading={room.loading} hasMore={room.hasMore} onLoadOlder={room.loadOlder} onDownload={(attachment) => chatApi.download(selectedGroup.id, attachment).catch((error) => room.setError(error.message))} />
          <ChatAttachmentPreview file={file} previewUrl={filePreview} progress={uploadProgress} onRemove={clearFile} />
          {sending && uploadProgress == null && <p role="status" className="px-[17px] pt-1 text-xs text-blue-700">Đang gửi tin nhắn...</p>}
          <form
            onSubmit={send}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files?.[0]); }}
            className="mx-[17px] my-3 flex items-center gap-2 rounded-[15px] border border-[#dbe3ee] bg-white py-[5px] pr-[5px] pl-[7px] shadow-[0_2px_9px_rgba(15,41,66,0.04)] focus-within:border-[#93c5fd] focus-within:ring-[3px] focus-within:ring-[#dbeafe]"
          >
            <ChatPlusMenu onSelectFile={chooseFile} disabled={sending} />
            <textarea
              value={draft}
              rows={1}
              maxLength={2000}
              onChange={(event) => { setDraft(event.target.value); retryId.current = null; room.typing(); }}
              onPaste={(event) => {
                const image = [...event.clipboardData.items].find((item) => item.type.startsWith('image/'))?.getAsFile();
                if (image) { event.preventDefault(); chooseFile(new File([image], image.type === 'image/jpeg' ? 'screenshot.jpg' : 'screenshot.png', { type: image.type })); }
              }}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(event); } }}
              placeholder="Nhập tin nhắn (Enter gửi, Shift+Enter xuống dòng)"
              className="flex-1 min-w-0 resize-none border-0 bg-transparent py-2 text-[13px] leading-[1.4] text-[#0f2942] placeholder:text-[#94a3b8] focus:outline-none max-h-28 overflow-y-auto"
            />
            <button
              type="submit"
              disabled={sending || (!draft.trim() && !file)}
              aria-label="Gửi tin nhắn"
              className="grid h-[37px] w-[37px] flex-none place-items-center rounded-[11px] border-0 bg-[#2563eb] text-white transition-colors hover:bg-[#1d4ed8] disabled:cursor-default disabled:bg-[#cbd5e1] cursor-pointer"
            >
              <Send size={18} />
            </button>
          </form>
        </div> : <GroupSharedFiles files={allFiles} onDownload={(attachment) => chatApi.download(selectedGroup.id, attachment).catch((error) => room.setError(error.message))} />}
      </div>}
    </div>
  );
}
