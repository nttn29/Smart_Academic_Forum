import React from 'react';
import { Plus, Search } from 'lucide-react';

export default function GroupFilterBar({
  groupCount,
  groupFilter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onSearchSubmit,
  onRequireLogin,
  onCreateGroup
}) {
  const handleProtectedFilter = (filter) => {
    if (onRequireLogin()) onFilterChange(filter);
  };

  return (
    <>
      <form onSubmit={(event) => { event.preventDefault(); onSearchSubmit(); }} className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo tên nhóm, mã môn (#CS311)..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <button type="submit" className="shrink-0 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors">Tìm kiếm</button>
      </form>

      <div className="flex flex-wrap items-center gap-2 pb-1">
        <button
          type="button"
          onClick={onCreateGroup}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#a50d26]"
        >
          <Plus size={14} /> Tạo nhóm học tập
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            groupFilter === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả ({groupCount})
        </button>
        <button
          type="button"
          onClick={() => handleProtectedFilter('manage')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            groupFilter === 'manage'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tôi quản lý
        </button>
        <button
          type="button"
          onClick={() => handleProtectedFilter('joined')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            groupFilter === 'joined'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tôi tham gia
        </button>
      </div>
    </>
  );
}
