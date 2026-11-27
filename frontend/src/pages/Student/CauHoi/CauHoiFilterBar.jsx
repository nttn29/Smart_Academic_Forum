import React from 'react';
import { CheckCircle2 } from 'lucide-react';

const filters = [
  {
    value: 'all',
    label: 'Tất cả',
    activeClass: 'bg-blue-600 text-white shadow-sm'
  },
  {
    value: 'verified',
    label: 'Đã có Verified Answer',
    activeClass: 'bg-emerald-700 text-white shadow-sm',
    inactiveClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100',
    showIcon: true
  },
  {
    value: 'pending',
    label: 'Chưa duyệt',
    activeClass: 'bg-amber-600 text-white shadow-sm'
  },
  {
    value: 'closed',
    label: 'Đã đóng / Hoàn thành',
    activeClass: 'bg-slate-800 text-white shadow-sm'
  }
];

export default function CauHoiFilterBar({
  statusFilter,
  onStatusFilterChange,
  totalQuestions
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 pb-1">
      {filters.map((filter) => (
        <button
          key={filter.value}
          type="button"
          onClick={() => onStatusFilterChange(filter.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
            statusFilter === filter.value
              ? filter.activeClass
              : filter.inactiveClass || 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {filter.showIcon && <CheckCircle2 size={13} />}
          <span>
            {filter.label}
            {filter.value === 'all' ? ` (${totalQuestions})` : ''}
          </span>
        </button>
      ))}
    </div>
  );
}
