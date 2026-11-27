import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  Link2,
  LockKeyhole,
  LogOut,
  QrCode,
  Search,
  Settings,
  Trash2,
  UserMinus,
  Users,
  X
} from 'lucide-react';
import AccountAvatar from '../../components/common/AccountAvatar';
import { lecturerGroupApi } from '../../services/chatApi';

const URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

function extractLinksFromMessages(messages = []) {
  const found = [];
  const seen = new Set();
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    const matches = String(message?.content || '').match(URL_REGEX);
    if (!matches) continue;
    for (const raw of matches) {
      const cleaned = raw.replace(/[.,;:!?)\]]+$/, '');
      if (!cleaned) continue;
      const key = `${message.id}-${cleaned}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let host = cleaned;
      try {
        host = new URL(cleaned).hostname;
      } catch {
        host = cleaned;
      }
      found.push({
        key,
        url: cleaned,
        host,
        sender: message.senderName || 'Thành viên',
        createdAt: message.createdAt
      });
    }
  }
  return found;
}

function mergeAttachments(apiFiles = [], messages = []) {
  const byId = new Map();
  for (const file of apiFiles || []) {
    if (file?.id != null) byId.set(String(file.id), file);
  }
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    for (const attachment of message?.attachments || []) {
      if (attachment?.id != null && !byId.has(String(attachment.id))) {
        byId.set(String(attachment.id), {
          ...attachment,
          sender: attachment.sender || message.senderName || 'Thành viên',
          createdAt: attachment.createdAt || message.createdAt
        });
      }
    }
  }
  return [...byId.values()];
}

export function GroupSettingsModal({ group, onClose, onUpdated, onOpenInvite, onRequestLeave }) {
  const isOwner = group.role === 'OWNER';
  const [name, setName] = useState(group.name || '');
  const [faculty, setFaculty] = useState(group.faculty || '');
  const [description, setDescription] = useState(group.description || '');
  const [isPublic, setIsPublic] = useState(Boolean(group.isPublic));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!isOwner || saving) return;
    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      const updated = await lecturerGroupApi.update(group.id, {
        name: name.trim(),
        faculty: faculty.trim(),
        description: description.trim(),
        isPublic
      });
      onUpdated?.(updated);
      setSavedNotice('Đã lưu cài đặt nhóm.');
    } catch (failure) {
      setError(failure.message || 'Không thể cập nhật cài đặt nhóm.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lecturer-group-modal__backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lecturer-group-modal" role="dialog" aria-modal="true" aria-labelledby="group-settings-title">
        <header className="lecturer-group-modal__head">
          <div className="lecturer-group-modal__title">
            <span className="lecturer-group-modal__icon"><Settings size={18} /></span>
            <div>
              <h3 id="group-settings-title">Cài đặt nhóm</h3>
              <p>#{group.code} · {group.membersCount || 0} thành viên</p>
            </div>
          </div>
          <button type="button" className="lecturer-group-modal__close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>

        <div className="lecturer-group-modal__body">
          {error && <p role="alert" className="lecturer-group-modal__alert is-error">{error}</p>}
          {savedNotice && <p role="status" className="lecturer-group-modal__alert is-success">{savedNotice}</p>}

          {isOwner ? (
            <form id="lecturer-group-settings-form" onSubmit={handleSave} className="lecturer-group-modal__form">
              <label>
                <span>Tên nhóm</span>
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập tên nhóm học tập"
                />
              </label>

              <label>
                <span>Khoa / lớp học phần</span>
                <input
                  required
                  maxLength={100}
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder="Ví dụ: Công nghệ phần mềm"
                />
              </label>

              <label>
                <span>Mô tả nhóm</span>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nội dung trao đổi của nhóm..."
                />
              </label>

              <label className="lecturer-group-modal__checkbox">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span>Nhóm công khai (sinh viên có thể tìm và tự tham gia)</span>
              </label>

              <div className="lecturer-group-modal__quick-row">
                <button
                  type="button"
                  className="lecturer-group-modal__btn-secondary"
                  onClick={() => {
                    onClose();
                    onOpenInvite?.(group);
                  }}
                >
                  <QrCode size={15} />
                  <span>Mã QR &amp; liên kết mời</span>
                </button>
              </div>
            </form>
          ) : (
            <dl className="lecturer-group-modal__info">
              <div><dt>Tên nhóm</dt><dd>{group.name}</dd></div>
              <div><dt>Mã nhóm</dt><dd>#{group.code}</dd></div>
              <div><dt>Khoa / lớp</dt><dd>{group.faculty || 'Chưa cập nhật'}</dd></div>
              <div><dt>Mô tả</dt><dd>{group.description || 'Chưa có mô tả'}</dd></div>
              <div>
                <dt>Quyền riêng tư</dt>
                <dd className="lecturer-group-modal__badge-inline">
                  {group.isPublic ? <><Users size={13} /> Công khai</> : <><LockKeyhole size={13} /> Riêng tư</>}
                </dd>
              </div>
            </dl>
          )}
        </div>

        <footer className="lecturer-group-modal__foot">
          <button
            type="button"
            className="lecturer-group-modal__btn-danger"
            onClick={() => {
              onClose();
              onRequestLeave?.();
            }}
          >
            {isOwner ? <Trash2 size={15} /> : <LogOut size={15} />}
            <span>{isOwner ? 'Giải tán nhóm' : 'Rời nhóm'}</span>
          </button>
          <div className="lecturer-group-modal__foot-right">
            <button type="button" className="lecturer-group-modal__btn-secondary" onClick={onClose}>
              Đóng
            </button>
            {isOwner && (
              <button
                type="submit"
                form="lecturer-group-settings-form"
                disabled={saving}
                className="lecturer-group-modal__btn-primary"
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

export function GroupResourcesModal({ group, messages = [], onClose }) {
  const [resourceTab, setResourceTab] = useState('files');
  const [apiFiles, setApiFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [downloadError, setDownloadError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState('');

  useEffect(() => {
    let active = true;
    lecturerGroupApi.files(group.id)
      .then((items) => { if (active && Array.isArray(items)) setApiFiles(items); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingFiles(false); });
    return () => { active = false; };
  }, [group.id]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const files = useMemo(() => mergeAttachments(apiFiles, messages), [apiFiles, messages]);
  const links = useMemo(() => extractLinksFromMessages(messages), [messages]);

  const handleCopy = (url) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(url);
    window.setTimeout(() => setCopiedUrl((current) => (current === url ? '' : current)), 2000);
  };

  const handleDownload = async (file) => {
    setDownloadError('');
    try {
      await lecturerGroupApi.download(group.id, file);
    } catch (failure) {
      setDownloadError(failure.message || 'Không thể tải tài liệu này.');
    }
  };

  return (
    <div className="lecturer-group-modal__backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lecturer-group-modal lecturer-group-modal--wide" role="dialog" aria-modal="true" aria-labelledby="group-resources-title">
        <header className="lecturer-group-modal__head">
          <div className="lecturer-group-modal__title">
            <span className="lecturer-group-modal__icon"><FolderOpen size={18} /></span>
            <div>
              <h3 id="group-resources-title">Tài liệu &amp; liên kết đã gửi</h3>
              <p>{group.name}</p>
            </div>
          </div>
          <button type="button" className="lecturer-group-modal__close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>

        <div className="lecturer-group-modal__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={resourceTab === 'files'}
            className={resourceTab === 'files' ? 'is-active' : ''}
            onClick={() => setResourceTab('files')}
          >
            <FileText size={14} />
            <span>Tài liệu ({files.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={resourceTab === 'links'}
            className={resourceTab === 'links' ? 'is-active' : ''}
            onClick={() => setResourceTab('links')}
          >
            <Link2 size={14} />
            <span>Liên kết ({links.length})</span>
          </button>
        </div>

        <div className="lecturer-group-modal__body">
          {downloadError && <p role="alert" className="lecturer-group-modal__alert is-error">{downloadError}</p>}

          {resourceTab === 'files' ? (
            loadingFiles && files.length === 0 ? (
              <p className="lecturer-group-modal__empty">Đang tải danh sách tài liệu...</p>
            ) : files.length === 0 ? (
              <div className="lecturer-group-modal__empty-box">
                <FileText size={24} />
                <strong>Chưa có tài liệu nào được gửi</strong>
                <p>Các tệp PDF, DOCX, hình ảnh được chia sẻ trong nhóm sẽ tự động tổng hợp tại đây.</p>
              </div>
            ) : (
              <div className="lecturer-group-modal__list">
                {files.map((file) => (
                  <div key={file.id} className="lecturer-group-modal__item">
                    <span className="lecturer-group-modal__item-icon"><FileText size={16} /></span>
                    <div className="lecturer-group-modal__item-copy">
                      <strong>{file.name}</strong>
                      <small>
                        {file.size ? `${Math.max(1, Math.ceil(file.size / 1024))} KB` : 'Tệp đính kèm'}
                        {file.sender ? ` · ${file.sender}` : ''}
                        {file.createdAt ? ` · ${new Date(file.createdAt).toLocaleDateString('vi-VN')}` : ''}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="lecturer-group-modal__item-action"
                      onClick={() => handleDownload(file)}
                      title="Tải xuống"
                    >
                      <Download size={14} />
                      <span>Tải về</span>
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : links.length === 0 ? (
            <div className="lecturer-group-modal__empty-box">
              <Link2 size={24} />
              <strong>Chưa có liên kết nào được gửi</strong>
              <p>Các đường dẫn (URL) được gửi trong cuộc trò chuyện nhóm sẽ tự động tổng hợp tại đây.</p>
            </div>
          ) : (
            <div className="lecturer-group-modal__list">
              {links.map((item) => (
                <div key={item.key} className="lecturer-group-modal__item">
                  <span className="lecturer-group-modal__item-icon"><Link2 size={16} /></span>
                  <div className="lecturer-group-modal__item-copy">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="lecturer-group-modal__link">
                      {item.url}
                    </a>
                    <small>
                      {item.host} · {item.sender}
                      {item.createdAt ? ` · ${new Date(item.createdAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}` : ''}
                    </small>
                  </div>
                  <div className="lecturer-group-modal__item-actions">
                    <button
                      type="button"
                      className="lecturer-group-modal__icon-btn"
                      onClick={() => handleCopy(item.url)}
                      title="Sao chép liên kết"
                      aria-label="Sao chép liên kết"
                    >
                      {copiedUrl === item.url ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lecturer-group-modal__icon-btn"
                      title="Mở liên kết"
                      aria-label="Mở liên kết"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="lecturer-group-modal__foot">
          <div className="lecturer-group-modal__foot-right">
            <button type="button" className="lecturer-group-modal__btn-secondary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export function GroupLeaveModal({ group, onClose, onLeft }) {
  const isOwner = group.role === 'OWNER';
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      if (isOwner) {
        await lecturerGroupApi.disband(group.id);
      } else {
        await lecturerGroupApi.leave(group.id);
      }
      onLeft?.(group.id);
      onClose();
    } catch (failure) {
      setError(failure.message || (isOwner ? 'Không thể giải tán nhóm.' : 'Không thể rời khỏi nhóm.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lecturer-group-modal__backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lecturer-group-modal" role="dialog" aria-modal="true" aria-labelledby="group-leave-title">
        <header className="lecturer-group-modal__head">
          <div className="lecturer-group-modal__title">
            <span className="lecturer-group-modal__icon is-danger">
              {isOwner ? <Trash2 size={18} /> : <LogOut size={18} />}
            </span>
            <div>
              <h3 id="group-leave-title">{isOwner ? 'Giải tán nhóm' : 'Rời khỏi nhóm'}</h3>
              <p>{group.name}</p>
            </div>
          </div>
          <button type="button" className="lecturer-group-modal__close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>

        <div className="lecturer-group-modal__body">
          {error && <p role="alert" className="lecturer-group-modal__alert is-error">{error}</p>}
          {isOwner ? (
            <p className="lecturer-group-modal__confirm-text">
              Bạn có chắc chắn muốn giải tán nhóm <strong>{group.name}</strong>? Toàn bộ tin nhắn và tài liệu trong nhóm sẽ bị xóa vĩnh viễn và không thể khôi phục.
            </p>
          ) : (
            <p className="lecturer-group-modal__confirm-text">
              Bạn có chắc chắn muốn rời khỏi nhóm <strong>{group.name}</strong>? Sau khi rời nhóm, bạn sẽ không còn nhận tin nhắn mới từ nhóm này.
            </p>
          )}
        </div>

        <footer className="lecturer-group-modal__foot">
          <div className="lecturer-group-modal__foot-right">
            <button type="button" className="lecturer-group-modal__btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="lecturer-group-modal__btn-danger-solid"
            >
              {submitting
                ? (isOwner ? 'Đang giải tán...' : 'Đang rời nhóm...')
                : (isOwner ? 'Xác nhận giải tán nhóm' : 'Xác nhận rời nhóm')}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

const memberRoleOrder = { OWNER: 0, LECTURER: 1, MEMBER: 2 };

export function GroupMembersModal({ group, onClose, onMemberRemoved }) {
  const isOwner = group.role === 'OWNER';
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [removingCode, setRemovingCode] = useState('');

  useEffect(() => {
    let active = true;
    lecturerGroupApi.members(group.id)
      .then((items) => {
        if (active) {
          setMembers(Array.isArray(items) ? items : []);
          setError('');
        }
      })
      .catch((failure) => {
        if (active) setError(failure.message || 'Không thể tải danh sách thành viên.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [group.id]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const visibleMembers = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('vi');
    return [...members]
      .sort((a, b) => (memberRoleOrder[a.role] ?? 3) - (memberRoleOrder[b.role] ?? 3))
      .filter((member) =>
        !q || `${member.name || ''} ${member.studentId || ''}`.toLocaleLowerCase('vi').includes(q)
      );
  }, [members, query]);

  const handleRemove = async (member) => {
    if (!isOwner || !member?.studentId || removingCode) return;
    setRemovingCode(member.studentId);
    setError('');
    try {
      await lecturerGroupApi.removeMember(group.id, member.studentId);
      setMembers((previous) => previous.filter((item) => !(item.role === member.role && item.studentId === member.studentId)));
      onMemberRemoved?.(group.id);
    } catch (failure) {
      setError(failure.message || 'Không thể xóa thành viên khỏi nhóm.');
    } finally {
      setRemovingCode('');
    }
  };

  return (
    <div className="lecturer-group-modal__backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lecturer-group-modal lecturer-group-modal--wide" role="dialog" aria-modal="true" aria-labelledby="group-members-title">
        <header className="lecturer-group-modal__head">
          <div className="lecturer-group-modal__title">
            <span className="lecturer-group-modal__icon"><Users size={18} /></span>
            <div>
              <h3 id="group-members-title">Thành viên nhóm ({members.length})</h3>
              <p>{group.name}</p>
            </div>
          </div>
          <button type="button" className="lecturer-group-modal__close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>

        <div className="lecturer-group-modal__search-wrap">
          <label className="lecturer-group-modal__search">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên hoặc MSSV / mã giảng viên..."
              aria-label="Tìm thành viên trong nhóm"
            />
          </label>
        </div>

        <div className="lecturer-group-modal__body">
          {error && <p role="alert" className="lecturer-group-modal__alert is-error">{error}</p>}

          {loading ? (
            <p className="lecturer-group-modal__empty">Đang tải danh sách thành viên...</p>
          ) : visibleMembers.length === 0 ? (
            <div className="lecturer-group-modal__empty-box">
              <Users size={24} />
              <strong>{query ? 'Không tìm thấy thành viên phù hợp' : 'Chưa có thành viên nào'}</strong>
              <p>{query ? 'Thử tìm lại với tên hoặc mã khác.' : 'Chia sẻ mã QR hoặc liên kết mời để sinh viên tham gia nhóm.'}</p>
            </div>
          ) : (
            <div className="lecturer-group-modal__list">
              {visibleMembers.map((member) => {
                const isMemberOwner = member.role === 'OWNER';
                const isMemberLecturer = member.role === 'LECTURER';
                const canRemove = isOwner && !isMemberOwner && !isMemberLecturer && Boolean(member.studentId);

                return (
                  <div key={`${member.role || 'MEMBER'}-${member.id}`} className="lecturer-group-modal__item">
                    <AccountAvatar name={member.name || 'Thành viên'} src={member.avatarUrl} className="lecturer-group-modal__avatar" />
                    <div className="lecturer-group-modal__item-copy">
                      <div className="lecturer-group-modal__member-head">
                        <strong>{member.name || 'Thành viên'}</strong>
                        {isMemberOwner ? (
                          <span className="lecturer-group-modal__role is-owner">
                            <Crown size={11} /> Trưởng nhóm
                          </span>
                        ) : isMemberLecturer ? (
                          <span className="lecturer-group-modal__role is-lecturer">
                            <GraduationCap size={11} /> Giảng viên
                          </span>
                        ) : (
                          <span className="lecturer-group-modal__role is-member">Sinh viên</span>
                        )}
                      </div>
                      {member.studentId && (
                        <small>{isMemberOwner || isMemberLecturer ? 'Mã GV' : 'MSSV'}: {member.studentId}</small>
                      )}
                    </div>

                    {canRemove && (
                      <button
                        type="button"
                        disabled={removingCode === member.studentId}
                        onClick={() => handleRemove(member)}
                        className="lecturer-group-modal__remove-btn"
                      >
                        <UserMinus size={13} />
                        <span>{removingCode === member.studentId ? 'Đang xóa...' : 'Xóa'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <footer className="lecturer-group-modal__foot">
          <div className="lecturer-group-modal__foot-right">
            <button type="button" className="lecturer-group-modal__btn-secondary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
