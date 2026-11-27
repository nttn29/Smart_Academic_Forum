import { apiFetch } from '../../../services/apiFetch';
import React, { useState } from 'react';
import {
  X,
  ShieldAlert,
  Send
} from 'lucide-react';


export default function ReportModal({ isOpen, onClose, targetItem, onShowToast }) {
  const [selectedReason, setSelectedReason] = useState('plagiarism');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !targetItem) return null;

  const reasons = [
    { id: 'plagiarism', label: 'Đạo văn / Vi phạm liêm chính học thuật / Sao chép đồ án' },
    { id: 'misleading', label: 'Sai lệch kiến thức học thuật nghiêm trọng / Giải sai' },
    { id: 'inappropriate', label: 'Ngôn từ không phù hợp với chuẩn mực môi trường đại học' },
    { id: 'spam', label: 'Spam / Rao vặt / Quảng cáo dịch vụ làm thuê đồ án' }
  ];

  const handleSubmit = async (event) => {
    event.preventDefault(); setIsSubmitting(true);
    try {
      const response = await apiFetch('/api/posts/' + targetItem.id + '/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: selectedReason + ' ' + details }) });
      if (!response.ok) throw new Error('Không thể gửi báo cáo.');
      onShowToast?.('Đã lưu báo cáo để quản trị viên xử lý.', 'success'); onClose();
    } catch (error) { onShowToast?.(error.message, 'error'); }
    finally { setIsSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col text-left">
        
        {/* Header */}
        <div className="p-4 bg-[#C8102E] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert size={20} />
            <h3 className="font-bold text-sm sm:text-base">Báo Cáo Vi Phạm Học Thuật</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-white/80 hover:text-white rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700">
            <span className="font-bold text-slate-900">Bài đăng bị báo cáo:</span> "{targetItem.title}"
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Lý do báo cáo vi phạm:
            </label>
            <div className="space-y-2">
              {reasons.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    selectedReason === r.id
                      ? 'border-red-500 bg-red-50/50 font-bold text-red-950'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={r.id}
                    checked={selectedReason === r.id}
                    onChange={() => setSelectedReason(r.id)}
                    className="mt-0.5"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Mô tả chi tiết / Bằng chứng vi phạm (nếu có):
            </label>
            <textarea
              rows={3}
              placeholder="Cung cấp thêm ngữ cảnh hoặc liên kết nguồn tài liệu bị sao chép..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#C8102E] hover:bg-[#a50d26] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
            >
              <Send size={13} />
              <span>{isSubmitting ? 'Đang gửi...' : 'Gửi báo cáo'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
