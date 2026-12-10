import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, FileText, History, Image as ImageIcon, Plus, RefreshCw, Send, X } from 'lucide-react';
import { aiMultipartRequest, aiRequest } from '../../../services/apiFetch';
import {
  attachmentContextForHistory, copilotHistoryKey, copilotRecentHistory, loadCopilotHistory, MAX_SAVED_CHATS,
  saveCopilotHistory
} from '../../../services/copilotHistory';

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
const DOC_EXTENSIONS = ['pdf', 'docx', 'pptx', 'xlsx', 'txt', 'md', 'csv'];

const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

import {
  copilotQuickPrompts,
  initialCopilotMessage
} from '../Data/aiCopilotData';
import CopilotHistoryList from './CopilotHistoryList';
import CopilotMessageList from './CopilotMessageList';
import CopilotPromptList from './CopilotPromptList';

export default function AiCopilotModal(props) {
  const historyKey = copilotHistoryKey(sessionStorage);
  return <AccountCopilotModal key={historyKey ?? 'guest'} historyKey={historyKey} {...props} />;
}

function AccountCopilotModal({ isOpen, onClose, historyKey }) {
  const [messages, setMessages] = useState([initialCopilotMessage]);
  const [inputVal, setInputVal] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isAnalyzingAttachment, setIsAnalyzingAttachment] = useState(false);
  const [error, setError] = useState('');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [attachedFile, setAttachedFile] = useState(null);
  const [activeFileContext, setActiveFileContext] = useState(null);
  const [currentChatId, setCurrentChatId] = useState(() => crypto.randomUUID());

  const attachMenuRef = useRef(null);
  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);

  const [chatHistory, setChatHistory] = useState(() => loadCopilotHistory(localStorage, historyKey));
  const chatHistoryRef = useRef(chatHistory);
  const messagesEndRef = useRef(null);
  const requestEpoch = useRef(0);
  const pendingRequest = useRef(false);

  const invalidateRequest = useCallback(() => {
    requestEpoch.current += 1;
    pendingRequest.current = false;
  }, []);

  useEffect(() => invalidateRequest, [invalidateRequest]);

  useEffect(() => {
    if (!isHistoryOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isThinking, isHistoryOpen]);

  const saveChatHistory = useCallback((nextHistory) => {
    if (copilotHistoryKey(sessionStorage) !== historyKey) return;
    const recent = nextHistory.slice(0, MAX_SAVED_CHATS);
    chatHistoryRef.current = recent;
    setChatHistory(recent);
    saveCopilotHistory(localStorage, historyKey, recent);
  }, [historyKey]);

  const autoSaveCurrentChat = useCallback((updatedMessages = messages, context = activeFileContext) => {
    const firstMessage = updatedMessages.find((message) => message.sender === 'user');
    if (!firstMessage) return;

    const firstText = firstMessage.text?.trim() || 'Cuộc trò chuyện mới';
    const title = firstText.length > 55 ? firstText.slice(0, 52) + '...' : firstText;
    const now = new Date();
    const timeDisplay =
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ' • ' + now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    const updatedChat = {
      id: currentChatId,
      title,
      timeDisplay,
      messages: updatedMessages.map((message) => message.attachment
        ? { ...message, attachment: { ...message.attachment, previewUrl: null } }
        : message),
      attachmentContext: attachmentContextForHistory(context),
      updatedAt: now.toISOString()
    };
    const previous = chatHistoryRef.current.filter((chat) => chat.id !== currentChatId);
    saveChatHistory([updatedChat, ...previous]);
  }, [activeFileContext, currentChatId, messages, saveChatHistory]);

  const resetActiveChat = useCallback(() => {
    invalidateRequest();
    setMessages([initialCopilotMessage]);
    setInputVal('');
    setIsThinking(false);
    setIsAnalyzingAttachment(false);
    setError('');
    setAttachedFile(null);
    setActiveFileContext(null);
    setIsAttachMenuOpen(false);
    setCurrentChatId(crypto.randomUUID());
  }, [invalidateRequest]);

  useEffect(() => {
    if (!isAttachMenuOpen) return undefined;
    const handleOutside = (event) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(event.target)) {
        setIsAttachMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [isAttachMenuOpen]);

  const handleSelectAttachment = (event, kind) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setIsAttachMenuOpen(false);
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowed = kind === 'image' ? IMAGE_EXTENSIONS : DOC_EXTENSIONS;
    if (!allowed.includes(ext)) {
      setError(
        kind === 'image'
          ? 'Chỉ hỗ trợ ảnh định dạng PNG, JPG, JPEG, WEBP.'
          : 'Chỉ hỗ trợ tệp PDF, DOCX, PPTX, XLSX, TXT, MD, CSV.'
      );
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError('Tệp đính kèm vượt quá dung lượng tối đa 8 MB.');
      return;
    }

    setError('');
    const baseAttachment = {
      file,
      name: file.name,
      sizeLabel: formatFileSize(file.size),
      type: kind,
      format: ext.toUpperCase(),
      previewUrl: null
    };

    if (kind === 'image') {
      const reader = new FileReader();
      setAttachedFile(baseAttachment);
      reader.onload = (loadEvent) => {
        setAttachedFile((current) => current?.file === file
          ? { ...current, previewUrl: loadEvent.target?.result || null }
          : current);
      };
      reader.readAsDataURL(file);
    } else {
      setAttachedFile(baseAttachment);
    }
  };

  // 1. CHỨC NĂNG: TẠO CUỘC TRÒ CHUYỆN MỚI
  const handleNewChat = useCallback(() => {
    autoSaveCurrentChat();
    resetActiveChat();
    setIsHistoryOpen(false);
  }, [autoSaveCurrentChat, resetActiveChat]);

  // 2. CHỨC NĂNG: CHỌN MỘT CUỘC TRÒ CHUYỆN TỪ LỊCH SỬ ĐỂ XEM LẠI HOẶC HỎI TIẾP
  const handleSelectChat = useCallback(
    (selectedChat) => {
      if (!selectedChat) return;

      if (String(currentChatId) === String(selectedChat.id)) {
        setIsHistoryOpen(false);
        return;
      }
      autoSaveCurrentChat();
      invalidateRequest();
      setIsThinking(false);
      setIsAnalyzingAttachment(false);
      setAttachedFile(null);
      setInputVal('');
      setIsAttachMenuOpen(false);
      setMessages(selectedChat.messages);
      setCurrentChatId(selectedChat.id);
      setActiveFileContext(attachmentContextForHistory(selectedChat.attachmentContext));
      setError('');
      setIsHistoryOpen(false);
    },
    [currentChatId, autoSaveCurrentChat, invalidateRequest]
  );

  // 3. CHỨC NĂNG: XÓA 1 CUỘC TRÒ CHUYỆN
  const handleDeleteChat = useCallback(
    (chatIdToDelete, event) => {
      event?.stopPropagation();
      const nextHistory = chatHistoryRef.current.filter((c) => String(c.id) !== String(chatIdToDelete));
      saveChatHistory(nextHistory);

      if (String(currentChatId) === String(chatIdToDelete)) {
        resetActiveChat();
      }
    },
    [currentChatId, saveChatHistory, resetActiveChat]
  );

  // 4. CHỨC NĂNG: XÓA TOÀN BỘ LỊCH SỬ
  const handleClearAllHistory = useCallback(() => {
    saveChatHistory([]);
    resetActiveChat();
    setIsHistoryOpen(false);
  }, [saveChatHistory, resetActiveChat]);

  const handleSend = async (textToSend) => {
    const rawQuery = typeof textToSend === 'string' ? textToSend.trim() : inputVal.trim();
    const pendingAttachment = typeof textToSend === 'string' ? null : attachedFile;
    if ((!rawQuery && !pendingAttachment) || pendingRequest.current) return;
    pendingRequest.current = true;
    const epoch = requestEpoch.current;
    const isCurrent = () => epoch === requestEpoch.current && copilotHistoryKey(sessionStorage) === historyKey;
    setError('');

    const displayQuery =
      rawQuery ||
      (pendingAttachment?.type === 'image'
        ? `Phân tích ảnh "${pendingAttachment.name}" và tìm tài liệu liên quan trong Kho tài liệu`
        : `Phân tích tệp "${pendingAttachment.name}" và tìm tài liệu liên quan trong Kho tài liệu`);

    const userMessage = {
      id: `usr_${crypto.randomUUID()}`,
      sender: 'user',
      text: displayQuery,
      attachment: pendingAttachment
        ? {
            name: pendingAttachment.name,
            sizeLabel: pendingAttachment.sizeLabel,
            type: pendingAttachment.type,
            format: pendingAttachment.format,
            previewUrl: pendingAttachment.previewUrl
          }
        : null,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const newMessagesWithUser = [...messages, userMessage];
    setMessages(newMessagesWithUser);
    if (pendingAttachment) setActiveFileContext(null);
    autoSaveCurrentChat(newMessagesWithUser, pendingAttachment ? null : activeFileContext);

    if (typeof textToSend !== 'string') {
      setInputVal('');
      setAttachedFile(null);
    }
    setIsThinking(true);
    setIsAnalyzingAttachment(Boolean(pendingAttachment));

    const recentHistory = copilotRecentHistory(messages, initialCopilotMessage.id);

    try {
      let data;
      if (pendingAttachment) {
        const formData = new FormData();
        formData.append('file', pendingAttachment.file);
        if (rawQuery) formData.append('message', rawQuery);
        if (recentHistory.length > 0) formData.append('history', JSON.stringify(recentHistory));
        data = await aiMultipartRequest('/api/ai/chat-with-attachment', formData);
      } else {
        data = await aiRequest('/api/ai/chat', {
          message: rawQuery,
          history: recentHistory,
          ...(activeFileContext?.text ? { attachmentContext: activeFileContext.text } : {})
        });
      }

      if (!isCurrent()) return;
      if (!data?.aiGenerated || !data.reply) throw new Error('AI không trả lời hợp lệ.');
      const nextContext = pendingAttachment
        ? attachmentContextForHistory({ fileName: pendingAttachment.name, text: data.attachmentContext })
        : chatHistoryRef.current.find((chat) => chat.id === currentChatId)?.attachmentContext ?? null;
      if (pendingAttachment) setActiveFileContext(nextContext);
      const aiReplyMessage = {
        id: `ai_${crypto.randomUUID()}`,
        sender: 'copilot',
        text: data.reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: [],
        resources: Array.isArray(data.resources) ? data.resources : []
      };
      const updated = [...newMessagesWithUser, aiReplyMessage];
      setMessages(updated);
      autoSaveCurrentChat(updated, nextContext);
    } catch (err) {
      if (!isCurrent()) return;
      const notice = {
        id: `ai_${crypto.randomUUID()}`,
        sender: 'copilot',
        isNotice: true,
        text: err?.message || 'Mình chưa thể trả lời lúc này. Bạn thử lại sau nhé.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      const updated = [...newMessagesWithUser, notice];
      setMessages(updated);
      autoSaveCurrentChat(updated, pendingAttachment ? null : activeFileContext);
    } finally {
      if (isCurrent()) {
        pendingRequest.current = false;
        setIsThinking(false);
        setIsAnalyzingAttachment(false);
      }
    }
  };

  const [rendered, setRendered] = useState(isOpen);
  const [visible, setVisible] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      const raf = requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      const timer = setTimeout(() => {
        setRendered(false);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!rendered) return null;

  return (
    <div
      className={`fixed bottom-6 right-4 sm:right-6 z-50 bg-white rounded-2xl shadow-2xl border border-slate-300/80 overflow-hidden flex flex-col transition-all duration-300 ease-out text-left w-[calc(100vw-2rem)] sm:w-[420px] max-h-[540px] h-[540px] origin-bottom-right ${
        visible
          ? 'opacity-100 scale-100 translate-y-0 shadow-2xl'
          : 'opacity-0 scale-90 translate-y-6 pointer-events-none'
      }`}
    >
      <div className="p-3.5 bg-[#0F2942] text-white flex items-center justify-between border-b border-[#183a5c] shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src="/academic-copilot.svg"
            alt=""
            width="32"
            height="32"
            className="w-8 h-8 rounded-full object-contain shrink-0"
            draggable={false}
          />
          <h3 className="font-bold text-sm text-white">AI Academic</h3>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsHistoryOpen((prev) => !prev)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isHistoryOpen
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Lịch sử trò chuyện"
            aria-label="Lịch sử trò chuyện"
          >
            <History size={16} />
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Làm mới cuộc hội thoại"
            aria-label="Làm mới cuộc hội thoại"
          >
            <RefreshCw size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Đóng trợ lý"
            aria-label="Đóng trợ lý"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="bg-amber-50 border-b border-amber-200/80 px-3 py-1.5 flex items-center gap-2 text-[11px] text-amber-900 font-medium shrink-0">
        <AlertCircle size={14} className="text-amber-600 shrink-0" />
        <span>
          Nội dung được hỗ trợ bởi AI – Luôn kiểm chứng với giảng viên và giáo trình chính thức.
        </span>
      </div>

      <div className="relative flex-1 flex flex-col overflow-hidden min-h-0">
        <CopilotMessageList
          messages={messages}
          isThinking={isThinking}
          isAnalyzingAttachment={isAnalyzingAttachment}
          messagesEndRef={messagesEndRef}
          onResourceError={setError}
        />
        {error && <p role="alert" className="px-3 py-2 text-xs text-red-700 bg-red-50 border-t border-red-200 shrink-0">{error}</p>}
        <CopilotPromptList prompts={copilotQuickPrompts} onSelectPrompt={handleSend} />

        {isHistoryOpen && (
          <div className="absolute inset-0 z-20 bg-slate-50 flex flex-col animate-in fade-in slide-in-from-top-2 duration-200">
            <CopilotHistoryList
              history={chatHistory}
              currentChatId={currentChatId}
              onSelectChat={handleSelectChat}
              onDeleteChat={handleDeleteChat}
              onClearAll={handleClearAllHistory}
              onNewChat={handleNewChat}
              onCloseHistory={() => setIsHistoryOpen(false)}
            />
          </div>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSend();
        }}
        className="p-3 bg-white border-t border-slate-200 shrink-0 space-y-2"
      >
        <input
          ref={imageInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(event) => handleSelectAttachment(event, 'image')}
        />
        <input
          ref={docInputRef}
          type="file"
          accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.csv"
          className="hidden"
          onChange={(event) => handleSelectAttachment(event, 'document')}
        />

        {!attachedFile && activeFileContext && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200/90 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <FileText size={12} className="text-blue-600 shrink-0" />
              <span className="truncate">
                Đang hỏi tiếp theo tệp: <strong className="text-slate-800">{activeFileContext.fileName}</strong>
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveFileContext(null);
                autoSaveCurrentChat(messages, null);
              }}
              className="p-0.5 text-slate-400 hover:text-red-500 rounded cursor-pointer shrink-0"
              title="Dừng bám theo tệp này"
              aria-label="Dừng bám theo tệp này"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {attachedFile && (
          <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-blue-50/70 border border-blue-200/80">
            <div className="flex items-center gap-2 min-w-0">
              {attachedFile.type === 'image' && attachedFile.previewUrl ? (
                <img
                  src={attachedFile.previewUrl}
                  alt={attachedFile.name}
                  className="w-9 h-9 rounded-lg object-cover border border-blue-200 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-blue-600/10 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                  {attachedFile.format}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{attachedFile.name}</p>
                <p className="text-[10.5px] text-slate-500 truncate">
                  {attachedFile.sizeLabel} · AI sẽ đọc &amp; tìm trong Kho tài liệu
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedFile(null)}
              className="p-1 text-slate-400 hover:text-red-500 hover:bg-white rounded-lg transition-colors cursor-pointer shrink-0"
              title="Bỏ tệp đính kèm"
              aria-label="Bỏ tệp đính kèm"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="relative shrink-0" ref={attachMenuRef}>
            <button
              type="button"
              onClick={() => setIsAttachMenuOpen((prev) => !prev)}
              aria-expanded={isAttachMenuOpen}
              aria-haspopup="menu"
              className={`p-2.5 rounded-xl transition-all cursor-pointer border shrink-0 shadow-2xs ${
                isAttachMenuOpen || attachedFile
                  ? 'bg-blue-50 text-blue-600 border-blue-300'
                  : 'bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border-slate-200 hover:border-blue-200'
              }`}
              title="Đính kèm ảnh hoặc tệp để AI tìm trong Kho tài liệu"
              aria-label="Đính kèm ảnh hoặc tệp"
            >
              <Plus size={16} />
            </button>

            {isAttachMenuOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-2 w-56 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 z-30 animate-in fade-in slide-in-from-bottom-2 duration-150"
              >
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Đính kèm để tra cứu Kho tài liệu
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <ImageIcon size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block leading-tight">Tải ảnh lên</span>
                    <span className="block text-[10px] font-normal text-slate-400">PNG, JPG, WEBP (tối đa 8MB)</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => docInputRef.current?.click()}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <FileText size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block leading-tight">Tải tệp tài liệu</span>
                    <span className="block text-[10px] font-normal text-slate-400">PDF, DOCX, PPTX, XLSX, TXT</span>
                  </span>
                </button>
              </div>
            )}
          </div>
          <input
            type="text"
            placeholder={
              attachedFile
                ? 'Nhập câu hỏi thêm (hoặc nhấn Gửi để AI tìm tài liệu)...'
                : 'Hỏi AI Academic hoặc đính kèm tệp/ảnh để tìm tài liệu...'
            }
            value={inputVal}
            onChange={(event) => setInputVal(event.target.value)}
            className="flex-1 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={(!inputVal.trim() && !attachedFile) || isThinking}
            className="p-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl transition-all cursor-pointer shadow-sm shrink-0"
            title="Gửi câu hỏi"
            aria-label="Gửi câu hỏi"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}