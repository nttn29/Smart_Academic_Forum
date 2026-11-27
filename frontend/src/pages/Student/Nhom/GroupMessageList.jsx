import React, { useCallback, useEffect, useRef } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { Shield } from 'lucide-react';
import { chatApi } from '../../../services/chatApi';
import { ChatAttachmentTile } from '../../../components/chat/ChatAttachmentControls';

export default function GroupMessageList({ group, messages, typingUsers, loading, hasMore, onLoadOlder, onDownload }) {
  const list = useRef(null);
  const previous = useRef({ height: 0, count: 0 });
  let myId = null;
  try { myId = JSON.parse(window.sessionStorage.getItem('saf-account-profile') || window.sessionStorage.getItem('saf-student-profile') || 'null')?.userId; } catch { /* empty */ }

  const loadAttachmentBlob = useCallback(
    (attachment) => chatApi.blob(group.id, attachment),
    [group.id]
  );

  useEffect(() => {
    const element = list.current; if (!element) return;
    const old = previous.current;
    const addedOlder = messages.length > old.count && old.count > 0 && messages[0]?.id < old.firstId;
    const wasNearBottom = old.height - element.scrollTop - element.clientHeight < 150;
    if (addedOlder) element.scrollTop += element.scrollHeight - old.height;
    else if (wasNearBottom || old.count === 0)
      element.scrollTop = element.scrollHeight;
    previous.current = { height: element.scrollHeight, count: messages.length, firstId: messages[0]?.id };
  }, [messages]);

  return <div ref={list} className="flex-1 p-3 sm:p-5 overflow-y-auto space-y-3">
    <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3 text-xs text-slate-700">
      <p className="font-semibold text-[#0F2942] mb-1">Mô tả không gian làm việc:</p>
      <p>{group.description}</p>
      <div className="mt-2 text-[10px] text-blue-600 font-medium flex items-center gap-1"><Shield size={12} />Tuân thủ Quy chế Liêm chính Học thuật ĐH Duy Tân</div>
    </div>
    {hasMore && <button type="button" disabled={loading} onClick={onLoadOlder} className="block mx-auto text-xs text-blue-600 hover:underline">{loading ? 'Đang tải...' : 'Tải tin nhắn cũ'}</button>}
    {messages.length ? messages.map((message) => {
      const isMe = String(message.senderAccountId) === String(myId);
      return <div key={message.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
        {!isMe && <AccountAvatar name={message.senderName} src={message.senderAvatar} className="w-8 h-8 text-xs shrink-0" />}
        <div
          className={`max-w-[min(78%,520px)] min-w-0 px-[13px] py-[10px] text-[12.5px] leading-[1.5] shadow-[0_3px_10px_rgba(15,41,66,0.05)] ${
            isMe
              ? 'rounded-[15px_5px_15px_15px] border border-[#2563eb] bg-[#2563eb] text-white'
              : 'rounded-[5px_15px_15px_15px] border border-[#e2e8f0] bg-white text-[#334155]'
          }`}
        >
          {!isMe && <strong className="block mb-1 text-[11px] font-semibold text-[#1d4ed8]">{message.senderName}</strong>}
          {message.content && <p className="m-0 whitespace-pre-wrap break-words">{message.content}</p>}
          {message.attachments?.map((attachment) => (
            <ChatAttachmentTile
              key={attachment.id}
              attachment={attachment}
              loadBlob={loadAttachmentBlob}
              onDownload={onDownload}
              mine={isMe}
            />
          ))}
          <time
            className={`block mt-1.5 text-right text-[10px] ${isMe ? 'text-[#dbeafe]' : 'text-[#94a3b8]'}`}
            dateTime={message.createdAt}
          >
            {new Date(message.createdAt).toLocaleString('vi-VN')}
          </time>
        </div>
      </div>;
    }) : !loading && <p className="text-center py-10 text-slate-400 text-xs">Chưa có tin nhắn nào trong nhóm này.</p>}
    {Object.values(typingUsers).map((user) => <p key={user.name} className="text-xs text-slate-500 italic">{user.name} đang nhập...</p>)}
  </div>;
}
