import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Send,
  Loader2,
  RefreshCw,
  Copy,
  Sparkles,
  HelpCircle,
  ArrowLeft
} from 'lucide-react';
import { aiRequest } from '../../../services/apiFetch';
import { requestDocumentSummary } from '../../../services/aiSummaryRequests';
import { FormattedMessageText } from './CopilotMessageList';

const SUGGESTED_QUESTIONS = [
  'Giải thích chi tiết hơn về các khái niệm cốt lõi',
  'Môn này khi thi hay hỏi vào phần nào của tài liệu?',
  'Hướng dẫn áp dụng nội dung này vào bài tập lớn hoặc đồ án Capstone'
];

export default function AiSummaryModal({
  isOpen,
  onClose,
  documentData,
  onShowToast,
  onBack
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);

  const messagesEndRef = useRef(null);
  const summaryRequest = useRef(0);
  const answerPending = useRef(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const documentId = documentData?.id;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isAnswering]);

  const fetchSummary = async (doc) => {
    if (!doc) return;
    const requestId = ++summaryRequest.current;
    setLoading(true);
    setError(null);
    setMessages([]);

    try {
      if (!doc.id) throw new Error('Tài liệu chưa có ID để AI đọc nội dung.');
      const data = await requestDocumentSummary(doc.id);
      if (requestId !== summaryRequest.current) return;
      if (!data.aiGenerated || !data.summary) throw new Error('AI không trả bản tóm tắt hợp lệ.');
      setBlockedUntil(0);

      const overviewText = data.summary;
      const keyPointsList = Array.isArray(data.keyPoints) && data.keyPoints.length > 0
        ? data.keyPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
        : '';
      
      const keywordsList = Array.isArray(data.keywords) && data.keywords.length > 0
        ? data.keywords.map((k) => `\`${k}\``).join('  ')
        : '';

      const examNotesText = data.examNotes || '';

      const formattedSummary = [
        `Xin chào! Mình là **AI Academic**. Dưới đây là bản tóm tắt học thuật chuyên sâu cho tài liệu **${doc.title}** (${doc.subjectCode || 'Tài liệu môn học'}):`,
        `---`,
        `### 📌 1. Tổng quan học thuật`,
        overviewText,
        `### 📋 2. Các luận điểm & nguyên lý cốt lõi`,
        keyPointsList,
        `### 🔑 3. Từ khóa & Thuật ngữ chuyên môn chính`,
        keywordsList,
        `### 💡 4. Ghi chú ôn thi & Ứng dụng đồ án Capstone`,
        examNotesText,
        `---`,
        `*Bạn có thể bấm các gợi ý bên dưới hoặc nhập câu hỏi vào ô chat để trao đổi sâu hơn về tài liệu này với mình nhé!*`
      ].join('\n\n');

      setMessages([
        {
          id: 'summary-init',
          sender: 'ai',
          text: formattedSummary,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (requestError) {
      if (requestId !== summaryRequest.current) return;
      setError(requestError.message);
      setBlockedUntil(requestError.retryAt ? Date.parse(requestError.retryAt) : 0);
    } finally {
      if (requestId === summaryRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && documentData) {
      fetchSummary(documentData);
      setInputQuestion('');
      setIsAnswering(false);
    } else {
      setMessages([]);
      setError(null);
      setLoading(false);
    }
    return () => {
      summaryRequest.current += 1;
      answerPending.current = false;
    };
    // Only the selected ID or modal visibility starts a summary request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, documentId]);

  useEffect(() => {
    if (!blockedUntil) return;
    const timer = setTimeout(() => setBlockedUntil(0), Math.max(0, blockedUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [blockedUntil]);

  const handleSendMessage = async (textToSend) => {
    const q = (textToSend || inputQuestion).trim();
    if (!q || answerPending.current || !documentData) return;
    const requestId = summaryRequest.current;
    answerPending.current = true;

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setError(null);
    setInputQuestion('');
    setIsAnswering(true);

    try {
      const data = await aiRequest('/api/ai/chat', {
        message: q, documentId: Number(documentData.id),
        history: messages.slice(-8).map(m => `${m.sender === 'user' ? 'Người dùng' : 'AI'}: ${m.text.slice(0, 1000)}`)
      });
      if (requestId !== summaryRequest.current) return;
      if (!data?.aiGenerated || !data.reply) throw new Error('AI không trả lời hợp lệ.');
      const replyText = data.reply;

      const aiMsg = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (requestError) {
      if (requestId === summaryRequest.current) setError(requestError.message);
    } finally {
      if (requestId === summaryRequest.current) {
        answerPending.current = false;
        setIsAnswering(false);
      }
    }
  };

  if (!isOpen || !documentData) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">

        {/* Modal Header */}
        <div className="p-3.5 sm:p-4 bg-gradient-to-r from-blue-900 via-indigo-900 to-[#0F2942] text-white flex items-center justify-between border-b border-indigo-950 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer mr-1 shrink-0 active:scale-95 border border-white/10"
                title="Quay lại tài liệu"
              >
                <ArrowLeft size={15} />
                <span className="hidden sm:inline">Quay lại</span>
              </button>
            )}

            <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-xs border border-white/20 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/academic-copilot.svg"
                alt="AI Copilot"
                width="22"
                height="22"
                className="w-5.5 h-5.5 object-contain"
                draggable={false}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-200 border border-blue-400/30">
                  {documentData.subjectCode || 'TÀI LIỆU'}
                </span>
                <span className="text-xs font-medium text-slate-300 hidden sm:inline">
                  AI Academic
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base text-white truncate max-w-[280px] sm:max-w-md">
                Tóm tắt: {documentData.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading || messages.length === 0}
              onClick={() => {
                const textToCopy = messages.map(m => `[${m.sender.toUpperCase()}]:\n${m.text}`).join('\n\n');
                navigator.clipboard?.writeText(textToCopy);
                if (onShowToast) onShowToast('Đã sao chép nội dung tóm tắt vào bộ nhớ tạm!', 'success');
              }}
              className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Sao chép nội dung"
            >
              <Copy size={16} />
            </button>

            <button
              type="button"
              disabled={loading || blockedUntil > 0}
              onClick={() => fetchSummary(documentData)}
              className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Tạo lại bản tóm tắt"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Đóng"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/60 min-h-[300px]">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
              <div className="relative">
                <Loader2 size={36} className="animate-spin text-blue-600" />
                <Sparkles size={16} className="absolute -top-1 -right-1 text-amber-500 animate-pulse" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  AI Academic đang phân tích và đúc kết tài liệu...
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Đang bóc tách các khái niệm trọng tâm, ghi chú ôn thi và ứng dụng thực tiễn cho đồ án.
                </p>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <span>Không thể tải bản tóm tắt tự động từ máy chủ AI.</span>
              </div>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => fetchSummary(documentData)}
                disabled={blockedUntil > 0}
                className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-medium hover:bg-rose-700 transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw size={13} /> Thử lại
              </button>
            </div>
          )}

          {!loading && messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.sender === 'user' ? (
                null
              ) : (
                <div className="w-8 h-8 rounded-full bg-white border border-slate-200 p-1 shrink-0 shadow-xs mt-1">
                  <img
                    src="/academic-copilot.svg"
                    alt="AI Copilot"
                    width="24"
                    height="24"
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                </div>
              )}

              <div
                className={`max-w-[88%] sm:max-w-[82%] rounded-2xl p-4 text-xs sm:text-sm shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-blue-600 text-white font-medium rounded-tr-none'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none space-y-2'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-line leading-relaxed">{msg.text}</p>
                ) : (
                  <FormattedMessageText text={msg.text} />
                )}

                <div
                  className={`text-[10px] mt-1.5 pt-1 text-right border-t ${
                    msg.sender === 'user'
                      ? 'text-blue-200 border-blue-500/40'
                      : 'text-slate-400 border-slate-100'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            </div>
          ))}

          {isAnswering && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-white border border-slate-200 p-1 shrink-0 shadow-xs mt-1">
                <img
                  src="/academic-copilot.svg"
                  alt="AI Copilot"
                  width="24"
                  height="24"
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none p-3.5 shadow-xs flex items-center gap-2 text-xs text-slate-600">
                <Loader2 size={16} className="animate-spin text-blue-600" />
                <span className="font-medium">AI Academic đang tra cứu và giải đáp chi tiết...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompt Chips */}
        {!loading && !error && messages.length > 0 && (
          <div className="px-4 py-2 bg-slate-100/90 border-t border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0 scrollbar-none">
            <span className="text-[11px] font-semibold text-slate-500 shrink-0 flex items-center gap-1">
              <HelpCircle size={13} className="text-blue-600" /> Gợi ý hỏi sâu:
            </span>
            {SUGGESTED_QUESTIONS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isAnswering}
                onClick={() => handleSendMessage(chip)}
                className="text-[11px] bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 text-slate-700 px-2.5 py-1 rounded-full border border-slate-200 shrink-0 transition-colors cursor-pointer shadow-2xs font-medium"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* Chat Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            disabled={loading || isAnswering}
            placeholder={`Hỏi sâu hơn về tài liệu "${documentData.title}" (công thức, giải thích, bài tập thi)...`}
            className="flex-1 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100/60 focus:bg-white text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800"
          />
          <button
            type="submit"
            disabled={!inputQuestion.trim() || loading || isAnswering}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0"
          >
            {isAnswering ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            <span className="hidden sm:inline">Hỏi AI</span>
          </button>
        </form>

      </div>
    </div>
  );
}
