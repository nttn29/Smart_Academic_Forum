import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, Toggle, Empty, SearchBox } from '../../../components/admin/DungChung/ThanhPhanChung';
import { initialForName } from '../../../components/common/initialForName';

const emptyLecturer = { fullName: '', lecturerCode: '', email: '', faculty: '', degree: '', department: '' };

export default function NguoiDung({ userTab, setUserTab, query, setQuery, users, onToggleActive, onCreateLecturer, onUpdateUser, onDeleteUser }) {
  const [showForm, setShowForm] = useState(false);
  const [lecturer, setLecturer] = useState(emptyLecturer);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const visibleUsers = users.filter(user =>
    user.role === (userTab === 'Sinh viên' ? 'student' : 'lecturer') &&
    `${user.name} ${user.email} ${user.code}`.toLocaleLowerCase('vi')
      .includes(query.toLocaleLowerCase('vi')),
  );

  async function createLecturer(event) {
    event.preventDefault();
    if (!/^[A-Za-z0-9_-]{2,50}$/.test(lecturer.lecturerCode.trim())) {
      setFormError('Mã giảng viên cần 2-50 ký tự chữ, số, _ hoặc -.');
      return;
    }
    setSaving(true); setFormError(''); setNotice('');
    try {
      const created = await onCreateLecturer(Object.fromEntries(
        Object.entries(lecturer).map(([key, value]) => [key, value.trim()])));
      if (created) {
        setShowForm(false); setLecturer(emptyLecturer);
        setNotice('Đã tạo tài khoản giảng viên và gửi mã OTP qua email để xác thực trước khi thiết lập mật khẩu.');
      }
    } finally { setSaving(false); }
  }

  function startEdit(user) {
    setShowForm(false); setNotice(''); setFormError('');
    setEditing(user);
    setEditForm({ name: user.name || '', code: user.code || '', email: user.email || '',
      unit: user.unit || '', cohort: user.cohort || '', degree: user.degree || '', department: user.department || '' });
  }

  async function saveEdit(event) {
    event.preventDefault();
    setSaving(true); setFormError(''); setNotice('');
    try {
      const saved = await onUpdateUser(editing.id, Object.fromEntries(
        Object.entries(editForm).map(([key, value]) => [key, value.trim()])));
      if (saved) { setEditing(null); setEditForm(null); setNotice('Đã cập nhật thông tin người dùng.'); }
      else setFormError('Không thể lưu thay đổi. Xem thông báo lỗi phía trên.');
    } finally { setSaving(false); }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Xóa tài khoản ${user.name} (${user.code})? Tài khoản sẽ không thể đăng nhập và sẽ biến mất khỏi danh sách.`)) return;
    setDeletingId(user.id); setNotice('');
    try {
      if (await onDeleteUser(user.id)) {
        if (editing?.id === user.id) { setEditing(null); setEditForm(null); }
        setNotice('Đã xóa tài khoản người dùng.');
      }
    } finally { setDeletingId(null); }
  }

  return <Card title="Quản lý người dùng" chip="Danh sách tài khoản">
    <div className="toolbar">
      <div className="tabs">
        {['Sinh viên', 'Giảng viên'].map(tab => <button type="button" className={userTab === tab ? 'active' : ''}
          key={tab} onClick={() => { setUserTab(tab); setShowForm(false); setEditing(null); setNotice(''); }}>{tab}</button>)}
      </div>
      <SearchBox value={query} onChange={setQuery} placeholder="Tìm tên, email hoặc mã số..." />
      {userTab === 'Giảng viên' && <button type="button" className="primary subject-add"
        onClick={() => { setShowForm(true); setEditing(null); setFormError(''); setNotice(''); }}><Plus size={16} /> Thêm giảng viên</button>}
    </div>

    {notice && <div className="info-banner" role="status">{notice}</div>}
    {showForm && userTab === 'Giảng viên' && <form className="subject-form" onSubmit={createLecturer}>
      <div className="subject-form-heading"><h3>Tạo tài khoản giảng viên</h3>
        <button type="button" onClick={() => setShowForm(false)}>Đóng</button></div>
      <div className="subject-form-fields">
        {[
          ['fullName', 'Họ tên', 'text', true], ['lecturerCode', 'Mã giảng viên', 'text', true],
          ['email', 'Email', 'email', true], ['faculty', 'Khoa / Ngành', 'text', true],
          ['degree', 'Học vị', 'text', false], ['department', 'Bộ môn', 'text', false],
        ].map(([key, label, type, required]) => <label className="field" key={key}><span>{label}{required ? ' *' : ''}</span>
          <input type={type} required={required} maxLength={key === 'lecturerCode' ? 50 : 255}
            value={lecturer[key]} onChange={event => setLecturer(previous => ({ ...previous, [key]: event.target.value }))} />
        </label>)}
      </div>
      {formError && <p role="alert" className="error">{formError}</p>}
      <div className="subject-form-actions"><button type="button" onClick={() => setShowForm(false)}>Hủy</button>
        <button type="submit" className="primary" disabled={saving}>{saving ? 'Đang gửi email...' : 'Tạo và gửi email'}</button></div>
    </form>}

    {editing && editForm && <form className="subject-form" onSubmit={saveEdit}>
      <div className="subject-form-heading"><h3>Sửa thông tin {editing.role === 'student' ? 'sinh viên' : 'giảng viên'}</h3>
        <button type="button" onClick={() => { setEditing(null); setEditForm(null); }}>Đóng</button></div>
      <div className="subject-form-fields">
        {[
          ['name', 'Họ tên', 'text', true], ['code', 'Mã số', 'text', true],
          ['email', 'Email', 'email', true], ['unit', 'Đơn vị', 'text', true],
          ...(editing.role === 'student' ? [['cohort', 'Khóa', 'text', false]]
            : [['degree', 'Học vị', 'text', false], ['department', 'Bộ môn', 'text', false]]),
        ].map(([key, label, type, required]) => <label className="field" key={key}><span>{label}{required ? ' *' : ''}</span>
          <input type={type} required={required} maxLength={key === 'code' ? (editing.role === 'student' ? 24 : 50) : key === 'cohort' ? 50 : 255}
            value={editForm[key]} onChange={event => setEditForm(previous => ({ ...previous, [key]: event.target.value }))} />
        </label>)}
      </div>
      {formError && <p role="alert" className="error">{formError}</p>}
      <div className="subject-form-actions"><button type="button" onClick={() => { setEditing(null); setEditForm(null); }}>Hủy</button>
        <button type="submit" className="primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</button></div>
    </form>}

    <div className="table-scroll"><table className="user-table">
      <thead><tr>{['Người dùng', 'Mã số', 'Đơn vị', 'Ngày tham gia', 'Kích hoạt', 'Thao tác'].map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{visibleUsers.map((user, index) => <tr key={user.id}>
        <td><div className="user-cell"><span className={`avatar pastel-${index % 3}`}>
          {initialForName(user.name)}
        </span><span><strong>{user.name}</strong><small>{user.email}</small></span></div></td>
        <td>{user.code}</td><td>{user.unit}</td><td>{user.joinedAt}</td>
        <td><Toggle label={`Kích hoạt ${user.name}`} value={Boolean(user.active)}
          onChange={value => onToggleActive(user.id, value)} /></td>
        <td><div className="user-row-actions">
          <button type="button" onClick={() => startEdit(user)} aria-label={`Sửa thông tin ${user.name}`}><Pencil size={15} /> Sửa</button>
          <button type="button" className="danger" disabled={deletingId === user.id} onClick={() => deleteUser(user)} aria-label={`Xóa ${user.name}`}><Trash2 size={15} /> Xóa</button>
        </div></td>
      </tr>)}</tbody>
    </table>
      {visibleUsers.length === 0 && <Empty text="Không tìm thấy tài khoản phù hợp." />}
    </div>
  </Card>;
}
