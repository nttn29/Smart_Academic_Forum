import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  FileText,
  Hash,
  Image as ImageIcon,
  Link2,
  Plus,
  Send,
  ShieldCheck,
  X
} from 'lucide-react';
import { apiFetch } from '../../services/apiFetch';
import AccountAvatar from '../common/AccountAvatar';
import CustomSelect from '../common/CustomSelect';
import { appendLinksToContent, getUrlHost, normalizeExternalUrl } from '../../utils/postLinks';
import './LecturerGuideModal.css';

const SUGGESTED_TAGS = ['#HuongDan', '#OnThi', '#TaiLieu', '#BaiTap', '#KienThucDTU'];
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const DOC_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'zip'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const normalizeTag = (raw) => {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '');
  if (!cleaned) return '';
  return `#${cleaned.slice(0, 32)}`;
};

export default function LecturerGuideModal({
  isOpen,
  onClose,
  profile,
  subjects = [],
  onPublished,
  onShowToast
}) {
  const [subjectCode, setSubjectCode] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState(['#HuongDan']);
  const [tagInput, setTagInput] = useState('');

  const [attachedImage, setAttachedImage] = useState(null);
  const [attachedDoc, setAttachedDoc] = useState(null);

  const [links, setLinks] = useState([]);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkLabelInput, setLinkLabelInput] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const subjectOptions = useMemo(
    () => [
      { value: '', label: 'Chọn môn học áp dụng' },
      ...subjects.map((subject) => ({
        value: subject.code,
        label: `${subject.code} — ${subject.title || subject.name}`
      }))
    ],
    [subjects]
  );

  const dynamicSuggestions = useMemo(() => {
    const list = [...SUGGESTED_TAGS];
    if (subjectCode) {
      const subjectTag = normalizeTag(subjectCode);
      if (subjectTag && !list.includes(subjectTag)) {
        list.unshift(subjectTag);
      }
    }
    return list.filter((tag) => !tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
  }, [subjectCode, tags]);

  if (!isOpen) return null;

  const addTag = (raw) => {
    const nextTag = normalizeTag(raw);
    if (!nextTag) return;
    if (tags.length >= 10) {
      setError('Tối đa 10 thẻ cho mỗi bài hướng dẫn.');
      return;
    }
    if (!tags.some((t) => t.toLowerCase() === nextTag.toLowerCase())) {
      setTags((prev) => [...prev, nextTag]);
    }
    setTagInput('');
    setError('');
  };

  const removeTag = (target) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleImageSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !IMAGE_EXTENSIONS.includes(ext)) {
      setError('Chỉ hỗ trợ ảnh định dạng .jpg, .jpeg, .png, .webp.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Dung lượng ảnh tối đa là 5MB.');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setAttachedImage({
        name: file.name,
        size: formatFileSize(file.size),
        dataUrl: loadEvent.target?.result
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDocSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !DOC_EXTENSIONS.includes(ext)) {
      setError('Chỉ hỗ trợ tệp .pdf, .doc, .docx, .ppt, .pptx, .xls, .xlsx, .txt, .zip.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Dung lượng tệp đính kèm tối đa là 5MB.');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setAttachedDoc({
        name: file.name,
        size: formatFileSize(file.size),
        format: ext.toUpperCase(),
        url: loadEvent.target?.result
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAddLink = () => {
    const normalized = normalizeExternalUrl(linkUrlInput);
    if (!normalized) {
      setError('Liên kết không hợp lệ. Vui lòng nhập URL dạng https://... hoặc tên miền hợp lệ.');
      return;
    }
    if (links.some((item) => item.url === normalized)) {
      setError('Liên kết này đã được thêm trước đó.');
      return;
    }
    setLinks((prev) => [
      ...prev,
      {
        id: `${Date.now()}_${Math.random()}`,
        url: normalized,
        label: linkLabelInput.trim() || getUrlHost(normalized),
        host: getUrlHost(normalized)
      }
    ]);
    setLinkUrlInput('');
    setLinkLabelInput('');
    setError('');
  };

  const removeLink = (id) => {
    setLinks((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (!subjectCode) {
      setError('Vui lòng chọn môn học cho bài hướng dẫn.');
      return;
    }
    if (!title.trim() || !content.trim()) {
      setError('Vui lòng nhập đầy đủ tiêu đề và nội dung bài hướng dẫn.');
      return;
    }

    let finalLinks = [...links];
    if (linkUrlInput.trim()) {
      const pendingUrl = normalizeExternalUrl(linkUrlInput);
      if (!pendingUrl) {
        setError('Liên kết đang nhập chưa đúng định dạng URL. Hãy sửa hoặc xóa ô liên kết.');
        return;
      }
      if (!finalLinks.some((item) => item.url === pendingUrl)) {
        finalLinks.push({
          label: linkLabelInput.trim() || getUrlHost(pendingUrl),
          url: pendingUrl
        });
      }
    }

    const finalTags = [...tags];
    if (tagInput.trim()) {
      const pendingTag = normalizeTag(tagInput);
      if (pendingTag && !finalTags.some((t) => t.toLowerCase() === pendingTag.toLowerCase())) {
        finalTags.push(pendingTag);
      }
    }

    const finalContent = appendLinksToContent(content, finalLinks);

    setSubmitting(true);
    setError('');

    try {
      const response = await apiFetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: finalContent,
          type: 'article',
          subjectCode,
          tags: finalTags,
          ...(attachedImage?.dataUrl ? { imageUrl: attachedImage.dataUrl } : {}),
          ...(attachedDoc
            ? {
                attachedDoc: {
                  name: attachedDoc.name,
                  size: attachedDoc.size,
                  url: attachedDoc.url
                }
              }
            : {})
        })
      });

      const saved = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(saved.message || saved.error || 'Không thể đăng bài hướng dẫn. Vui lòng thử lại.');
      }

      const isPendingApproval = saved?.status === 'pending';
      if (!isPendingApproval) {
        try {
          const customList = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
          localStorage.setItem('saf_custom_posts', JSON.stringify([saved, ...customList]));
          window.dispatchEvent(new CustomEvent('saf-post-created', { detail: saved }));
        } catch {
          // Bỏ qua lỗi quota localStorage
        }
        onPublished?.(saved);
        onShowToast?.('Đã xuất bản bài hướng dẫn học thuật lên diễn đàn!', 'success');
      } else {
        onShowToast?.('Bài hướng dẫn đã được gửi và đang chờ quản trị viên duyệt.', 'info');
      }
      onClose?.();
    } catch (failure) {
      setError(failure instanceof TypeError ? 'Không thể kết nối máy chủ.' : failure.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gv-guide-overlay" onClick={onClose} role="presentation">
      <div
        className="gv-guide-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gv-guide-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="gv-guide-header">
          <div className="gv-guide-header-copy">
            <span className="gv-guide-header-icon">
              <BookOpen size={18} />
            </span>
            <div>
              <h2 id="gv-guide-modal-title">Tạo bài hướng dẫn học thuật</h2>
              <p>Chia sẻ kiến thức, hình ảnh minh họa, tệp tài liệu, liên kết tham khảo và gắn thẻ môn học.</p>
            </div>
          </div>
          <button
            type="button"
            className="gv-guide-close"
            onClick={onClose}
            aria-label="Đóng cửa sổ tạo bài hướng dẫn"
          >
            <X size={18} />
          </button>
        </div>

        <form className="gv-guide-form" onSubmit={handleSubmit}>
          <input
            ref={imageInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            hidden
            onChange={handleImageSelect}
          />
          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
            hidden
            onChange={handleDocSelect}
          />

          <div className="gv-guide-body">
            <div className="gv-guide-grid-2">
              <div className="gv-guide-field">
                <label className="gv-guide-label" htmlFor="gv-guide-subject">
                  <span className="gv-guide-label-title">
                    Môn học <span className="gv-guide-required">*</span>
                  </span>
                </label>
                <CustomSelect
                  id="gv-guide-subject"
                  ariaLabel="Môn học"
                  value={subjectCode}
                  onChange={(next) => {
                    setSubjectCode(next);
                    if (next) setError('');
                  }}
                  placeholder="Chọn môn học áp dụng"
                  variant="white"
                  options={subjectOptions}
                />
              </div>

              <div className="gv-guide-field">
                <span className="gv-guide-label">Người đăng</span>
                <div className="gv-guide-author-card">
                  <AccountAvatar
                    name={profile?.name || 'Giảng viên'}
                    src={profile?.avatarUrl}
                    className="w-7 h-7"
                  />
                  <div className="gv-guide-author-meta">
                    <strong>{profile?.name || 'Giảng viên'}</strong>
                    <span className="gv-guide-role-badge">
                      <ShieldCheck size={10} /> Giảng viên
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="gv-guide-field">
              <label className="gv-guide-label" htmlFor="gv-guide-title">
                <span className="gv-guide-label-title">
                  Tiêu đề bài hướng dẫn <span className="gv-guide-required">*</span>
                </span>
                <span className="gv-guide-hint">{title.length}/255</span>
              </label>
              <input
                id="gv-guide-title"
                type="text"
                maxLength={255}
                className="gv-guide-input"
                placeholder="Ví dụ: Hướng dẫn thiết kế kiến trúc Microservices & ôn tập cuối kỳ"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>

            <div className="gv-guide-field">
              <label className="gv-guide-label" htmlFor="gv-guide-content">
                <span className="gv-guide-label-title">
                  Nội dung chi tiết <span className="gv-guide-required">*</span>
                </span>
                <span className="gv-guide-hint">{content.length} ký tự</span>
              </label>
              <textarea
                id="gv-guide-content"
                rows={5}
                className="gv-guide-textarea"
                placeholder="Trình bày các bước thực hiện, lưu ý quan trọng, ví dụ minh họa hoặc yêu cầu bài tập cho sinh viên..."
                value={content}
                onChange={(event) => setContent(event.target.value)}
                required
              />
            </div>

            {/* Gắn thẻ */}
            <div className="gv-guide-field">
              <span className="gv-guide-label">
                <span className="gv-guide-label-title">
                  <Hash size={14} /> Gắn thẻ (Hashtag)
                </span>
                <span className="gv-guide-hint">Nhấn Enter để thêm thẻ</span>
              </span>
              <div className="gv-guide-tag-box">
                <div className="gv-guide-tag-input-row">
                  <input
                    type="text"
                    className="gv-guide-input"
                    placeholder="Nhập thẻ, ví dụ: OnThi, DoAn, Slide..."
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ',') {
                        event.preventDefault();
                        addTag(tagInput);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="gv-guide-small-btn"
                    onClick={() => addTag(tagInput)}
                  >
                    <Plus size={14} /> Thêm thẻ
                  </button>
                </div>

                {tags.length > 0 && (
                  <div className="gv-guide-chips">
                    {tags.map((tag) => (
                      <span key={tag} className="gv-guide-tag-chip">
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          aria-label={`Xóa thẻ ${tag}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {dynamicSuggestions.length > 0 && (
                  <div className="gv-guide-chips">
                    {dynamicSuggestions.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="gv-guide-tag-suggest"
                        onClick={() => addTag(tag)}
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tải ảnh & tệp tài liệu */}
            <div className="gv-guide-field">
              <span className="gv-guide-label">
                <span className="gv-guide-label-title">Đính kèm hình ảnh &amp; tệp tài liệu</span>
                <span className="gv-guide-hint">Tối đa 5MB mỗi tệp</span>
              </span>

              <div className="gv-guide-upload-grid">
                <button
                  type="button"
                  className="gv-guide-upload-btn"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <span className="gv-guide-upload-icon is-image">
                    <ImageIcon size={18} />
                  </span>
                  <span className="gv-guide-upload-copy">
                    <strong>{attachedImage ? 'Đổi ảnh minh họa' : 'Tải ảnh lên'}</strong>
                    <span>JPG, PNG, WEBP</span>
                  </span>
                </button>

                <button
                  type="button"
                  className="gv-guide-upload-btn"
                  onClick={() => docInputRef.current?.click()}
                >
                  <span className="gv-guide-upload-icon is-file">
                    <FileText size={18} />
                  </span>
                  <span className="gv-guide-upload-copy">
                    <strong>{attachedDoc ? 'Đổi tệp đính kèm' : 'Tải tệp tài liệu'}</strong>
                    <span>PDF, DOCX, PPTX, XLSX, ZIP...</span>
                  </span>
                </button>
              </div>

              {(attachedImage || attachedDoc) && (
                <div className="gv-guide-attachments">
                  {attachedImage && (
                    <div className="gv-guide-attachment-card">
                      <div className="gv-guide-attachment-info">
                        <img
                          src={attachedImage.dataUrl}
                          alt={attachedImage.name}
                          className="gv-guide-thumb"
                        />
                        <div className="gv-guide-attachment-meta">
                          <strong>{attachedImage.name}</strong>
                          <span>Ảnh minh họa · {attachedImage.size}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="gv-guide-remove-btn"
                        onClick={() => setAttachedImage(null)}
                        title="Xóa ảnh"
                        aria-label="Xóa ảnh đính kèm"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  {attachedDoc && (
                    <div className="gv-guide-attachment-card">
                      <div className="gv-guide-attachment-info">
                        <span className="gv-guide-file-badge">{attachedDoc.format}</span>
                        <div className="gv-guide-attachment-meta">
                          <strong>{attachedDoc.name}</strong>
                          <span>Tệp đính kèm · {attachedDoc.size}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="gv-guide-remove-btn"
                        onClick={() => setAttachedDoc(null)}
                        title="Xóa tệp"
                        aria-label="Xóa tệp đính kèm"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Chia sẻ liên kết ngoài */}
            <div className="gv-guide-field">
              <span className="gv-guide-label">
                <span className="gv-guide-label-title">
                  <Link2 size={14} /> Chia sẻ liên kết tham khảo
                </span>
                <span className="gv-guide-hint">YouTube, Drive, GitHub, Slide, Web...</span>
              </span>
              <div className="gv-guide-link-box">
                <div className="gv-guide-link-inputs">
                  <input
                    type="text"
                    className="gv-guide-input"
                    placeholder="Dán đường dẫn (https://...)"
                    value={linkUrlInput}
                    onChange={(event) => setLinkUrlInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleAddLink();
                      }
                    }}
                  />
                  <input
                    type="text"
                    className="gv-guide-input"
                    placeholder="Tên hiển thị (tùy chọn)"
                    value={linkLabelInput}
                    onChange={(event) => setLinkLabelInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleAddLink();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="gv-guide-small-btn"
                    onClick={handleAddLink}
                  >
                    <Plus size={14} /> Thêm link
                  </button>
                </div>

                {links.length > 0 && (
                  <div className="gv-guide-link-list">
                    {links.map((item) => (
                      <div key={item.id} className="gv-guide-link-item">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gv-guide-link-main"
                        >
                          <span className="gv-guide-link-icon">
                            <ExternalLink size={14} />
                          </span>
                          <span className="gv-guide-link-text">
                            <strong>{item.label}</strong>
                            <small>{item.url}</small>
                          </span>
                        </a>
                        <button
                          type="button"
                          className="gv-guide-remove-btn"
                          onClick={() => removeLink(item.id)}
                          title="Xóa liên kết"
                          aria-label={`Xóa liên kết ${item.label}`}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="gv-guide-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="gv-guide-footer">
            <span className="gv-guide-footer-note">
              Bài hướng dẫn sẽ hiển thị ngay trên Bảng tin học thuật cho sinh viên.
            </span>
            <div className="gv-guide-footer-actions">
              <button type="button" className="gv-guide-btn-cancel" onClick={onClose}>
                Hủy
              </button>
              <button type="submit" className="gv-guide-btn-submit" disabled={submitting}>
                <Send size={14} />
                <span>{submitting ? 'Đang đăng...' : 'Đăng bài hướng dẫn'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
