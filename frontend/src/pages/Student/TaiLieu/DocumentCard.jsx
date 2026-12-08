import { resourceFile } from '../../../services/apiFetch';
import React, { useState } from 'react';
import { CheckCircle, Download, Eye, FileText } from 'lucide-react';

export default function DocumentCard({
  document,
  onUpdate,
  onDelete,
  onReport,
  onOpenPdfModal,
  onOpenSummaryModal,
  onShowToast,
  onRequireLogin
}) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(document.title);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const save = async event => {
    event.preventDefault(); setSaving(true);
    try { await onUpdate(document, title); setEditing(false); }
    catch (error) { onShowToast?.(error.message, 'error'); }
    finally { setSaving(false); }
  };
  const deleteDocument = async () => {
    if (deleting || !window.confirm('Xóa vĩnh viễn tài liệu này khỏi kho?')) return;
    setDeleting(true);
    try {
      await onDelete(document);
      onShowToast?.('Đã xóa tài liệu.', 'success');
    } catch (error) {
      onShowToast?.(error.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="document-resource-card bg-white rounded-xl p-5 sm:p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-all">
      <button className="document-resource-report mb-2 text-xs text-slate-500" onClick={() => setReporting(value => !value)}>Báo cáo tài liệu</button>
      {reporting && <form className="mb-3 flex gap-2" onSubmit={async event => { event.preventDefault(); try { await onReport(document, reason); setReporting(false); setReason(''); onShowToast?.('Đã lưu báo cáo tài liệu.', 'success'); } catch (error) { onShowToast?.(error.message, 'error'); } }}><input aria-label="Lý do báo cáo tài liệu" required maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} className="border rounded p-2 flex-1 min-w-0" /><button>Gửi báo cáo</button></form>}
      {document.canManage && (
        <div className="mb-3 flex gap-3 text-xs text-blue-700">
          <button type="button" disabled={deleting} onClick={() => setEditing(value => !value)}>Chỉnh sửa</button>
          <button type="button" className="text-red-700" disabled={deleting || saving} onClick={deleteDocument}>
            {deleting ? 'Đang xóa…' : 'Xóa tài liệu'}
          </button>
        </div>
      )}
      {editing && <form onSubmit={save} className="mb-3 flex gap-2"><input aria-label="Tên tài liệu mới" required maxLength={300} value={title} onChange={event => setTitle(event.target.value)} className="border rounded p-2 flex-1 min-w-0" /><button disabled={saving}>Lưu</button></form>}
      <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div
            className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center font-black text-xs shrink-0 shadow-sm ${
              document.format === 'PDF'
                ? 'bg-red-100 text-[#C8102E] border border-red-200'
                : 'bg-amber-100 text-amber-700 border border-amber-200'
            }`}
          >
            <FileText size={18} />
            <span className="text-[10px] mt-0.5">{document.format}</span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded">
                {document.category}
              </span>
              <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded">
                #{document.subjectCode}
              </span>
              {document.isLecturer && (
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded flex items-center gap-1">
                  <CheckCircle size={10} />
                  <span>Giáo trình Giảng viên</span>
                </span>
              )}
              {document.tags?.map((tag) => (
                <span key={tag} className="text-[10px] bg-slate-100 text-slate-600 font-medium px-1.5 py-0.5 rounded">
                  {tag}
                </span>
              ))}
            </div>

            <h3 className="font-extrabold text-sm sm:text-base text-[#0F2942] hover:text-blue-600 transition-colors leading-snug">
              {document.title}
            </h3>
            <p className="text-xs text-slate-500 mt-1 line-clamp-2">{document.description}</p>
            {!document.available && <p className="mt-1 text-xs text-amber-700">Tệp gốc chưa được liên kết.</p>}

            <div className="flex items-center gap-4 text-[11px] text-slate-400 mt-2.5 flex-wrap">
              <span className="font-medium text-slate-600">Đăng bởi: {document.author}</span>
              <span>•</span>
              <span>Dung lượng: {document.size}</span>
              <span>•</span>
              <span>{document.downloads.toLocaleString()} lượt tải</span>
            </div>
          </div>
        </div>

        <div className="document-resource-actions flex sm:flex-col items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
          <button
            type="button"
            onClick={() => onOpenPdfModal(document)}
            disabled={!document.available}
            className="document-action-preview flex-1 sm:flex-initial w-full px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            title="Xem trước tài liệu"
          >
            <Eye size={14} />
            <span>Xem trước</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSummaryModal(document)}
            className="document-action-summary flex-1 sm:flex-initial w-full px-3 py-1.5 bg-gradient-to-r from-sky-50 to-blue-50 hover:from-sky-100 hover:to-blue-100 text-blue-900 border border-blue-200 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs"
            title="Tóm tắt học thuật thông minh với AI Academic"
          >
            <img
              src="/academic-copilot.svg"
              alt=""
              width="16"
              height="16"
              className="w-4 h-4 object-contain shrink-0"
              draggable={false}
            />
            <span>Tóm tắt AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!onRequireLogin()) return;
              resourceFile(document, true).catch(error => onShowToast?.(error.message, 'error'));
            }}
            disabled={!document.available}
            className="document-action-download flex-1 sm:flex-initial w-full px-3 py-1.5 bg-blue-700 hover:bg-blue-800 active:bg-blue-900 !text-white border border-blue-800 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 disabled:bg-blue-200 disabled:!text-slate-800"
          >
            <Download size={14} />
            <span>Tải xuống</span>
          </button>
        </div>
      </div>
    </div>
  );
}
