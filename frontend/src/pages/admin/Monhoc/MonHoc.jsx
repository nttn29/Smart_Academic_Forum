import { useState } from 'react';
import { apiFetch } from '../../../services/apiFetch';
import { ArrowRight, BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, Empty, SearchBox } from '../../../components/admin/DungChung/ThanhPhanChung';
import CustomSelect from '../../../components/common/CustomSelect';

const blankSubject = { code: '', title: '', teacher: '' };

export default function MonHoc({ subjects, lecturers = [], go, setSubjectFilter, onSaved }) {
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(blankSubject);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingCode, setDeletingCode] = useState('');
  const visibleSubjects = subjects.filter(subject =>
    `${subject.code} ${subject.title}`.toLocaleLowerCase('vi')
      .includes(query.trim().toLocaleLowerCase('vi')),
  );

  const startForm = subject => {
    setForm(subject ? { code: subject.code, title: subject.title, teacher: subject.teacher || '' } : blankSubject);
    setEditing(Boolean(subject));
    setError('');
    setActionError('');
    setNotice('');
    setOpen(true);
  };
  const save = async event => {
    event.preventDefault();
    const normalizedCode = form.code.trim().replace(/\s+/g, ' ');
    if (!/^[A-Za-z0-9 _-]{2,30}$/.test(normalizedCode)) {
      setError('Mã môn học từ 2-30 ký tự (chữ, số, dấu cách, -, _).');
      return;
    }
    if (!form.title.trim()) { setError('Vui lòng nhập tên môn học.'); return; }
    if (!editing && subjects.some(subject => subject.code.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedCode.toLowerCase())) {
      setError('Mã môn học đã tồn tại. Hãy chọn Sửa trong danh sách.');
      return;
    }
    setSaving(true);
    setError('');
    setActionError('');
    setNotice('');
    try {
      const response = await apiFetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: normalizedCode, title: form.title.trim(), teacher: form.teacher.trim() }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || body.message || 'Không thể lưu môn học.');
      }
      if (await onSaved?.() === false) throw new Error('Đã lưu nhưng không tải lại được danh sách môn học.');
      setOpen(false);
      setForm(blankSubject);
      setNotice(editing ? 'Đã cập nhật môn học.' : 'Đã tạo môn học mới.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteSubject = async subject => {
    if (!window.confirm(`Xóa môn học "${subject.title}" (${subject.code})?`)) return;
    setDeletingCode(subject.code);
    setActionError('');
    setNotice('');
    try {
      const response = await apiFetch(`/api/subjects/${encodeURIComponent(subject.code)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || body.message || 'Không thể xóa môn học.');
      }
      if (editing && form.code === subject.code) {
        setOpen(false);
        setEditing(false);
        setForm(blankSubject);
      }
      if (await onSaved?.() === false) throw new Error('Đã xóa nhưng không tải lại được danh sách môn học.');
      setNotice(`Đã xóa môn học ${subject.code}.`);
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setDeletingCode('');
    }
  };

  return (
    <Card title="Danh sách môn học" chip={`${subjects.length} môn học`}>
      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Tìm mã hoặc tên môn học..." />
        <button type="button" className="primary subject-add" onClick={() => startForm()}>
          <Plus size={16} /> Thêm môn học
        </button>
      </div>

      {notice && <div className="info-banner" role="status">{notice}</div>}
      {actionError && <p role="alert" className="error">{actionError}</p>}

      {open && <form onSubmit={save} className="subject-form">
        <div className="subject-form-heading">
          <h3>{editing ? 'Cập nhật môn học' : 'Tạo môn học mới'}</h3>
          <button type="button" onClick={() => setOpen(false)}>Đóng</button>
        </div>
        <div className="subject-form-fields">
          <label className="field"><span>Mã môn học *</span><input name="code" required pattern="[A-Za-z0-9 _-]{2,30}" maxLength={30} value={form.code} readOnly={editing} onChange={event => setForm({ ...form, code: event.target.value })} placeholder="Ví dụ: IS 402 hoặc CS101" /></label>
          <label className="field"><span>Tên môn học *</span><input name="title" required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Nhập tên môn học" /></label>
          <div className="field"><span>Giảng viên phụ trách</span>
            <CustomSelect
              ariaLabel="Giảng viên phụ trách"
              value={form.teacher}
              onChange={(nextValue) => setForm({ ...form, teacher: nextValue })}
              variant="white"
              options={[
                { value: '', label: 'Chưa phân công' },
                ...(form.teacher && !lecturers.some(lecturer => lecturer.code === form.teacher)
                  ? [{ value: form.teacher, label: `${form.teacher} (dữ liệu cũ)` }]
                  : []),
                ...lecturers.map(lecturer => ({
                  value: lecturer.code,
                  label: `${lecturer.name} (${lecturer.code})`
                }))
              ]}
            />
          </div>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="subject-form-actions">
          <button type="button" onClick={() => setOpen(false)}>Hủy</button>
          <button type="submit" disabled={saving} className="primary">{saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo môn học'}</button>
        </div>
      </form>}

      <div className="table-scroll">
        <table className="subject-table">
          <thead><tr><th>Môn học</th><th>Bài viết</th><th>Tài liệu</th><th>Chủ đề</th><th>Thao tác</th></tr></thead>
          <tbody>
            {visibleSubjects.map(subject => <tr key={subject.code}>
              <td><div className="subject-name"><span className="subject-symbol"><BookOpen size={19} /></span><span><strong>{subject.title}</strong><small>{subject.code}</small></span></div></td>
              <td>{subject.posts ?? 0}</td>
              <td>{subject.documents ?? 0}</td>
              <td>{subject.topics ?? 0}</td>
              <td><div className="subject-row-actions">
                <button type="button" onClick={() => startForm(subject)}><Pencil size={14} /> Sửa</button>
                <button type="button" onClick={() => { setSubjectFilter(subject.code); go('resources'); }}>Tài liệu <ArrowRight size={14} /></button>
                <button type="button" className="danger" disabled={deletingCode === subject.code} onClick={() => deleteSubject(subject)} aria-label={`Xóa ${subject.title}`}><Trash2 size={14} /> {deletingCode === subject.code ? 'Đang xóa...' : 'Xóa'}</button>
              </div></td>
            </tr>)}
          </tbody>
        </table>
        {visibleSubjects.length === 0 && <Empty text="Không tìm thấy môn học phù hợp." />}
      </div>
    </Card>
  );
}
