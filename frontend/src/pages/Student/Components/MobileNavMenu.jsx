import React from 'react';
import {
  BookOpen,
  BookMarked,
  ChevronRight,
  HelpCircle,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquare,
  UserCheck,
  Users,
  X
} from 'lucide-react';

import { navMenuItems } from '../Data/forumData';
import useHeaderMenu from './useHeaderMenu';

function NavigationIcon({ iconName }) {
  const icons = {
    LayoutDashboard: <LayoutDashboard size={17} />,
    BookOpen: <BookOpen size={17} />,
    BookMarked: <BookMarked size={17} />,
    HelpCircle: <HelpCircle size={17} />,
    UserCheck: <UserCheck size={17} />,
    MessageSquare: <MessageSquare size={17} />,
    Users: <Users size={17} />
  };

  return icons[iconName] || <Home size={17} />;
}

export default function MobileNavMenu({
  directUnreadCount = 0,
  activeTab,
  setActiveTab,
  activeMenu,
  onMenuActivate,
  onMenuDeactivate
}) {
  const { isOpen, menuRef, toggleMenu, closeMenu } = useHeaderMenu(
    'mobile',
    activeMenu,
    onMenuActivate,
    onMenuDeactivate
  );

  return (
    <div className="relative lg:hidden" ref={menuRef}>
      <button
        type="button"
        onClick={toggleMenu}
        className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
        title="Mở danh mục điều hướng"
        aria-label="Mở danh mục điều hướng"
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={19} /> : <Menu size={19} />}
      </button>

      {isOpen && (
        <div className="fixed left-3 right-3 top-[72px] z-[60] max-h-[calc(100dvh-88px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-150 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-[calc(100vh-88px)] sm:w-80">
          <nav className="space-y-1">
            {navMenuItems
              .filter((item) => !['friends', 'events'].includes(item.id))
              .map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.id === 'chat' && directUnreadCount > 0 ? `${item.label}, ${directUnreadCount} tin nhắn chưa đọc` : undefined}
                    onClick={() => {
                      setActiveTab(item.id);
                      closeMenu();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                      isActive ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <NavigationIcon iconName={item.icon} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'chat' && directUnreadCount > 0
                      ? <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-extrabold text-red-600" aria-hidden="true">{directUnreadCount > 99 ? '99+' : directUnreadCount}</span>
                      : <ChevronRight size={15} className={isActive ? 'text-white/80' : 'text-slate-400'} />}
                  </button>
                );
              })}
          </nav>
        </div>
      )}
    </div>
  );
}
