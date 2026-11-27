import React from 'react';
import { BookOpen, Filter, Search, Upload } from 'lucide-react';
import CustomSelect from '../../../components/common/CustomSelect';

import { documentCategories } from '../Data/documentOptions';

export default function DocumentFilterBar({
  searchQuery,
  selectedCategory,
  selectedSubject = 'all',
  subjects = [],
  onSearchChange,
  onCategoryChange,
  onSubjectChange,
  onContribute,
  lecturerOnly = false,
  canUpload = false
}) {
  return (
    <div className="document-filter-header bg-white rounded-[14px] p-5 border border-slate-200/85 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <BookOpen size={20} className="text-blue-600" />
            <span>{lecturerOnly ? 'Kho tài liệu giảng viên' : 'Kho Tài Liệu Học Thuật DTU (Resource Hub)'}</span>
          </h2>
        </div>
        {canUpload && (
          <button
            type="button"
            onClick={onContribute}
            className="document-filter-contribute inline-flex shrink-0 items-center gap-1.5 rounded-[8px] bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 cursor-pointer"
          >
            <Upload size={13} />
            <span>Đóng góp tài liệu</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên tài liệu, môn học (#CS311, CMU-SE)..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-[8px] text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 transition-all"
          />
        </div>

        {onSubjectChange && (
          <CustomSelect
            ariaLabel="Lọc theo môn học"
            value={selectedSubject}
            onChange={(nextValue) => onSubjectChange(nextValue)}
            icon={<Filter size={13} />}
            size="sm"
            menuMinWidth={240}
            className="sm:w-[230px] shrink-0"
            options={[
              { value: 'all', label: 'Tất cả môn học' },
              ...subjects.map((subject) => ({
                value: subject.code,
                label: `${subject.code} — ${subject.title}`
              }))
            ]}
          />
        )}
      </div>

      <div className="document-filter-categories flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
        {documentCategories.map((category) => {
          const isSelected = selectedCategory === category.value;
          return (
            <button
              key={category.value}
              type="button"
              onClick={() => onCategoryChange(category.value)}
              className={`document-category-button ${isSelected ? 'is-selected' : ''} px-2.5 py-1 rounded-[7px] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer border ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                  : 'bg-slate-100 text-slate-600 border-slate-200/80 hover:bg-slate-200/80 hover:text-[#0F2942]'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
