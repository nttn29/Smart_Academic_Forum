import { apiFetch as fetch } from '../../../services/apiFetch.js';
import React, { useEffect, useRef, useState } from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import CustomSelect from '../../../components/common/CustomSelect';
import { AlertCircle, FileText, Image, Send, Upload, X } from 'lucide-react';

import { currentUser } from '../Data/forumData';
import TagEditor from './TagEditor';

export default function PostComposerForm({
  postType,
  initialData = null,
  onClose,
  onPostCreated,
  onShowToast
}) {
  let profile = {};
  try { profile = JSON.parse(sessionStorage.getItem(sessionStorage.getItem('saf-auth-role') === 'lecturer' ? 'saf-account-profile' : 'saf-student-profile') || '{}'); } catch { /* Profile is optional for display. */ }
  const [postSubjects, setPostSubjects] = useState([]);
  const [subjectLoadError, setSubjectLoadError] = useState('');
  useEffect(() => {
    fetch('/api/subjects').then(r => {
      if (!r.ok) throw new Error('Không tải được danh sách môn học.');
      return r.json();
    }).then(items => setPostSubjects(items.map(s => ({ value: s.code, label: s.title }))))
      .catch(error => setSubjectLoadError(error.message));
  }, []);
  const [title, setTitle] = useState(initialData?.title || '');
  const [content, setContent] = useState(initialData?.content || '');
  const [subjectCode, setSubjectCode] = useState(initialData?.subjectCode || '');
  const [subjectError, setSubjectError] = useState('');
  const [tags, setTags] = useState(initialData?.tags || []);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [attachedImage, setAttachedImage] = useState(null);
  const [attachedDoc, setAttachedDoc] = useState(null);
  const [uploadError, setUploadError] = useState('');

  const dropdownRef = useRef(null);
  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);

  useEffect(() => {
    if (initialData) {
      if (initialData.title !== undefined) setTitle(initialData.title);
      if (initialData.content !== undefined) setContent(initialData.content);
      if (initialData.subjectCode !== undefined) setSubjectCode(initialData.subjectCode);
      if (initialData.tags && Array.isArray(initialData.tags)) setTags(initialData.tags);
    }
  }, [initialData]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (!ext || !allowedExtensions.includes(ext)) {
      const msg = 'Định dạng ảnh không hợp lệ. Vui lòng chỉ chọn các tệp .jpg, .jpeg, .png, .webp.';
      setUploadError(msg);
      onShowToast?.(msg, 'error');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const msg = 'Dung lượng ảnh vượt quá 5MB. Vui lòng chọn tệp nhỏ hơn 5MB.';
      setUploadError(msg);
      onShowToast?.(msg, 'error');
      e.target.value = '';
      return;
    }

    setUploadError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      setAttachedImage({
        name: file.name,
        size: formatFileSize(file.size),
        dataUrl: event.target?.result
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDocSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExtensions = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'txt'];
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (!ext || !allowedExtensions.includes(ext)) {
      const msg = 'Định dạng tài liệu không hợp lệ. Vui lòng chọn tệp .pdf, .docx, .xlsx, .txt...';
      setUploadError(msg);
      onShowToast?.(msg, 'error');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const msg = 'Dung lượng tài liệu vượt quá 5MB. Vui lòng chọn tệp nhỏ hơn 5MB.';
      setUploadError(msg);
      onShowToast?.(msg, 'error');
      e.target.value = '';
      return;
    }

    setUploadError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      setAttachedDoc({
        name: file.name,
        size: formatFileSize(file.size),
        format: (ext || 'DOC').toUpperCase(),
        dataUrl: event.target?.result
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubjectChange = (nextSubject) => {
    setSubjectCode(nextSubject);
    if (nextSubject) setSubjectError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!subjectCode) {
      setSubjectError('Vui lòng chọn môn học.');
      return;
    }
    if (!title.trim() || !content.trim()) {
      if (onShowToast) {
        onShowToast('Vui lòng điền đầy đủ tiêu đề và nội dung bài đăng!', 'error');
      }
      return;
    }

    setIsSubmitting(true);

    let createdPost = null;
    try {
      if (!sessionStorage.getItem('saf-chat-token')) throw new Error('Vui lòng đăng nhập để đăng bài.');
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          type: postType,
          subjectCode,
          tags: tags,
          ...(attachedImage?.dataUrl ? { imageUrl: attachedImage.dataUrl } : {})
        })
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 401 ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
        : res.status === 403 ? 'Tài khoản không có quyền đăng bài.'
          : res.status === 400 ? result.message || 'Dữ liệu bài viết không hợp lệ.'
            : result.message || result.error || 'Máy chủ không thể lưu bài viết.');
      createdPost = result;
      if (attachedDoc && createdPost) {
        createdPost.attachedDoc = attachedDoc;
      }
    } catch (err) {
      setIsSubmitting(false);
      onShowToast?.(err instanceof TypeError ? 'Không kết nối được máy chủ.' : err.message, 'error');
      return;
    }

    const isPendingApproval = createdPost?.status === 'pending';

    if (!isPendingApproval) {
      // Chỉ đưa lên bảng tin công khai khi bài viết đã được duyệt
      try {
        const customList = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
        localStorage.setItem('saf_custom_posts', JSON.stringify([createdPost, ...customList]));
        window.dispatchEvent(new CustomEvent('saf-post-created', { detail: createdPost }));
      } catch (e) {
        console.error(e);
      }
    }

    if (onPostCreated) onPostCreated(createdPost);
    if (onShowToast) {
      if (isPendingApproval) {
        onShowToast(
          postType === 'question'
            ? 'Câu hỏi của bạn đã được gửi và đang chờ quản trị viên duyệt trước khi hiển thị lên Bảng tin.'
            : 'Bài viết của bạn đã được gửi và đang chờ quản trị viên duyệt trước khi hiển thị lên Bảng tin.',
          'info'
        );
      } else {
        onShowToast(
          postType === 'question'
            ? 'Đã đăng câu hỏi học thuật thành công lên Bảng tin!'
            : 'Đã xuất bản bài viết lên Bảng tin học thuật!',
          'success'
        );
      }
    }

    setIsSubmitting(false);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
      <input
        ref={imageInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={handleImageSelect}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.txt"
        className="hidden"
        onChange={handleDocSelect}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="post-subject-select">
            Môn học / Khối kiến thức:
          </label>
          <CustomSelect
            id="post-subject-select"
            ariaLabel="Môn học / Khối kiến thức"
            value={subjectCode}
            onChange={(nextValue) => handleSubjectChange(nextValue)}
            ariaInvalid={Boolean(subjectError)}
            ariaDescribedBy={subjectError ? 'post-subject-error' : undefined}
            placeholder="Chọn môn học"
            size="sm"
            options={[
              { value: '', label: 'Chọn môn học' },
              ...postSubjects.map((subject) => ({
                value: subject.value,
                label: subject.label
              }))
            ]}
          />
          {subjectError && <p id="post-subject-error" role="alert" className="mt-1 text-xs text-red-600">{subjectError}</p>}
          {subjectLoadError && <p role="alert" className="mt-1 text-xs text-red-600">{subjectLoadError}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Tài khoản đăng bài:
          </label>
          <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            <AccountAvatar name={profile.fullName || currentUser.name} className="w-6 h-6 text-xs" />
            <span className="font-bold text-slate-800">{profile.fullName || currentUser.name}</span>
            <span className="text-slate-400">({profile.studentId || ''})</span>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Tiêu đề bài đăng: <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          placeholder={
            postType === 'question'
              ? 'Ví dụ: Làm sao để giải bài toán Deadlock trong CSDL phân tán?'
              : 'Ví dụ: Tổng hợp kiến thức và bài tập ôn thi kết thúc học phần...'
          }
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold text-slate-800"
          required
        />
      </div>

      <TagEditor tags={tags} onTagsChange={setTags} />

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Nội dung chi tiết: <span className="text-red-500">*</span>
        </label>
        <textarea
          rows={6}
          placeholder="Mô tả cụ thể câu hỏi, ngữ cảnh bài toán, giải pháp bạn đã thử nghiệm..."
          value={content}
          onChange={(event) => setContent(event.target.value)}
          className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 leading-relaxed resize-none"
          required
        />
      </div>

      {uploadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-1.5 font-medium">
          <AlertCircle size={15} className="shrink-0 text-red-500" />
          <span>{uploadError}</span>
        </div>
      )}

      {(attachedImage || attachedDoc) && (
        <div className="space-y-2">
          {attachedImage && (
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                  <img
                    src={attachedImage.dataUrl}
                    alt={attachedImage.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{attachedImage.name}</p>
                  <p className="text-[11px] text-slate-400">{attachedImage.size}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                title="Xóa ảnh"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {attachedDoc && (
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-red-100 text-[#C8102E] flex items-center justify-center font-bold text-xs shrink-0">
                  {attachedDoc.format}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{attachedDoc.name}</p>
                  <p className="text-[11px] text-slate-400">{attachedDoc.size}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachedDoc(null)}
                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                title="Xóa tài liệu"
              >
                <X size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <AlertCircle size={13} />
          <span>Bài đăng tuân thủ Quy chế Liêm chính Học thuật DTU</span>
        </span>
        <div className="flex items-center gap-2">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              aria-expanded={isDropdownOpen}
              aria-haspopup="menu"
              className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 bg-white rounded-xl transition-all flex items-center justify-center cursor-pointer shadow-2xs active:scale-95"
              title="Tải ảnh / tài liệu"
              aria-label="Tải tài liệu"
            >
              <Upload size={16} />
            </button>

            {isDropdownOpen && (
              <div
                role="menu"
                className="absolute bottom-full right-0 mb-2 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    imageInputRef.current?.click();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Image size={15} className="text-blue-600" />
                  <span>Tải ảnh</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    docInputRef.current?.click();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <FileText size={15} className="text-indigo-600" />
                  <span>Tải tài liệu</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
          >
            <Send size={14} />
            <span>{isSubmitting ? 'Đang xuất bản...' : 'Đăng lên diễn đàn'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}