import React from 'react';
import { Sparkles } from 'lucide-react';

export default function TagEditor({ tags, onTagsChange }) {
  const removeTag = (tagToRemove) => {
    onTagsChange(tags.filter((tag) => tag !== tagToRemove));
  };

  const addSuggestedTag = () => {
    const suggestedTag = '#KienThucDTU';
    if (!tags.includes(suggestedTag)) onTagsChange([...tags, suggestedTag]);
  };

  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5">
        <Sparkles size={14} className="text-amber-500" />
        <span className="font-bold text-slate-700">AI tự động gợi ý Hashtag môn học:</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className="text-xs bg-blue-50 text-blue-700 font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1"
          >
            <span>{tag}</span>
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="hover:text-red-600 cursor-pointer"
              aria-label={`Xóa thẻ ${tag}`}
            >
              ×
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={addSuggestedTag}
          className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full cursor-pointer"
        >
          + #KienThucDTU
        </button>
      </div>
    </div>
  );
}
