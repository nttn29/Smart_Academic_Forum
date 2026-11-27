import { apiFetch, apiError, resourceFile, resourceDocument } from '../../../services/apiFetch';
import React, { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';

import { documentCategories } from '../Data/documentOptions';
import DocumentCard from './DocumentCard';
import DocumentFilterBar from './DocumentFilterBar';
import CustomSelect from '../../../components/common/CustomSelect';

export default function DocumentsView({
  documents,
  setDocuments,
  onShowToast,
  onRequireLogin,
  onOpenPdfModal,
  onOpenSummaryModal,
  lecturerOnly = false,
  canUpload = false,
  searchQuery: externalSearchQuery
}) {
  const [loadError, setLoadError] = useState('');
  const [preview, setPreview] = useState(null);
  const previewUrl = useRef(null);
  const previewRequest = useRef(0);
  const closePreview = () => {
    previewRequest.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview(null);
  };
  useEffect(() => () => {
    previewRequest.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);
  const openPreview = async document => {
    if (!onRequireLogin()) return;
    closePreview();
    const request = previewRequest.current;
    setPreview({ document, loading: true });
    try {
      const file = await resourceFile(document, false, true);
      if (request !== previewRequest.current) { URL.revokeObjectURL(file.url); return; }
      previewUrl.current = file.url;
      setPreview({ document, ...file });
    } catch (error) {
      if (request === previewRequest.current) setPreview({ document, error: error.message });
    }
  };
  const [subjects, setSubjects] = useState([]);
  useEffect(() => {
    apiFetch('/api/subjects')
      .then(response => {
        if (!response.ok) throw new Error('Không tải được danh sách môn học.');
        return response.json();
      })
      .then(setSubjects)
      .catch(error => setLoadError(error.message));
  }, []);
  const [page, setPage] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [searchQuery, setSearchQuery] = useState(externalSearchQuery || '');
  const [prevExternalQuery, setPrevExternalQuery] = useState(externalSearchQuery);
  if (externalSearchQuery !== prevExternalQuery) {
    setPrevExternalQuery(externalSearchQuery);
    setSearchQuery(externalSearchQuery || '');
    setPage(0);
  }
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');

  const openPreviewRef = useRef(openPreview);
  openPreviewRef.current = openPreview;

  useEffect(() => {
    const handleFilterSubject = (e) => {
      if (e.detail) {
        setSelectedSubject(e.detail);
        setPage(0);
      }
    };
    const handleSelectDoc = (e) => {
      if (e.detail) {
        openPreviewRef.current?.(e.detail);
      }
    };
    window.addEventListener('saf-filter-subject', handleFilterSubject);
    window.addEventListener('saf-select-document', handleSelectDoc);
    return () => {
      window.removeEventListener('saf-filter-subject', handleFilterSubject);
      window.removeEventListener('saf-select-document', handleSelectDoc);
    };
  }, []);
  useEffect(() => {
    let active = true;
    const timeout = setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      const query = new URLSearchParams({
        page: String(page), size: '30', keyword: searchQuery.trim(),
        category: selectedCategory, subjectCode: selectedSubject,
        lecturerOnly: String(lecturerOnly)
      });
      try {
        const response = await apiFetch(`/api/v1/resources?${query}`);
        if (!response.ok) throw new Error('Không tải được tài liệu.');
        const items = await response.json();
        if (active) setDocuments(items.map(resourceDocument));
      } catch (error) {
        if (active) setLoadError(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(timeout); };
  }, [setDocuments, page, searchQuery, selectedCategory, selectedSubject, lecturerOnly, reload]);
  const [isContributionOpen, setIsContributionOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [category, setCategory] = useState('Giáo trình');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);

  const handleContribute = async (event) => {
    event.preventDefault();
    if (!canUpload) return;
    if (!onRequireLogin()) return;
    if (!file) {
      onShowToast?.('Vui lòng chọn tệp tài liệu cần chia sẻ.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onShowToast?.('Tệp vượt quá 8 MB.', 'error');
      return;
    }

    const body = new FormData(); body.append('title', title.trim()); body.append('subjectCode', subjectCode.trim()); body.append('file', file); body.append('description', description);
    try {
      body.append('category', category);
      for (const tag of tags.split(/[\s,]+/).filter(Boolean)) body.append('tags', tag);
      setUploading(true);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90000);
      let response;
      try { response = await apiFetch('/api/v1/resources/upload', { method: 'POST', body, signal: controller.signal }); }
      finally { clearTimeout(timer); }
      if (!response.ok) throw await apiError(response, 'Không thể lưu tài liệu. Kiểm tra tệp và quyền truy cập.');
      const saved = resourceDocument(await response.json());
      setDocuments(previous => [saved, ...previous]);
    } catch (error) { onShowToast?.(error.message, 'error'); return; }
    finally { setUploading(false); }
    setPage(0);
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedSubject('all');
    setReload(value => value + 1);
    setTitle('');
    setSubjectCode('');
    setCategory('Giáo trình');
    setTags('');
    setDescription('');
    setFile(null);
    setIsContributionOpen(false);
    onShowToast?.('Đã chia sẻ tài liệu thành công vào kho học thuật.', 'success');
  };

  return (
    <div className="space-y-4 text-left">
      <DocumentFilterBar
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        selectedSubject={selectedSubject}
        subjects={subjects}
        onSearchChange={value => { setPage(0); setSearchQuery(value); }}
        onCategoryChange={value => { setPage(0); setSelectedCategory(value); }}
        onSubjectChange={value => { setPage(0); setSelectedSubject(value); }}
        lecturerOnly={lecturerOnly}
        canUpload={canUpload}
        onContribute={() => {
          if (onRequireLogin()) setIsContributionOpen(true);
        }}
      />

      {loadError && <p role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">{loadError}</p>}
      {uploading && <p role="status" className="rounded-[10px] border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-blue-700">Đang tải tài liệu...</p>}
      {loading && <p role="status" className="text-xs font-medium text-slate-500">Đang tìm tài liệu...</p>}
      {!loading && !loadError && documents.length === 0 && (
        <div className="bg-white rounded-[14px] border border-slate-200/85 p-8 text-center text-sm text-slate-500 shadow-sm">
          {lecturerOnly ? 'Chưa có tài liệu giảng viên phù hợp.' : 'Chưa có tài liệu phù hợp.'}
        </div>
      )}

      {canUpload && isContributionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="presentation">
          <form onSubmit={handleContribute} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl" aria-label="Đóng góp tài liệu">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#0F2942]">Chia sẻ tài liệu học tập</h2>
                <p className="mt-1 text-xs text-slate-500">Tài liệu được lưu và chia sẻ trong kho học thuật.</p>
              </div>
              <button type="button" onClick={() => setIsContributionOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Tên tài liệu
              <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="Ví dụ: Tóm tắt môn Cấu trúc dữ liệu" />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 text-xs font-bold text-slate-700">
                <label className="block" htmlFor="resource-upload-subject">Mã môn học</label>
                <CustomSelect
                  id="resource-upload-subject"
                  ariaLabel="Mã môn học"
                  required
                  value={subjectCode}
                  onChange={setSubjectCode}
                  placeholder="Chọn môn học"
                  variant="white"
                  size="sm"
                  options={[
                    { value: '', label: 'Chọn môn học' },
                    ...subjects.map((subject) => ({
                      value: subject.code,
                      label: `${subject.code} — ${subject.title}`
                    }))
                  ]}
                />
              </div>
              <div className="space-y-1 text-xs font-bold text-slate-700">
                <label className="block" htmlFor="resource-upload-category">Loại tài liệu</label>
                <CustomSelect
                  id="resource-upload-category"
                  ariaLabel="Loại tài liệu"
                  value={category}
                  onChange={setCategory}
                  variant="white"
                  size="sm"
                  options={documentCategories
                    .filter((option) => option.value !== 'all')
                    .map((option) => ({ value: option.value, label: option.label }))}
                />
              </div>
            </div>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Mô tả
              <textarea required maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="Mô tả ngắn nội dung và cách tài liệu hỗ trợ việc học." />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Thẻ phân loại (Tags)
              <input maxLength={100} value={tags} onChange={(event) => setTags(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="Ví dụ: #OnThi, #LyThuyet, #DeThiK29 (ngăn cách bằng dấu phẩy hoặc khoảng trắng)" />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Tệp tài liệu (PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG — Tối đa 8 MB)
              <input required type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg" onChange={(event) => setFile(event.target.files?.[0] || null)} className="block w-full rounded-lg border border-dashed border-slate-300 p-3 text-xs font-normal file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-bold file:text-blue-700" />
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setIsContributionOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200">Hủy</button>
              <button type="submit" disabled={uploading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                <Upload size={14} /> Chia sẻ tài liệu
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-4">
        {documents.map((document) => (
          <DocumentCard
            key={document.id}
            document={document}
            onReport={async (document, reason) => {
              const response = await apiFetch('/api/v1/resources/' + document.id + '/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
              if (!response.ok) throw new Error('Không thể gửi báo cáo tài liệu.');
            }}
            onUpdate={async (document, title) => {
              const response = await apiFetch('/api/v1/resources/' + document.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description: document.description }) });
              if (!response.ok) throw new Error('Không thể cập nhật tài liệu.');
              const saved = resourceDocument(await response.json()); setDocuments(items => items.map(item => item.id === saved.id ? saved : item));
            }}
            onHide={async document => {
              const response = await apiFetch('/api/v1/resources/' + document.id, { method: 'DELETE' });
              if (!response.ok) throw new Error('Không thể ẩn tài liệu.');
              setDocuments(items => items.filter(item => item.id !== document.id));
            }}
            onOpenPdfModal={openPreview}
            onOpenSummaryModal={onOpenSummaryModal}
            onShowToast={onShowToast}
            onRequireLogin={onRequireLogin}
          />
        ))}
      </div>
      <div className="flex items-center justify-between bg-white rounded-[12px] border border-slate-200/85 px-4 py-2 text-xs shadow-2xs">
        <span className="font-semibold text-slate-500">Trang {page + 1}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={loading || page === 0}
            onClick={() => setPage(page - 1)}
            className="rounded-[7px] border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Trang trước
          </button>
          <button
            type="button"
            disabled={loading || documents.length < 30}
            onClick={() => setPage(page + 1)}
            className="rounded-[7px] border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Trang sau
          </button>
        </div>
      </div>
      {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closePreview(); }}>
        <section role="dialog" aria-modal="true" aria-label={`Xem trước ${preview.document.title}`} className="flex h-[90vh] w-full max-w-5xl flex-col rounded-xl bg-white p-3 shadow-2xl sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="truncate font-bold text-[#0F2942]">{preview.document.title}</h2><button type="button" onClick={closePreview} aria-label="Đóng xem trước" className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"><X size={20} /></button></div>
          {preview.loading && <p role="status">Đang mở tài liệu...</p>}
          {preview.error && <p role="alert" className="text-sm text-red-700">{preview.error}</p>}
          {preview.url && (preview.type === 'application/pdf'
            ? <iframe title={preview.document.title} src={`${preview.url}#toolbar=1&navpanes=1`} className="min-h-0 flex-1 w-full border" />
            : <div className="min-h-0 flex-1 overflow-auto text-center"><img src={preview.url} alt={preview.document.title} className="mx-auto max-w-full" /></div>)}
          <button type="button" onClick={() => resourceFile(preview.document, true).catch(error => onShowToast?.(error.message, 'error'))} className="mt-3 self-end rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">Tải xuống</button>
        </section>
      </div>}
    </div>
  );
}
