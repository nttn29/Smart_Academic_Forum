import React from 'react';
import { Sparkles } from 'lucide-react';

export default function OcrTextEditor({ extractedText, onExtractedTextChange }) {
  return (
    <div className="border border-slate-200 rounded-[12px] p-3 bg-white flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Sparkles size={14} className="text-amber-500" />
            <span>Văn bản OCR trích xuất (Có thể chỉnh sửa):</span>
          </span>
        </div>
        <textarea
          rows={7}
          value={extractedText}
          onChange={(event) => onExtractedTextChange(event.target.value)}
          placeholder="Nội dung văn bản nhận diện từ ảnh sẽ hiển thị tại đây. Bạn cũng có thể nhập hoặc dán trực tiếp đề bài để tìm kiếm..."
          className="w-full p-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-[8px] focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 font-sans leading-relaxed resize-none transition-all"
        />
      </div>

      <div className="mt-2 text-[11px] text-slate-500">
        Mẹo: Bạn có thể chỉnh lại lỗi chính tả, công thức hoặc mã môn rồi bấm tìm kiếm lại để đạt độ chính xác cao nhất.
      </div>
    </div>
  );
}
