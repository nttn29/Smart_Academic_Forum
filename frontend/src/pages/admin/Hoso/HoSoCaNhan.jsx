import { Check, CircleCheck, ShieldCheck, User } from 'lucide-react';
import { Card, Field } from '../../../components/admin/DungChung/ThanhPhanChung';

export default function HoSoCaNhan({ profile, setProfile, saved, setSaved, onSave }) {
  return (
    <div className="profile-grid">
      <Card title="Tài khoản quản trị">
        <div className="profile-summary">
          <span className="avatar large">MA</span>
          <h3>{profile.name}</h3>
          <p>{profile.email}</p>
          <span className="chip">
            <ShieldCheck size={14} />
            Quản trị viên
          </span>
        </div>
        <p className="profile-note">
          {profile.unit}
        </p>
      </Card>
      <div className="stack">
        <Card title="Thông tin cá nhân">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSave();
            }}
          >
            <div className="form-grid">
              <Field label="Họ và tên">
                <input
                  required
                  value={profile.name}
                  onChange={(e) => {
                    setSaved(false);
                    setProfile((p) => ({ ...p, name: e.target.value }));
                  }}
                />
              </Field>
              <Field label="Email">
                <input readOnly value={profile.email} />
              </Field>
              <Field label="Số điện thoại">
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => {
                    setSaved(false);
                    setProfile((p) => ({ ...p, phone: e.target.value }));
                  }}
                />
              </Field>
              <Field label="Đơn vị">
                <input
                  value={profile.unit}
                  onChange={(e) => {
                    setSaved(false);
                    setProfile((p) => ({ ...p, unit: e.target.value }));
                  }}
                />
              </Field>
            </div>
            <div className="actions">
              <button className="primary">
                {saved ? <Check size={17} /> : <User size={17} />}{' '}
                {saved ? 'Đã lưu thay đổi' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </Card>
        <Card title="Phiên đăng nhập">
          <div className="session-row">
            <span className="soft-icon">
              <ShieldCheck size={22} />
            </span>
            <div>
              <strong>Phiên hiện tại</strong>
              <p>Token đăng nhập có hiệu lực tối đa 8 giờ</p>
            </div>
            <span className="badge approved">
              <CircleCheck size={13} />
              Đang hoạt động
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
