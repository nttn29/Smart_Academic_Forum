import React from 'react';
import { MessageSquare, Users } from 'lucide-react';

export default function GroupCard({ group, isAuthenticated, onSelect }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between">
      <div className="h-28 relative overflow-hidden bg-slate-800">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900 to-blue-800" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute top-2.5 left-2.5 bg-[#C8102E] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
          #{group.code}
        </div>
        <div className="absolute bottom-2 left-3 right-3 text-white">
          <h4 className="font-bold text-sm leading-tight truncate">{group.name}</h4>
          <p className="text-[10px] text-slate-300">{group.faculty}</p>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <p className="text-xs text-slate-600 line-clamp-2 mb-3">{group.description}</p>
        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-500">
            <Users size={14} className="text-blue-600" />
            <span>{group.membersCount} thành viên</span>
          </div>
          {isAuthenticated && (
            <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded">
              {group.role === 'OWNER' ? 'Trưởng nhóm' : group.role ? 'Thành viên' : 'Chưa tham gia'}
            </span>
          )}
        </div>
      </div>

      <div className="p-3 bg-slate-50 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onSelect(group)}
          className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
        >
          <MessageSquare size={14} />
          <span>Vào không gian nhóm</span>
        </button>
      </div>
    </div>
  );
}
