import { Check, Minus, Plus } from 'lucide-react';
import { Card, Toggle } from '../../../components/admin/DungChung/ThanhPhanChung';

export default function CaiDatHeThong({
  settings,
  setSettings,
  threshold,
  setThreshold,
  saved,
  setSaved,
  onSave,
}) {
  const settingRow = (key, title, desc, disabled = false) => (
    <div className="setting-row">
      <div>
        <strong>{title}</strong>
        <p>{desc}</p>
      </div>
      <Toggle
        value={disabled ? false : settings[key]}
        disabled={disabled}
        label={title}
        onChange={(v) => { setSaved(false); setSettings((s) => ({ ...s, [key]: v })); }}
      />
    </div>
  );
  return (
    <div className="stack settings">
      <Card title="Kiểm duyệt nội dung" chip="Quy tắc cộng đồng">
        {settingRow(
          'teacher',
          'Tự duyệt bài giảng viên',
          'Bài viết từ giảng viên được xuất bản ngay sau khi đăng.',
        )}
        {settingRow(
          'hide',
          'Tự ẩn khi vượt ngưỡng báo cáo',
          'Tạm ẩn nội dung để quản trị viên xem xét.',
        )}
        <div className="setting-row">
          <div>
            <strong>Ngưỡng báo cáo</strong>
            <p>Số lượt báo cáo trước khi tự động ẩn nội dung.</p>
          </div>
          <div className="stepper">
            <button
              aria-label="Giảm ngưỡng"
              disabled={threshold <= 1}
              onClick={() => { setSaved(false); setThreshold((v) => Math.max(1, v - 1)); }}
            >
              <Minus size={16} />
            </button>
            <span>{threshold}</span>
            <button
              aria-label="Tăng ngưỡng"
              disabled={threshold >= 100}
              onClick={() => { setSaved(false); setThreshold((v) => Math.min(100, v + 1)); }}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        {settingRow(
          'verify',
          'Xác thực câu trả lời',
          'Cho phép giảng viên đánh dấu câu trả lời đã xác thực.',
        )}
        {settingRow(
          'student',
          'Sinh viên đăng tải tài liệu',
          'Chức năng bị khoá. Chỉ giảng viên được đăng tải tài liệu.',
          true,
        )}
      </Card>
      <Card title="Thông báo">
        {settingRow(
          'email',
          'Thông báo qua email',
          'Nhận cập nhật quan trọng qua email quản trị.',
        )}
        {settingRow(
          'push',
          'Thông báo trong hệ thống',
          'Hiển thị thông báo về bài viết, tài liệu và báo cáo mới.',
        )}
      </Card>
      <Card title="Trợ lý học thuật AI" chip="Hỗ trợ học tập">
        {settingRow(
          'ai',
          'Bật trợ lý học thuật AI',
          'Hỗ trợ giải đáp câu hỏi và tìm kiếm kiến thức.',
        )}
        {settingRow(
          'suggest',
          'Gợi ý tài liệu liên quan',
          'Đề xuất tài liệu phù hợp với nội dung thảo luận.',
        )}
      </Card>
      <div className="actions">
        <span className="saved" role="status">
          {saved ? 'Đã lưu thay đổi' : ''}
        </span>
        <button className="primary" onClick={onSave}>
          <Check size={17} />
          Lưu cài đặt
        </button>
      </div>
    </div>
  );
}
