import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { Card, Empty } from '../../../components/admin/DungChung/ThanhPhanChung';

export default function ThongBao({
  unread,
  unreadOnly,
  setUnreadOnly,
  notices,
  onDeleteRead,
  onDelete,
  readAll,
  openNotice,
}) {
  return (
    <Card title="Thông báo" chip={`${unread} chưa đọc`}>
      <div className="toolbar">
        <div className="tabs">
          <button
            className={!unreadOnly ? 'active' : ''}
            onClick={() => setUnreadOnly(false)}
          >
            Tất cả ({notices.length})
          </button>
          <button
            className={unreadOnly ? 'active' : ''}
            onClick={() => setUnreadOnly(true)}
          >
            Chưa đọc ({unread})
          </button>
        </div>
        <div className="actions">
          <button onClick={readAll}>
            <CheckCheck size={16} />
            Đánh dấu đã đọc
          </button>
          <button onClick={onDeleteRead}>
            <Trash2 size={16} />
            Xoá đã đọc
          </button>
        </div>
      </div>
      {['Hôm nay', 'Hôm qua', 'Tuần này'].map((group) => {
        const items = notices.filter(
          (n) => n.group === group && (!unreadOnly || !n.read),
        );
        return (
          items.length > 0 && (
            <div className="notice-group" key={group}>
              <h3>{group}</h3>
              {items.map((n) => (
                <div
                  className={`full-notice ${!n.read ? 'unread' : ''}`}
                  key={n.id}
                >
                  <button className="notice-row" onClick={() => openNotice(n)}>
                    <span className="soft-icon">
                      <Bell size={20} />
                    </span>
                    <span>
                      <strong>{n.title}</strong>
                      <p>{n.text}</p>
                      <small>{n.time}</small>
                    </span>
                    {!n.read && <i className="dot" />}
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Xoá thông báo: ${n.title}`}
                    onClick={() => onDelete(n.id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          )
        );
      })}
      {!notices.some((n) => !unreadOnly || !n.read) && (
        <Empty text="Bạn đã cập nhật tất cả thông báo!" />
      )}
    </Card>
  );
}
