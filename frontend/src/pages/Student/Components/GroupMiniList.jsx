import React from 'react';
import { Users } from 'lucide-react';


export default function GroupMiniList({
  groups = [],
  isAuthenticated,
  onSelectGroup,
  setActiveTab
}) {
  return (
    <div className="hidden lg:block bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-sm text-left">
      <div className="flex items-center justify-between px-1 mb-2">
        <div className="flex items-center gap-1.5">
          <Users size={15} className="text-blue-600" />
          <span className="text-xs font-bold text-[#0F2942]">
            {isAuthenticated ? 'Nhóm học tập của tôi' : 'Nhóm học tập'}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {groups.filter((group) => group.role).slice(0, 4).map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => onSelectGroup && onSelectGroup(group)}
            className="w-full p-2 text-left rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all cursor-pointer flex items-center justify-between group"
          >
            <span className="min-w-0 flex-1 pr-2">
              <span className="block text-xs font-semibold text-slate-800 group-hover:text-blue-600 truncate">
                {group.name}
              </span>
              <span className="block text-[10px] text-slate-400">
                #{group.code} • {group.membersCount} thành viên
              </span>
            </span>
            {isAuthenticated && (
              <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium shrink-0">
                {group.role === 'OWNER' ? 'Trưởng nhóm' : 'Thành viên'}
              </span>
            )}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setActiveTab('groups')}
        className="w-full mt-2 pt-2 border-t border-slate-100 text-center text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer"
      >
        Xem tất cả nhóm ({groups.length})
      </button>
    </div>
  );
}
