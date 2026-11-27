import React from 'react';
import {
  X,
  Download,
  FileText,
  ArrowLeft
} from 'lucide-react';

export default function PdfPreviewModal({
  isOpen,
  onClose,
  documentData,
  onOpenSummaryModal,
  onShowToast,
  onRequireLogin
}) {

  if (!isOpen || !documentData) return null;
  const fileUrl = documentData.fileUrl || documentData.url;

  const isPdf =
    documentData.format === 'PDF' ||
    documentData.fileName?.toLowerCase().endsWith('.pdf') ||
    fileUrl?.toLowerCase().endsWith('.pdf');

  const hasFileUrl = Boolean(fileUrl);

  const handleDownload = () => {
    if (!onRequireLogin?.()) return;

    if (!fileUrl) {
      onShowToast?.('Tài liệu chưa có tệp để tải.', 'error');
      return;
    }
    {
      const a = window.document.createElement('a');
      a.href = fileUrl;
      a.download = documentData.fileName || `${documentData.title}.pdf`;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
    }

    if (onShowToast) {
      onShowToast(
        `Đã tải xuống: ${documentData.title}`,
        'success'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-5xl h-[92vh] flex flex-col text-left overflow-hidden">

        {/* PDF Top Toolbar */}
        <div className="p-3 bg-[#0F2942] text-white flex items-center justify-between border-b border-slate-800 flex-wrap gap-2">
          {/* Doc Title & Info */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition-all cursor-pointer mr-1 shrink-0 active:scale-95 border border-white/10"
              title="Quay lại"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Quay lại</span>
            </button>
            <div
              className={`w-7 h-7 rounded-lg text-white flex items-center justify-center text-xs font-bold shrink-0 ${isPdf ? 'bg-[#C8102E]' : 'bg-blue-600'
                }`}
            >
              {documentData.format || 'DOC'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-xs sm:text-sm text-white truncate max-w-md" title={documentData.title}>
                  {documentData.title}
                </h3>
                {documentData.subjectCode && (
                  <span className="text-[10px] bg-blue-600/80 text-white font-bold px-1.5 py-0.5 rounded shrink-0">
                    #{documentData.subjectCode}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-300">
                {documentData.author ? `Đăng bởi: ${documentData.author} • ` : ''}
                {documentData.size || ''} • Cổng học thuật số ĐH Duy Tân
              </p>
            </div>
          </div>

          {hasFileUrl && isPdf && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-800/80 rounded-lg text-xs text-slate-300">Chế độ đọc tệp gốc PDF</div>
          )}

          {/* Action Buttons: AI Summary & Download & Close */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenSummaryModal) onOpenSummaryModal(documentData);
              }}
              className="px-2.5 py-1.5 bg-gradient-to-r from-sky-50 to-blue-50 hover:from-sky-100 hover:to-blue-100 text-blue-900 border border-blue-200 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs hover:shadow-xs"
              title="Xem tóm tắt tài liệu bằng AI Academic"
            >
              <img
                src="/academic-copilot.svg"
                alt=""
                width="14"
                height="14"
                className="w-3.5 h-3.5 object-contain shrink-0"
                draggable={false}
              />
              <span className="hidden sm:inline">Tóm tắt AI</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-1 transition-colors cursor-pointer shadow-sm"
              title="Tải tệp tin về máy tính"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Tải về</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              title="Đóng xem trước"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Document Content View Area */}
        <div className="flex-1 bg-slate-950 overflow-hidden flex justify-center items-stretch">
          {hasFileUrl && isPdf ? (
            /* TRƯỜNG HỢP 1: Tài liệu PDF thật được upload -> Hiển thị trực tiếp nội dung PDF gốc */
            <div className="w-full h-full p-2 sm:p-3 flex flex-col">
              <iframe
                src={`${fileUrl}#toolbar=1&navpanes=1`}
                title={documentData.title}
                className="w-full h-full flex-1 rounded-xl border border-slate-700 bg-white"
              />
            </div>
          ) : hasFileUrl && !isPdf ? (
            /* TRƯỜNG HỢP 2: Tệp tin Word/PowerPoint (.docx, .pptx) không thể render iframe native */
            <div className="w-full h-full p-4 sm:p-8 overflow-auto flex items-center justify-center">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-10 max-w-lg w-full text-center space-y-4 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center mx-auto">
                  <FileText size={32} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-900/60 text-blue-300 border border-blue-700/60">
                    Định dạng {documentData.format}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white mt-2">
                    {documentData.fileName || documentData.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Dung lượng: {documentData.size} • Mã môn: #{documentData.subjectCode}
                  </p>
                </div>
                <p className="text-xs text-slate-400 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/60 leading-relaxed text-left">
                  Trình duyệt web hỗ trợ đọc trực tiếp tệp tin PDF. Đối với tệp {documentData.format}, bạn có thể tải bản gốc về máy để mở bằng Microsoft Office, hoặc sử dụng tính năng Tóm tắt AI để nắm nhanh nội dung kiến thức.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Download size={15} />
                    <span>Tải tệp về máy tính</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOpenSummaryModal) onOpenSummaryModal(documentData);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-sky-50 to-blue-50 hover:from-sky-100 hover:to-blue-100 text-blue-900 border border-blue-200 text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-2xs hover:shadow-xs transition-all"
                  >
                    <img
                      src="/academic-copilot.svg"
                      alt=""
                      width="16"
                      height="16"
                      className="w-4 h-4 object-contain shrink-0"
                      draggable={false}
                    />
                    <span>Xem tóm tắt AI</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="p-6 text-sm text-slate-300">Tài liệu chưa có tệp để xem trước.</p>
          )}
        </div>

      </div>
    </div>
  );
}
