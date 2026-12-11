import { BookOpen, Check, Clock3, Flag, User, X } from 'lucide-react';
import {
  Card,
  Badge,
  Empty,
  SearchBox,
  Field,
} from '../../../components/admin/DungChung/ThanhPhanChung';

export default function BaiViet({
  posts,
  query,
  setQuery,
  filter,
  setFilter,
  postId,
  setPostId,
  note,
  setNote,
  error,
  setError,
  selected,
  moderate,
}) {
  return (
    <div className="split-grid">
      <Card title="Bài đăng gần đây" chip={`${posts.length} bài viết`}>
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Tìm kiếm bài viết..."
        />
        <div className="filter-tabs">
          {[
            ['pending', 'Chờ duyệt'],
            ['approved', 'Đã duyệt'],
            ['rejected', 'Từ chối'],
            ['all', 'Tất cả'],
          ].map(([v, t]) => (
            <button
              key={v}
              className={filter === v ? 'active' : ''}
              onClick={() => setFilter(v)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="post-list">
          {posts
            .filter(
              (p) =>
                (filter === 'all' || p.status === filter) &&
                p.title.toLowerCase().includes(query.toLowerCase()),
            )
            .map((p) => (
              <button
                className={`post-item ${p.id === postId ? 'selected' : ''}`}
                key={p.id}
                onClick={() => {
                  setPostId(p.id);
                  setNote(p.note || '');
                  setError('');
                }}
              >
                <div>
                  <span className="chip">{p.subject}</span>
                  <Badge status={p.status} />
                </div>
                <strong>{p.title}</strong>
                <small>{p.author} · {p.createdAt}</small>
              </button>
            ))}
          {!posts.some(
            (p) =>
              (filter === 'all' || p.status === filter) &&
              p.title.toLowerCase().includes(query.toLowerCase()),
          ) && <Empty text="Không có bài viết phù hợp bộ lọc." />}
        </div>
      </Card>
      <Card title="Chi tiết bài đăng" chip={selected ? `#BV00${selected.id}` : ''}>
        {selected ? <>
        <Badge status={selected.status} />
        <h3 className="post-title">{selected.title}</h3>
        <div className="post-meta">
          <span>
            <User size={15} />
            {selected.author}
          </span>
          <span>
            <BookOpen size={15} />
            {selected.subject}
          </span>
          <span>
            <Clock3 size={15} />
            {selected.createdAt}
          </span>
        </div>
        <p className="post-body">{selected.body}</p>
        <div className="post-numbers">
          <span>{selected.votes} lượt bình chọn</span>
          <span>
            <Flag size={14} />
            {selected.reports} báo cáo
          </span>
        </div>
        {selected.status === 'pending' && (
          <>
              <Field label="Ghi chú kiểm duyệt">
                <textarea
                  rows={4}
                  placeholder="Nhập lý do hoặc ghi chú (bắt buộc khi từ chối)..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="actions">
                <button className="reject" onClick={() => moderate('rejected')}>
                  <X size={17} />
                  Từ chối
                </button>
                <button className="primary" onClick={() => moderate('approved')}>
                  <Check size={17} />
                  Duyệt bài viết
                </button>
              </div>
          </>
        )}
        </> : <Empty text="Chưa có bài viết." />}
      </Card>
    </div>
  );
}
