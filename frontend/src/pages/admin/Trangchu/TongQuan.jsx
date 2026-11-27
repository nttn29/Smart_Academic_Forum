import {
  Activity,
  ArrowRight,
  Clock3,
  FileText,
  Flag,
  MessageSquare,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../../../components/admin/DungChung/ThanhPhanChung';

export default function TongQuan({ reports, posts, metrics, activity, go }) {
  return (
    <>
      <div className="stats-grid">
        {[
          [Users, 'Người dùng', metrics.users, 'Tổng tài khoản'],
          [MessageSquare, 'Bài viết', metrics.posts, 'Tổng bài viết'],
          [FileText, 'Tài liệu', metrics.documents, 'Tổng tài liệu'],
          [Clock3, 'Chờ xử lý', metrics.pending + metrics.reports, 'Cần được xem xét'],
        ].map(([Icon, label, value, desc], i) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <span className={`stat-icon tone-${i}`}>
                <Icon size={21} />
              </span>
            </div>
            <strong className="stat-value">{value}</strong>
            <div className="stat-bottom">
              <small>{desc}</small>
            </div>
          </div>
        ))}
      </div>
      <Card title="Cần xử lý" chip="Cập nhật mới nhất">
        <div className="pending-grid">
          {[
            [
              'reports',
              Flag,
              'Báo cáo vi phạm',
              'Nội dung được cộng đồng báo cáo',
              reports.length,
              'pink',
            ],
            [
              'users',
              Users,
              'Tài khoản đang khóa',
              'Xem các tài khoản chưa kích hoạt',
              metrics.inactiveUsers,
              'purple',
            ],
            [
              'posts',
              MessageSquare,
              'Bài viết chờ duyệt',
              'Bài viết đang chờ được xuất bản',
              posts.filter((p) => p.status === 'pending').length,
              'amber',
            ],
          ].map(([target, Icon, title, desc, count, tone]) => (
            <button
              key={target}
              className="pending-item"
              onClick={() => go(target)}
            >
              <span className={`task-icon ${tone}`}>
                <Icon size={21} />
              </span>
              <span>
                <strong>{title}</strong>
                <small>{desc}</small>
              </span>
              <b>{count}</b>
              <ArrowRight size={17} />
            </button>
          ))}
        </div>
      </Card>
      <Card title="Hoạt động diễn đàn" chip="7 ngày gần nhất">
        <div className="chart-subtitle">
          <span>Lượt bài viết và tài liệu được chia sẻ trong tuần</span>
          <div className="chart-legend">
            <span>
              <i />
              Bài viết
            </span>
            <span>
              <i />
              Tài liệu
            </span>
          </div>
        </div>
        <div className="activity-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={activity}
              margin={{ top: 20, right: 15, left: -25, bottom: 0 }}
            >
              <defs>
                <linearGradient id="postsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="#edf0f5"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8592a6', fontSize: 12 }}
                dy={12}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8592a6', fontSize: 12 }}
              />
              <Tooltip />
              <Area
                name="Bài viết"
                type="monotone"
                dataKey="posts"
                stroke="#2563eb"
                strokeWidth={3}
                fill="url(#postsFill)"
              />
              <Area
                name="Tài liệu"
                type="monotone"
                dataKey="docs"
                stroke="#38b6ad"
                strokeWidth={2.5}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-foot">
          <Activity size={16} /> Số bài viết và tài liệu trong 7 ngày gần nhất
        </div>
      </Card>
    </>
  );
}
