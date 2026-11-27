import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

import HeroCarousel from './HeroCarousel';
import HeroBackground from './HeroBackground';

export default function HeroBanner() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (isCollapsed) {
    return (
      <div className="w-full bg-[#0F1E36] text-white py-2 px-4 shadow-sm border-b border-slate-700/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-bold text-xs tracking-wider text-white uppercase">
            DTU Academic Forum
          </span>
          <span className="text-xs text-red-400 font-medium hidden sm:inline">
            • Kết nối kiến thức • Chia sẻ • Học tập
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="text-xs text-slate-300 hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
          title="Mở rộng banner"
        >
          <span>Mở rộng banner</span>
          <ChevronDown size={14} />
        </button>
      </div>
    );
  }

  return (
    <HeroBackground className="relative flex h-[385px] sm:h-[400px] lg:h-[415px] min-h-[380px] w-full flex-col text-white shadow-lg border-b border-slate-800/80 overflow-hidden">
      <div className="relative flex w-full max-w-[1440px] flex-1 items-center mx-auto px-6 sm:px-8 lg:px-12 xl:px-16 py-4 sm:py-5">
        <HeroCarousel isPaused={isCollapsed} />
      </div>

      <button
        type="button"
        onClick={() => setIsCollapsed(true)}
        className="absolute top-3 right-3 text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800/60 hover:bg-slate-800 transition-colors cursor-pointer z-20"
        title="Thu nhỏ banner"
      >
        <ChevronUp size={16} />
      </button>
    </HeroBackground>
  );
}
