import { Flag } from 'lucide-react';
import { Card, Empty } from '../../../components/admin/DungChung/ThanhPhanChung';

export default function BaoCao({ reports, onResolve }) {
  return (
    <Card title="Báo cáo vi phạm" chip={`${reports.length} cần xử lý`}>
      {reports.length ? (
        reports.map((report) => (
          <div className="report-row" key={report.id}>
            <span className="task-icon pink">
              <Flag size={21} />
            </span>
            <div>
              <strong>{report.title}</strong>
              <p>
                {report.count} lượt báo cáo · {report.targetType === 'document' ? 'Tài liệu' : 'Bài viết'} ·
                {report.createdAt}
              </p>
            </div>
            <div className="actions">
              <button
                onClick={() => onResolve(report.id, 'dismiss')}
              >
                Bỏ qua
              </button>
              <button
                className="reject"
                onClick={() => onResolve(report.id, 'remove')}
              >
                Gỡ nội dung
              </button>
            </div>
          </div>
        ))
      ) : (
        <Empty text="Tất cả báo cáo đã được xử lý. Cảm ơn bạn!" />
      )}
    </Card>
  );
}
