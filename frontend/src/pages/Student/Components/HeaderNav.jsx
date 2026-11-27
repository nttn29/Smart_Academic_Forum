import React, { useCallback, useState } from 'react';
import { Bell } from 'lucide-react';

import MobileNavMenu from './MobileNavMenu';
import NotificationMenu from './NotificationMenu';
import SearchBar from './SearchBar';
import UserProfileMenu from './UserProfileMenu';

export default function HeaderNav({
  authRole,
  directUnreadCount,
  isAuthenticated,
  studentProfile,
  onProfileUpdate,
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  onOpenOcrModal,
  onRequireLogin,
  onLogout,
  posts,
  onOpenPostDetail
}) {
  const [activeMenu, setActiveMenu] = useState(null);

  const activateMenu = useCallback((menuId) => {
    setActiveMenu(menuId);
  }, []);

  const deactivateMenu = useCallback((menuId) => {
    setActiveMenu((currentMenu) => (currentMenu === menuId ? null : currentMenu));
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0F2942] text-white shadow-md border-b border-[#183a5c]">
      <div className="max-w-[1440px] mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <div
          className="flex items-center gap-3 shrink-0 cursor-pointer"
          onClick={() => setActiveTab('feed')}
        >
          <img
            src="/dtu-forum-logo.png"
            alt="Logo DTU Academic Forum"
            className="w-10 h-10 rounded-xl bg-white object-contain shadow-sm border border-white/80"
          />
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-wide text-white">
                DTU Academic Forum
              </span>
              <span className="text-[10px] bg-[#C8102E] text-white font-semibold px-1.5 py-0.5 rounded tracking-wider uppercase">
                SAF
              </span>
            </div>
            <p className="text-xs text-slate-300 font-normal">
              Diễn đàn học tập Đại học Duy Tân
            </p>
          </div>
        </div>

        <div className="flex-1 min-w-0 max-w-xl mx-0 sm:mx-4">
          <SearchBar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onOpenOcrModal={onOpenOcrModal}
            setActiveTab={setActiveTab}
          />
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <MobileNavMenu
            directUnreadCount={directUnreadCount}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            activeMenu={activeMenu}
            onMenuActivate={activateMenu}
            onMenuDeactivate={deactivateMenu}
          />

          {isAuthenticated ? (
            <>
              <NotificationMenu
                authRole={authRole}
                activeMenu={activeMenu}
                onMenuActivate={activateMenu}
                onMenuDeactivate={deactivateMenu}
                posts={posts}
                onOpenPostDetail={onOpenPostDetail}
              />
              <div className="h-6 w-px bg-slate-700 mx-1 hidden sm:block" />
              <UserProfileMenu
                authRole={authRole}
                activeMenu={activeMenu}
                onMenuActivate={activateMenu}
                onMenuDeactivate={deactivateMenu}
                setActiveTab={setActiveTab}
                onLogout={onLogout}
                studentProfile={studentProfile}
                onProfileUpdate={onProfileUpdate}
              />
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onRequireLogin}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800"
                title="Đăng nhập để xem thông báo"
                aria-label="Đăng nhập để xem thông báo"
              >
                <Bell size={19} />
              </button>
              <button
                type="button"
                onClick={onRequireLogin}
                className="rounded-lg bg-[#C8102E] px-3 py-2 text-xs font-bold text-white hover:bg-[#a50d26]"
              >
                Đăng nhập
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
