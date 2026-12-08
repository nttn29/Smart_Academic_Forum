import { useState } from 'react';
import { resourceFile } from '../../../services/apiFetch';
import { Eye, EyeOff, FileText, Trash2 } from 'lucide-react';
import { Card, Empty, SearchBox } from '../../../components/admin/DungChung/ThanhPhanChung';
import CustomSelect from '../../../components/common/CustomSelect';

export default function TaiLieu({
  resources,
  subjects,
  query,
  setQuery,
  subjectFilter,
  setSubjectFilter,
  resourceId,
  setResourceId,
  onToggleHidden,
  onDelete,
  resource,
}) {
  const [fileError, setFileError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const deleteDocument = async () => {
    if (deleting || !window.confirm('Xóa vĩnh viễn tài liệu này khỏi kho?')) return;
    setDeleting(true);
    try {
      await onDelete(resource.id);
    } finally {
      setDeleting(false);
    }
  };
  return (
    <>
      <div className="split-grid">
        <Card title="Kho tài liệu" chip={`${resources.length} tài liệu`}>
          <div className="resource-tools">
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder="Tìm kiếm tài liệu..."
            />
            <CustomSelect
              ariaLabel="Lọc theo môn học"
              value={subjectFilter}
              onChange={setSubjectFilter}
              variant="white"
              size="sm"
              menuMinWidth={180}
              options={[
                { value: 'all', label: 'Tất cả môn học' },
                ...subjects.map((s) => ({
                  value: s.code,
                  label: s.code,
                })),
              ]}
            />
          </div>
          {resources
            .filter(
              (r) =>
                (subjectFilter === 'all' || subjectFilter === r.subject) &&
                r.title.toLowerCase().includes(query.toLowerCase()),
            )
            .map((r) => (
              <button
                className={`resource-row ${r.id === resourceId ? 'selected' : ''}`}
                key={r.id}
                onClick={() => setResourceId(r.id)}
              >
                <span className="file-icon">
                  <FileText size={23} />
                </span>
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {r.subject} · {r.teacher}
                  </small>
                </span>
                {r.hidden ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            ))}
          {!resources.some(
            (r) =>
              (subjectFilter === 'all' || subjectFilter === r.subject) &&
              r.title.toLowerCase().includes(query.toLowerCase()),
          ) && <Empty text="Không tìm thấy tài liệu phù hợp." />}
        </Card>
        <Card title="Chi tiết tài liệu" chip={resource?.subject || ''}>
          {resource ? <>
          <div className="document-preview">
            <FileText size={52} />
            <span>PDF</span>
          </div>
          <h3>{resource.title}</h3>
          <button disabled={!resource.available} className="primary" onClick={() => resourceFile(resource).catch(error => setFileError(error.message))}>{resource.available ? 'Xem / tải tệp' : 'Metadata cũ chưa liên kết tệp'}</button><p role="alert">{fileError}</p>
          <p className="muted">{resource.teacher}</p>
          <dl>
            <div>
              <dt>Tên file</dt>
              <dd>{resource.fileName}</dd>
            </div>
            <div>
              <dt>Dung lượng</dt>
              <dd>{resource.size} MB</dd>
            </div>
            <div>
              <dt>Lượt tải</dt>
              <dd>{resource.downloads}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>{resource.hidden ? 'Đang ẩn' : 'Đang hiển thị'}</dd>
            </div>
          </dl>
          {resource.hidden && (
            <button type="button" className="primary full" disabled={deleting} onClick={() => onToggleHidden(resource.id, false)}>
              <Eye size={17} /> Hiện tài liệu
            </button>
          )}
          <button type="button" className="danger full" disabled={deleting} onClick={deleteDocument}>
            <Trash2 size={17} /> {deleting ? 'Đang xóa…' : 'Xóa tài liệu'}
          </button>
          </> : <Empty text="Chưa có tài liệu." />}
        </Card>
      </div>
    </>
  );
}
