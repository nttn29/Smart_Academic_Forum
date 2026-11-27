import React from 'react';
import { Search, Users } from 'lucide-react';

export default function BanBeFilterBar({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  classmatesCount,
  requestsCount
}) {
  return (
    <>
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200/80 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#0F2942] flex items-center gap-2">
              <Users size={20} className="text-blue-600" />
              <span>Mạng Lưới Học Thuật & Bạn Cùng Tiến (Academic Network)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tìm kiếm bạn bè cùng lớp, kết nối sinh viên cùng chuyên ngành và trao đổi trực tiếp với giảng viên.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo tên bạn học, khoa đào tạo hoặc môn học chung..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pb-1">
        <button
          type="button"
          onClick={() => onTabChange('classmates')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'classmates'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Bạn cùng lớp / Cùng ngành ({classmatesCount})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('requests')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'requests'
              ? 'bg-[#C8102E] text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <span>Lời mời kết nối</span>
          {requestsCount > 0 && (
            <span className="w-4 h-4 bg-red-600 text-white rounded-full text-[10px] flex items-center justify-center font-bold">
              {requestsCount}
            </span>
          )}
        </button>
      </div>
    </>
  );
}
