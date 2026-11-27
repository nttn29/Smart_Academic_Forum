import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  PenLine,
  Search,
  Upload,
  UserRound,
  X
} from 'lucide-react';
import { initialForName } from '../common/initialForName';

export default function LecturerShell({
  subjects = [],
  profileStats = {},
  children,
  navItems,
  page,
  navigate,
  profile,
  onProfile,
  onLogout,
  onUpload,
  onGuide,
  onSubject,
  menuOpen,
  setMenuOpen,
  search,
  setSearch,
  searchOpen,
  setSearchOpen,
  searchResults,
  onSearchResult,
  notifOpen,
  setNotifOpen,
  noticeList,
  setNoticeList,
  onNotification,
  onAllNotifications
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const unread = noticeList.filter((item) => item.unread).length;

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, []);

  const activeNavLabel =
    navItems.find((item) => item.id === page)?.label || 'Tổng quan';

  return (
    <>
      <a className="gv-skip-link" href="#lecturer-content">
        Đến nội dung chính
      </a>

      <header className="gv-header">
        <div className="gv-header-inner">
          <button
            type="button"
            className="gv-mobile-toggle"
            aria-label="Mở danh mục"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={20} />
          </button>

          <button
            type="button"
            className="gv-brand"
            onClick={() => navigate('overview')}
            aria-label="DTU Academic Forum - Trang chủ giảng viên"
          >
            <img src="/dtu-forum-logo.png" alt="Logo DTU Academic Forum" />
            <span>
              <strong>
                DTU Academic Forum <i>SAF</i>
              </strong>
              <small>Không gian Giảng viên · Đại học Duy Tân</small>
            </span>
          </button>

          <div className="gv-search">
            <label>
              <Search size={17} />
              <input
                aria-label="Tìm kiếm học thuật"
                value={search}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Tìm kiếm câu hỏi, sinh viên, tài liệu..."
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => setSearch('')}
                >
                  <X size={15} />
                </button>
              )}
            </label>

            {searchOpen && (
              <>
                <button
                  type="button"
                  className="popover-dismiss"
                  aria-label="Đóng tìm kiếm"
                  onClick={() => setSearchOpen(false)}
                />
                <div className="search-popover">
                  <div className="popover-heading">
                    <b>{search ? 'Kết quả tìm kiếm' : 'Khám phá theo môn học'}</b>
                  </div>
                  {search ? (
                    searchResults.length ? (
                      searchResults.map((result, index) => {
                        const Icon = result.icon;
                        return (
                          <button
                            type="button"
                            className="search-result"
                            key={index}
                            onClick={() => {
                              onSearchResult(result);
                              setSearchOpen(false);
                            }}
                          >
                            <span>
                              <Icon size={16} />
                            </span>
                            <b>
                              {result.title}
                              <small>{result.type}</small>
                            </b>
                            <ChevronRight size={15} />
                          </button>
                        );
                      })
                    ) : (
                      <p className="popover-empty">Không tìm thấy kết quả phù hợp.</p>
                    )
                  ) : subjects.length ? (
                    subjects.map((subject) => (
                      <button
                        type="button"
                        className="recent-search"
                        key={subject.name}
                        onClick={() => {
                          onSubject(subject.code);
                          setSearchOpen(false);
                        }}
                      >
                        {subject.name}
                        <span>Mã môn: {subject.code}</span>
                      </button>
                    ))
                  ) : (
                    <p className="popover-empty">Chưa có danh sách môn học.</p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="gv-header-actions">
            <a href="/" className="gv-student-link" title="Chuyển sang Bảng tin diễn đàn">
              <Home size={15} />
              <span>Diễn đàn</span>
            </a>

            <div className="gv-notifications">
              <button
                type="button"
                className="gv-header-icon"
                aria-label={`Thông báo, ${unread} chưa đọc`}
                aria-expanded={notifOpen}
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setSearchOpen(false);
                }}
                title="Thông báo học thuật"
              >
                <Bell size={19} />
                {unread > 0 && <i>{unread}</i>}
              </button>

              {notifOpen && (
                <>
                  <button
                    type="button"
                    className="popover-dismiss"
                    aria-label="Đóng thông báo"
                    onClick={() => setNotifOpen(false)}
                  />
                  <section className="notification-popover">
                    <div className="notification-heading">
                      <div>
                        <h3>Thông báo học thuật</h3>
                        <span>{unread} thông báo chưa đọc</span>
                      </div>
                      {unread > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNoticeList((list) =>
                              list.map((item) => ({ ...item, unread: false }))
                            )
                          }
                        >
                          Đánh dấu đã đọc
                        </button>
                      )}
                    </div>

                    <div className="notification-list">
                      {noticeList.length > 0 ? (
                        noticeList.slice(0, 4).map((item) => (
                          <button
                            type="button"
                            className={`notification-item ${item.unread ? 'unread' : ''}`}
                            key={item.title}
                            onClick={() => onNotification(item)}
                          >
                            <span className={`notification-icon ${item.color}`}>
                              <MessageCircle size={16} />
                            </span>
                            <span className="notification-copy">
                              <b>{item.title}</b>
                              <small>{item.description}</small>
                              <time>{item.time}</time>
                            </span>
                            {item.unread && <i />}
                          </button>
                        ))
                      ) : (
                        <p className="popover-empty">Chưa có thông báo mới.</p>
                      )}
                    </div>

                    <button
                      type="button"
                      className="popover-all"
                      onClick={onAllNotifications}
                    >
                      Xem tất cả thông báo <ChevronRight size={14} />
                    </button>
                  </section>
                </>
              )}
            </div>

            <span className="gv-header-divider" />

            <div className="gv-account-menu" ref={profileMenuRef}>
              <button
                type="button"
                className="gv-header-profile"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <span className="gv-avatar">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={`Ảnh đại diện ${profile.name || 'Giảng viên'}`}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    initialForName(profile.name)
                  )}
                </span>
                <span>
                  <b>{profile.name || 'Giảng viên'}</b>
                  <small>Giảng viên{profile.code ? ` · ${profile.code}` : ''}</small>
                </span>
                <ChevronDown size={14} />
              </button>

              {profileMenuOpen && (
                <div className="gv-account-popover" role="menu">
                  <div className="gv-account-heading">
                    <b>{profile.name || 'Giảng viên'}</b>
                    <span>{profile.faculty || 'Đại học Duy Tân'}</span>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('questions');
                    }}
                  >
                    <MessageCircle size={16} />
                    <span>Câu hỏi &amp; Đóng góp của tôi</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onProfile();
                    }}
                  >
                    <UserRound size={16} />
                    <span>Hồ sơ giảng viên cá nhân</span>
                  </button>
                  <div className="gv-account-separator" />
                  <button
                    type="button"
                    className="gv-account-logout"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={16} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="gv-layout">
        {menuOpen && (
          <button
            type="button"
            className="gv-scrim"
            aria-label="Đóng danh mục"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <aside
          className={`gv-sidebar ${menuOpen ? 'is-open' : ''}`}
          aria-label="Danh mục giảng viên"
        >
          <div className="gv-profile-card gv-card">
            <button
              type="button"
              className="gv-mobile-close"
              aria-label="Đóng danh mục"
              onClick={() => setMenuOpen(false)}
            >
              <X size={18} />
            </button>

            <button type="button" className="gv-profile-summary" onClick={onProfile}>
              <span className="gv-avatar gv-avatar-large">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={`Ảnh đại diện ${profile.name || 'Giảng viên'}`}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  initialForName(profile.name)
                )}
                <i />
              </span>
              <span>
                <b>{profile.name || 'Giảng viên'}</b>
                <small>{profile.faculty || 'Đại học Duy Tân'}</small>
                <em>{profile.code}</em>
              </span>
            </button>

            <span className="gv-role">
              <GraduationCap size={14} />
              Giảng viên · Đã xác thực
            </span>

            <div className="gv-profile-stats">
              <div>
                <b>{profileStats.questions ?? '0'}</b>
                <small>Câu hỏi</small>
              </div>
              <div>
                <b>{profileStats.verified ?? '0'}</b>
                <small>Xác minh</small>
              </div>
              <div>
                <b>{profileStats.documents ?? '0'}</b>
                <small>Tài liệu</small>
              </div>
            </div>
          </div>

          <div className="gv-card gv-navigation">
            <p className="gv-sidebar-label">Không gian giảng viên</p>
            <nav>
              {navItems.map(({ id, label, icon: Icon, badge, unreadCount }) => (
                <button
                  type="button"
                  key={id}
                  aria-current={page === id ? 'page' : undefined}
                  aria-label={
                    unreadCount > 0
                      ? `${label}, ${unreadCount} tin nhắn chưa đọc`
                      : undefined
                  }
                  className={page === id ? 'active' : ''}
                  onClick={() => navigate(id)}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                  {unreadCount > 0 ? (
                    <b className="gv-unread-badge">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </b>
                  ) : badge ? (
                    <b>{badge}</b>
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="gv-card gv-subjects">
            <div className="gv-sidebar-heading">
              <BookOpen size={16} />
              <h2>Danh sách môn học</h2>
              <span>{subjects.length}</span>
            </div>
            <div className="gv-subjects-list">
              {subjects.length > 0 ? (
                subjects.map((subject, idx) => {
                  const dotColor =
                    subject.color && subject.color !== 'blue'
                      ? subject.color
                      : idx % 3 === 1
                        ? 'purple'
                        : idx % 3 === 2
                          ? 'green'
                          : 'blue';
                  return (
                    <button
                      type="button"
                      key={subject.code || subject.name}
                      onClick={() => onSubject(subject.code)}
                    >
                      <i className={dotColor} />
                      <span>{subject.name}</span>
                      <ChevronRight size={14} />
                    </button>
                  );
                })
              ) : (
                <p className="gv-subjects-empty">Chưa có môn học được phân công.</p>
              )}
            </div>
          </div>
        </aside>

        <div className="gv-main-column">
          <div className="gv-breadcrumb">
            <span>
              <GraduationCap size={16} />
              Không gian giảng viên
              <ChevronRight size={14} />
              <b>{activeNavLabel}</b>
            </span>
            <span className="gv-online">
              <i />
              Sẵn sàng hỗ trợ sinh viên
            </span>
          </div>
          {children}
        </div>
      </div>

      <footer className="gv-site-footer">
        <div className="gv-site-footer-inner">
          <div className="gv-footer-brand">
            <span className="gv-footer-badge">DTU</span>
            <div>
              <b>DTU Smart Academic Forum (SAF) – Không gian Giảng viên</b>
              <small>
                Đại học Duy Tân · Cơ sở 254 Nguyễn Văn Linh, Q. Thanh Khê, TP. Đà Nẵng
              </small>
            </div>
          </div>
          <div className="gv-footer-links">
            <span className="gv-footer-tag">C1SE.73 Capstone 1</span>
          </div>
        </div>
      </footer>

      <div className="gv-mobile-actions">
        <button type="button" onClick={onGuide}>
          <PenLine size={16} />
          Viết hướng dẫn
        </button>
        <button type="button" onClick={onUpload}>
          <Upload size={16} />
          Chia sẻ tài liệu
        </button>
      </div>
    </>
  );
}
