import React from 'react';
import { ArrowLeft, Clock, MessageSquare, Plus, Trash2 } from 'lucide-react';

export default function CopilotHistoryList({
  history = [],
  currentChatId,
  onSelectChat,
  onDeleteChat,
  onClearAll,
  onNewChat,
  onCloseHistory
}) {
  return (
    <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden text-left animate-in fade-in duration-150">
      {/* Header của danh sách lịch sử */}
      <div className="p-3 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCloseHistory}
            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Quay lại khung chat"
            aria-label="Quay lại khung chat"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-xs sm:text-sm text-[#0F2942]">Lịch sử trò chuyện</span>
            <span className="text-[11px] bg-blue-100 text-blue-700 font-semibold px-1.5 py-0.2 rounded-full">
              {history.length}
            </span>
          </div>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] text-slate-400 hover:text-red-500 hover:bg-red-50 px-2 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-medium"
              title="Xóa toàn bộ lịch sử"
              aria-label="Xóa toàn bộ lịch sử"
            >
              <Trash2 size={12} />
              <span>Xóa tất cả</span>
            </button>
          </div>
        )}
      </div>

      {/* Nút tạo cuộc trò chuyện mới nhanh */}
      <div className="p-2.5 bg-white/80 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer active:scale-98"
        >
          <Plus size={14} />
          <span>Bắt đầu cuộc trò chuyện mới</span>
        </button>
      </div>

      {/* Danh sách các cuộc trò chuyện cũ */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {history.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3 text-slate-300">
              <Clock size={24} />
            </div>
            <p className="text-xs font-semibold text-slate-600 mb-1">Chưa có lịch sử cuộc trò chuyện</p>
            <p className="text-[11px] text-slate-400 leading-relaxed max-w-[240px]">
              Các cuộc hội thoại sẽ tự động được lưu lại khi bạn bắt đầu một chủ đề mới.
            </p>
          </div>
        ) : (
          history.map((chat) => {
            const isActive = String(chat.id) === String(currentChatId);
            const userMsgCount = Array.isArray(chat.messages)
              ? chat.messages.filter((m) => m.sender === 'user').length
              : 0;

            return (
              <div
                key={chat.id}
                onClick={() => onSelectChat(chat)}
                className={`group relative p-3 rounded-xl border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-50/80 border-blue-400 shadow-sm ring-1 ring-blue-300/60'
                    : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/90 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-500 group-hover:bg-blue-100 group-hover:text-blue-600'
                      }`}
                    >
                      <MessageSquare size={14} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4
                        className={`text-xs font-bold leading-snug line-clamp-2 ${
                          isActive ? 'text-blue-900' : 'text-slate-800 group-hover:text-blue-800'
                        }`}
                      >
                        {chat.title || 'Cuộc trò chuyện'}
                      </h4>

                      <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock size={10} />
                          <span>{chat.timeDisplay || 'Vừa xong'}</span>
                        </span>
                        <span>•</span>
                        <span>{userMsgCount} câu hỏi</span>
                        {isActive && (
                          <>
                            <span>•</span>
                            <span className="text-blue-600 font-bold">Đang mở</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(event) => onDeleteChat(chat.id, event)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all shrink-0 cursor-pointer"
                    title="Xóa cuộc trò chuyện này"
                    aria-label={`Xóa cuộc trò chuyện ${chat.title}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
