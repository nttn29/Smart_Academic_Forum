import {
  ArrowRight,
  Bell,
  BookOpen,
  ChevronDown,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { Empty } from '../../components/admin/DungChung/ThanhPhanChung';
import { adminApi } from '../../services/adminApi';
import { deleteResourceDocument } from '../../services/apiFetch';
import CaiDatHeThong from './Caidat/CaiDatHeThong';
import HoSoCaNhan from './Hoso/HoSoCaNhan';
import ThongBao from './Thongbao/ThongBao';
import BaoCao from './Baocao/BaoCao';
import TaiLieu from './Tailieu/TaiLieu';
import BaiViet from './Baiviet/BaiViet';
import MonHoc from './Monhoc/MonHoc';
import NguoiDung from './Nguoidung/NguoiDung';
import TongQuan from './Trangchu/TongQuan';
import { useEffect, useRef, useState } from 'react';
import '../../styles/admin-dashboard.css';
const nav = [
  ['overview', 'Tổng quan', LayoutDashboard],
  ['users', 'Người dùng', Users],
  ['subjects', 'Môn học', BookOpen],
  ['posts', 'Bài viết', MessageSquare],
  ['resources', 'Tài liệu', FileText],
  ['reports', 'Báo cáo', Flag],
];
export default function SmartAdmin() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.sessionStorage.getItem('saf-admin-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem('saf-admin-sidebar-collapsed', String(sidebarCollapsed));
    } catch {
      // The toggle remains usable when browser storage is unavailable.
    }
  }, [sidebarCollapsed]);
  const [page, setPage] = useState('overview'),
    [drawer, setDrawer] = useState(false),
    [popup, setPopup] = useState(null),
    [logged, setLogged] = useState(() => window.sessionStorage.getItem('saf-auth-role') === 'admin' && !!window.sessionStorage.getItem('saf-admin-token'));
  const [data, setData] = useState(null);
  const [apiError, setApiError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false),
    [postId, setPostId] = useState(1),
    [filter, setFilter] = useState('pending'),
    [query, setQuery] = useState(''),
    [note, setNote] = useState(''),
    [error, setError] = useState('');
  const [userTab, setUserTab] = useState('Sinh viên'),
    [subjectFilter, setSubjectFilter] = useState('all'),
    [resourceId, setResourceId] = useState(1),
    [saved, setSaved] = useState(false),
    [profile, setProfile] = useState(null),
    [settings, setSettings] = useState(null),
    [threshold, setThreshold] = useState(5);
  const popupRef = useRef(null);
  const notices = data?.notifications || [];
  const posts = data?.posts || [];
  const reports = data?.reports || [];
  const resources = data?.documents || [];
  const subjects = data?.subjects || [];
  const unread = notices.filter((n) => !n.read).length;
  useEffect(() => {
    if (!logged) window.location.replace('/login?role=admin');
  }, [logged]);
  useEffect(() => {
    if (!logged) return;
    adminApi.bootstrap().then((snapshot) => {
      setData(snapshot);
      setProfile(snapshot.profile);
      setSettings(snapshot.settings);
      setThreshold(snapshot.settings.threshold);
    }).catch((failure) => {
      if (failure.status === 401) {
        window.sessionStorage.removeItem('saf-admin-token');
        window.sessionStorage.removeItem('saf-auth-role');
        setLogged(false);
      } else setApiError(failure.message);
    });
  }, [logged]);
  async function apply(action) {
    try {
      setApiError('');
      const snapshot = await action();
      setData(snapshot);
      return true;
    } catch (failure) {
      if (failure.status === 401) {
        window.sessionStorage.removeItem('saf-admin-token');
        window.sessionStorage.removeItem('saf-auth-role');
        setLogged(false);
      } else setApiError(failure.message);
      return false;
    }
  }
  useEffect(() => {
    const outside = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target))
        setPopup(null);
    };
    const escape = (e) => {
      if (e.key === 'Escape') {
        setPopup(null);
        setDrawer(false);
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  function go(next) {
    setPage(next);
    setDrawer(false);
    setPopup(null);
    setQuery('');
    setSaved(false);
    setError('');
  }
  const readAll = () => apply(() => adminApi.readAll());
  function openNotice(n) {
    if (!n.read) apply(() => adminApi.readNotification(n.id));
    go(n.page);
  }
  const visiblePosts = posts.filter(
    (p) => (filter === 'all' || p.status === filter) && p.title.toLowerCase().includes(query.toLowerCase()),
  );
  const selected = visiblePosts.find((p) => p.id === postId) || visiblePosts[0] || null;
  const resource = resources.find((r) => r.id === resourceId) || resources[0];
  async function moderate(status) {
    if (status === 'rejected' && !note.trim()) {
      setError('Vui lòng nhập ghi chú trước khi từ chối bài viết.');
      return;
    }
    if (!selected || !await apply(() => adminApi.moderatePost(selected.id, status, note))) return;
    try {
      localStorage.setItem('saf_post_approved_event', JSON.stringify({
        id: selected.id,
        title: selected.title,
        status,
        timestamp: Date.now(),
      }));
    } catch {}
    setError('');
    setNote('');
  }
  if (!logged) return null;
  if (!data || !profile || !settings) return <div className="sa-app" role="status">{apiError || 'Đang tải dữ liệu quản trị...'}</div>;
  return (
    <div className={`sa-app ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <header className="sa-header">
        <div className="admin-brand-group">
        <button
          type="button"
          className="icon-button admin-sidebar-toggle"
          aria-label={sidebarCollapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
          title={sidebarCollapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
          aria-controls="admin-sidebar"
          aria-expanded={!sidebarCollapsed}
          onClick={() => setSidebarCollapsed(value => !value)}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={21}/> : <PanelLeftClose size={21}/>}
        </button>
        <button
          type="button"
          className="icon-button hamburger"
          aria-label={drawer ? 'Đóng menu' : 'Mở menu'}
          aria-controls="admin-sidebar"
          aria-expanded={drawer}
          onClick={() => setDrawer(!drawer)}
        >
          {drawer ? <X /> : <Menu />}
        </button>
        <div className="brand">
          <img
            className="brand-logo"
            src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQBfmPGGctUJC7tpXgXlQ6iwHZcMPl3P36XeEMkVF03Y1rImK6lQuvULJuS&amp;s=10"
            alt="Logo Đại học Duy Tân"
          />
          <div>
            <strong>Đại học Duy Tân</strong>
            <span>Quản trị diễn đàn học thuật</span>
          </div>
        </div>
        </div>
        <div className="header-right" ref={popupRef}>
          <span className="environment">
            <span /> Hệ thống đang hoạt động
          </span>
          <div className="popup-anchor">
            <button
              className={`icon-button bell-button ${popup === 'notifications' ? 'selected' : ''}`}
              aria-label="Thông báo"
              aria-expanded={popup === 'notifications'}
              onClick={() =>
                setPopup(popup === 'notifications' ? null : 'notifications')
              }
            >
              <Bell size={21} />
              {unread > 0 && <i className="unread-dot" />}
            </button>
            {popup === 'notifications' && (
              <div className="popover notice-popover">
                <div className="popover-heading">
                  <strong>
                    Thông báo <span className="count">{unread}</span>
                  </strong>
                  <button className="text-button" onClick={readAll}>
                    Đánh dấu đã đọc
                  </button>
                </div>
                {notices.length ? (
                  notices.slice(0, 4).map((n) => (
                    <button
                      className={`notice-row ${!n.read ? 'unread' : ''}`}
                      key={n.id}
                      onClick={() => openNotice(n)}
                    >
                      <span className="soft-icon">
                        <Bell size={18} />
                      </span>
                      <span>
                        <strong>{n.title}</strong>
                        <small>{n.time}</small>
                      </span>
                      {!n.read && <i className="dot" />}
                    </button>
                  ))
                ) : (
                  <Empty text="Bạn đã xem hết thông báo." />
                )}
                <button
                  className="popover-footer"
                  onClick={() => go('notifications')}
                >
                  Xem tất cả thông báo <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
          <div className="header-divider" />
          <div className="popup-anchor">
            <button
              className="account-button"
              aria-expanded={popup === 'account'}
              onClick={() => setPopup(popup === 'account' ? null : 'account')}
            >
              <span className="avatar">MA</span>
              <span className="account-label">
                <strong>{profile.name}</strong>
                <small>Quản trị viên</small>
              </span>
              <ChevronDown size={15} />
            </button>
            {popup === 'account' && (
              <div className="popover account-popover">
                <div className="account-summary">
                  <span className="avatar">MA</span>
                  <div>
                    <strong>{profile.name}</strong>
                    <small>Quản trị viên</small>
                  </div>
                </div>
                <button onClick={() => go('profile')}>
                  <User size={17} />
                  Hồ sơ cá nhân
                </button>
                <button onClick={() => go('settings')}>
                  <Settings size={17} />
                  Cài đặt hệ thống
                </button>
                <button
                  className="danger"
                  onClick={async () => {
                    try { await adminApi.logout(); } catch {}
                    window.sessionStorage.removeItem('saf-admin-token');
                    window.sessionStorage.removeItem('saf-auth-role');
                    setLogged(false);
                    setPopup(null);
                  }}
                >
                  <LogOut size={17} />
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      {drawer && (
        <button
          className="drawer-overlay"
          aria-label="Đóng menu"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside id="admin-sidebar" className={`sa-sidebar ${drawer ? 'open' : ''}`}>
        <nav aria-label="Điều hướng quản trị">
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              title={label}
              aria-label={label}
              aria-current={page === id ? 'page' : undefined}
              className={page === id ? 'active' : ''}
              onClick={() => go(id)}
            >
              <Icon size={20} />
              <span className="admin-nav-label">{label}</span>
              {id === 'reports' && reports.length > 0 && (
                <span className="nav-count">{reports.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-version">
            <span className="dot" /><span className="admin-version-label">Phiên bản 2.0</span>
          </div>
        </div>
      </aside>
      <div className="sa-workspace">
        <main>
          {apiError && <p role="alert" className="error">{apiError}</p>}
          {page === 'overview' && (
            <TongQuan reports={reports} posts={posts} metrics={data.metrics} activity={data.activity} go={go} />
          )}
          {page === 'users' && (
            <NguoiDung
              userTab={userTab}
              setUserTab={setUserTab}
              query={query}
              setQuery={setQuery}
              users={data.users}
              onToggleActive={(id, value) => apply(() => adminApi.setUserActive(id, value))}
              onCreateLecturer={(lecturer) => apply(() => adminApi.createLecturer(lecturer))}
              onUpdateUser={(id, user) => apply(() => adminApi.updateUser(id, user))}
              onDeleteUser={(id) => apply(() => adminApi.deleteUser(id))}
            />
          )}
          {page === 'subjects' && (
            <MonHoc onSaved={() => apply(() => adminApi.bootstrap())} subjects={subjects} lecturers={data.users.filter(user => user.role === 'lecturer')} go={go} setSubjectFilter={setSubjectFilter} />
          )}
          {page === 'posts' && (
            <BaiViet
              posts={posts}
              query={query}
              setQuery={setQuery}
              filter={filter}
              setFilter={setFilter}
              postId={postId}
              setPostId={setPostId}
              note={note}
              setNote={setNote}
              error={error}
              setError={setError}
              selected={selected}
              moderate={moderate}
            />
          )}
          {page === 'resources' && (
            <TaiLieu
              resources={resources}
              subjects={subjects}
              query={query}
              setQuery={setQuery}
              subjectFilter={subjectFilter}
              setSubjectFilter={setSubjectFilter}
              resourceId={resourceId}
              setResourceId={setResourceId}
              onToggleHidden={(id, value) => apply(() => adminApi.setDocumentHidden(id, value))}
              onDelete={(id) => apply(async () => {
                await deleteResourceDocument(id);
                return adminApi.bootstrap();
              })}
              resource={resource}
            />
          )}
          {page === 'reports' && (
            <BaoCao
              reports={reports}
              onResolve={(id, action) => apply(() => adminApi.resolveReport(id, action))}
            />
          )}
          {page === 'notifications' && (
            <ThongBao
              unread={unread}
              unreadOnly={unreadOnly}
              setUnreadOnly={setUnreadOnly}
              notices={notices}
              onDeleteRead={() => apply(() => adminApi.deleteRead())}
              onDelete={(id) => apply(() => adminApi.deleteNotification(id))}
              readAll={readAll}
              openNotice={openNotice}
            />
          )}
          {page === 'profile' && (
            <HoSoCaNhan
              profile={profile}
              setProfile={setProfile}
              saved={saved}
              setSaved={setSaved}
              onSave={async () => {
                if (await apply(() => adminApi.saveProfile(profile))) setSaved(true);
              }}
            />
          )}
          {page === 'settings' && (
            <CaiDatHeThong
              settings={settings}
              setSettings={setSettings}
              threshold={threshold}
              setThreshold={setThreshold}
              saved={saved}
              setSaved={setSaved}
              onSave={async () => {
                if (await apply(() => adminApi.saveSettings({ ...settings, threshold }))) setSaved(true);
              }}
            />
          )}
        </main>
        <footer>
          © 2026 Đại học Duy Tân <span>·</span> Smart Academic Forum{' '}
          <span>·</span> Giao diện quản trị v2.0
        </footer>
      </div>
    </div>
  );
}
