import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Paperclip, Plus, X } from 'lucide-react';
import { CHAT_FILE_ACCEPT, CHAT_IMAGE_ACCEPT } from './chatAttachmentUtils';
import './ChatAttachmentControls.css';

export function ChatPlusMenu({ onSelectFile, disabled = false }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleChange = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    setOpen(false);
    if (chosen) onSelectFile?.(chosen);
  };

  return (
    <div className="saf-chat-attach" ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        className={`saf-chat-attach__trigger${open ? ' is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Đính kèm hình ảnh hoặc tệp"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Đính kèm hình ảnh hoặc tệp"
      >
        <Plus size={18} />
      </button>

      {open && (
        <div className="saf-chat-attach__menu" role="menu">
          <button
            type="button"
            role="menuitem"
            className="saf-chat-attach__item"
            onClick={() => imageInputRef.current?.click()}
          >
            <span className="saf-chat-attach__icon is-image">
              <ImageIcon size={16} />
            </span>
            <span>
              <strong>Tải hình ảnh</strong>
              <small>PNG, JPG, JPEG (tối đa 8 MB)</small>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="saf-chat-attach__item"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="saf-chat-attach__icon is-file">
              <Paperclip size={16} />
            </span>
            <span>
              <strong>Đính kèm tệp / tài liệu</strong>
              <small>PDF, Word, Excel, PowerPoint, TXT</small>
            </span>
          </button>
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept={CHAT_IMAGE_ACCEPT}
        className="saf-chat-attach__input"
        onChange={handleChange}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={CHAT_FILE_ACCEPT}
        className="saf-chat-attach__input"
        onChange={handleChange}
      />
    </div>
  );
}

export function ChatAttachmentPreview({ file, previewUrl, progress, onRemove }) {
  if (!file) return null;
  const sizeKb = Math.max(1, Math.ceil(file.size / 1024));
  return (
    <div className="saf-chat-preview">
      <div className="saf-chat-preview__chip">
        {previewUrl && file.type.startsWith('image/') ? (
          <img src={previewUrl} alt={file.name} className="saf-chat-preview__thumb" />
        ) : (
          <span className="saf-chat-preview__file-icon">
            <FileText size={16} />
          </span>
        )}
        <div className="saf-chat-preview__meta">
          <strong>{file.name}</strong>
          <span>
            {progress != null ? `Đang tải lên ${progress}%...` : `${sizeKb} KB`}
          </span>
        </div>
        <button
          type="button"
          className="saf-chat-preview__remove"
          onClick={onRemove}
          aria-label="Xóa tệp đính kèm"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export function ChatAttachmentTile({ attachment, loadBlob, onDownload, mine = false }) {
  const [preview, setPreview] = useState(null);
  const { id, contentType, name, size } = attachment;

  useEffect(() => {
    if (!contentType?.startsWith('image/')) return undefined;
    let active = true;
    let url;
    loadBlob(attachment)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (active) setPreview(url);
        else URL.revokeObjectURL(url);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, contentType, loadBlob, attachment]);

  if (preview) {
    return (
      <button
        type="button"
        onClick={() => onDownload(attachment)}
        className="saf-chat-tile__image-btn"
        title={`Tải xuống ${name}`}
      >
        <img src={preview} alt={name} className="saf-chat-tile__image" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onDownload(attachment)}
      className={`saf-chat-tile__file${mine ? ' is-mine' : ''}`}
      title={`Tải xuống ${name}`}
    >
      <span className="saf-chat-tile__file-icon">
        <FileText size={15} />
      </span>
      <span className="saf-chat-tile__file-copy">
        <strong>{name}</strong>
        <small>{Math.max(1, Math.ceil((size || 0) / 1024))} KB</small>
      </span>
      <Download size={14} className="saf-chat-tile__dl" />
    </button>
  );
}
