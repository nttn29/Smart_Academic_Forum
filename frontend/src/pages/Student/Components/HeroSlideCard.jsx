import React from 'react';

export default function HeroSlideCard({ slide, index, isActive, style, onSelect }) {
  return (
    <article
      aria-label={`Thẻ ${index + 1}: ${slide.title}`}
      aria-roledescription="slide"
      className="absolute left-1/2 top-1/2 h-[calc(100%-1.5rem)] w-[86%] sm:w-[82%] lg:w-[80%] max-w-[560px] rounded-2xl overflow-hidden shadow-2xl border border-white/15 transition-all duration-500 ease-[cubic-bezier(0.25,0.8,0.25,1)] bg-gradient-to-br from-[#183a5c] via-[#0F2942] to-slate-950 text-left"
      style={style}
      onClick={() => {
        if (!isActive) onSelect();
      }}
    >
      <img
        src={slide.image}
        alt={slide.title}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 hover:scale-105"
        onError={(event) => {
          event.target.onerror = null;
          event.target.src =
            'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80';
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061426] via-[#061426]/35 to-black/10" />
      <span className="absolute left-2.5 top-2.5 rounded border border-white/20 bg-[#07182a]/90 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white shadow-lg backdrop-blur-sm">
        {slide.badge}
      </span>
      <div className="absolute inset-x-2 bottom-2 rounded-xl border border-white/20 bg-[#07182a]/85 p-2 sm:p-2.5 text-left shadow-2xl backdrop-blur-md">
        <h2 className="line-clamp-1 text-xs sm:text-sm font-black leading-snug text-white drop-shadow">
          {slide.title}
        </h2>
        <p className="mt-0.5 text-[9px] sm:text-[10px] leading-snug text-slate-200">
          {slide.cardSubtitle}
        </p>
      </div>
    </article>
  );
}
