import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import CustomSelect from '../../../components/common/CustomSelect';

const sortOptions = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'upvotes', label: 'Được bình chọn nhiều' },
  { value: 'comments', label: 'Nhiều bình luận' }
];

const filters = [
  { value: 'all', label: 'Tất cả', activeClass: 'bg-blue-600 text-white shadow-sm' },
  { value: 'question', label: 'Câu hỏi', activeClass: 'bg-[#C8102E] text-white shadow-sm' },
  { value: 'article', label: 'Bài viết', activeClass: 'bg-emerald-600 text-white shadow-sm' },
  {
    value: 'verified',
    label: 'Verified Answer',
    activeClass: 'bg-emerald-700 text-white shadow-sm',
    inactiveClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100',
    icon: true
  },
  { value: 'document', label: 'Tài liệu', activeClass: 'bg-blue-600 text-white shadow-sm' }
];

export default function BaiVietFilterBar({
  activeFilter,
  onFilterChange,
  sortBy,
  onSortChange,
  isAuthenticated = true,
  onRequireLogin
}) {
  const visibleFilters = isAuthenticated
    ? filters
    : filters.filter((filter) => filter.value !== 'verified');

  const handleFilterClick = (filterValue) => {
    if (!isAuthenticated && filterValue !== 'all') {
      onRequireLogin?.();
      return;
    }
    onFilterChange(filterValue);
  };

  const handleGuestSortInteract = (event) => {
    if (!isAuthenticated) {
      event.preventDefault();
      onRequireLogin?.();
    }
  };

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 pb-2">
        {visibleFilters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => handleFilterClick(filter.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
              activeFilter === filter.value
                ? filter.activeClass
                : filter.inactiveClass || 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {filter.icon && <CheckCircle2 size={13} />}
            <span>{filter.label}</span>
          </button>
        ))}
      </div>

      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <CustomSelect
          ariaLabel="Sắp xếp bài viết"
          value={sortBy}
          options={sortOptions}
          size="sm"
          variant="soft"
          pill
          menuMinWidth={200}
          className="flex-1 sm:w-[190px]"
          onBeforeOpen={(event) => {
            if (!isAuthenticated) {
              handleGuestSortInteract(event);
              return false;
            }
            return true;
          }}
          onChange={(nextValue) => {
            if (!isAuthenticated) {
              onRequireLogin?.();
              return;
            }
            onSortChange(nextValue);
          }}
        />
      </div>
    </div>
  );
}
