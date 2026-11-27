import React from 'react';
import { BookMarked, BookOpen, ChevronRight, Compass, HelpCircle, LayoutDashboard, MessageSquare, Users } from 'lucide-react';

import { navMenuItems } from '../Data/forumData';

function NavigationIcon({ iconName }) {
  const icons = {
    LayoutDashboard: <LayoutDashboard size={18} />,
    BookOpen: <BookOpen size={18} />,
    BookMarked: <BookMarked size={18} />,
    HelpCircle: <HelpCircle size={18} />,
    MessageSquare: <MessageSquare size={18} />,
    Users: <Users size={18} />
  };

  return icons[iconName] || <Compass size={18} />;
}

export default function StudentNavigationMenu({ activeTab, setActiveTab, directUnreadCount = 0 }) {
  const visibleItems = navMenuItems.filter(
    (item) => !['friends', 'events'].includes(item.id)
  );

  return (
    <div className="hidden lg:block bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200/80 shadow-sm text-left">
      <nav className="space-y-1">
        {visibleItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-label={item.id === 'chat' && directUnreadCount > 0 ? `${item.label}, ${directUnreadCount} tin nhắn chưa đọc` : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F2942]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className={isActive ? 'text-white' : 'text-slate-500'}>
                  <NavigationIcon iconName={item.icon} />
                </span>
                <span>{item.label}</span>
              </span>
              {item.id === 'chat' && directUnreadCount > 0
                ? <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-extrabold text-red-600" aria-hidden="true">{directUnreadCount > 99 ? '99+' : directUnreadCount}</span>
                : <ChevronRight size={14} className={isActive ? 'text-white opacity-80' : 'text-slate-400'} />}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
