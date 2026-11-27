import React from 'react';

export default function CopilotPromptList({ prompts, onSelectPrompt }) {
  return (
    <div className="px-3 py-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
      <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">Gợi ý:</span>
      {prompts.map((prompt) => (
        <button
          key={prompt}
          type="button"
          onClick={() => onSelectPrompt(prompt)}
          className="text-[11px] bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
