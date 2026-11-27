import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { carouselSlides } from '../Data/heroBannerData';
import HeroSlideCard from './HeroSlideCard';

export default function HeroCarousel({ isPaused }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [displayedSlide, setDisplayedSlide] = useState(carouselSlides[0]);
  const [isDescriptionVisible, setIsDescriptionVisible] = useState(true);
  const activeSlideRef = useRef(0);
  const previousActiveIndexRef = useRef(activeIndex);

  const goToSlide = (index) => {
    activeSlideRef.current = index;
    setActiveIndex(index);
  };

  const getCardStyle = (index) => {
    const total = carouselSlides.length;
    const previousIndex = (activeIndex - 1 + total) % total;
    const nextIndex = (activeIndex + 1) % total;

    if (index === activeIndex) {
      return {
        zIndex: 30,
        transform: 'translate(-50%, -50%) scale(1)',
        opacity: 1,
        filter: 'blur(0px) brightness(1)',
        pointerEvents: 'auto'
      };
    }

    if (index === previousIndex || index === nextIndex) {
      return {
        zIndex: 20,
        transform: `translate(calc(-50% ${index === previousIndex ? '- 18%' : '+ 18%'}), -50%) scale(0.86)`,
        opacity: 0.45,
        filter: 'blur(2px) brightness(0.55)',
        pointerEvents: 'auto',
        cursor: 'pointer'
      };
    }

    return {
      zIndex: 10,
      transform: 'translate(-50%, -50%) scale(0.75)',
      opacity: 0,
      filter: 'blur(4px)',
      pointerEvents: 'none'
    };
  };

  useEffect(() => {
    if (isPaused) return undefined;

    const intervalId = window.setInterval(() => {
      goToSlide((activeSlideRef.current + 1) % carouselSlides.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [isPaused]);

  useEffect(() => {
    if (previousActiveIndexRef.current === activeIndex) return undefined;

    previousActiveIndexRef.current = activeIndex;
    setIsDescriptionVisible(false);

    let animationFrameId;
    const timeoutId = window.setTimeout(() => {
      setDisplayedSlide(carouselSlides[activeIndex]);
      animationFrameId = window.requestAnimationFrame(() => setIsDescriptionVisible(true));
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId);
    };
  }, [activeIndex]);

  return (
    <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-center">
      <div className="relative text-left lg:col-span-5 lg:pr-2 xl:pr-4">
        {/* 1. Quầng sáng xanh sapphire (#3B82F6 / #60A5FA) lan tỏa rộng: giúp toàn bộ khu vực cột trái bừng sáng nhẹ và rõ nét */}
        <div
          className="pointer-events-none absolute -top-16 -left-12 sm:-left-20 lg:-left-24 z-0 h-[340px] w-[340px] sm:h-[420px] sm:w-[420px] lg:h-[480px] lg:w-[480px] rounded-full blur-[115px] sm:blur-[135px] lg:blur-[145px] select-none"
          style={{
            background:
              'radial-gradient(circle at 45% 45%, rgba(96, 165, 250, 0.28) 0%, rgba(59, 130, 246, 0.23) 40%, rgba(37, 99, 235, 0.16) 65%, transparent 75%)',
            transform: 'translate3d(0, 0, 0)',
          }}
          aria-hidden="true"
        />

        {/* 2. Đốm sáng đỏ tím dưới chân tiêu đề: nằm ngay sau cụm từ 'tạo Tri thức' */}
        <div
          className="pointer-events-none absolute top-10 left-32 sm:left-44 lg:left-52 z-0 h-[240px] w-[240px] sm:h-[300px] sm:w-[300px] rounded-full blur-[95px] sm:blur-[115px] select-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(225, 29, 72, 0.18) 0%, rgba(220, 38, 38, 0.13) 45%, transparent 70%)',
            transform: 'translate3d(0, 0, 0)',
          }}
          aria-hidden="true"
        />

        <h1
          aria-live="polite"
          className={`relative z-10 mb-2.5 max-w-[460px] break-words text-2xl font-black leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] transition-opacity duration-300 ease-in-out sm:text-3xl lg:text-[32px] ${
            isDescriptionVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {displayedSlide.title}
        </h1>
        <p
          aria-live="polite"
          className={`relative z-10 max-w-[460px] text-xs leading-relaxed text-slate-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)] transition-opacity duration-300 ease-in-out sm:text-sm lg:text-[14px] ${
            isDescriptionVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {displayedSlide.description}
        </p>
      </div>

      <div className="w-full lg:col-span-7 lg:pl-2 xl:pl-4">
        <div className="relative w-full h-[230px] sm:h-[245px] lg:h-[260px] flex items-center justify-center select-none overflow-visible">
          <div
            className="relative h-full w-full"
            role="region"
            aria-roledescription="carousel"
            aria-label="Giới thiệu Đại học Duy Tân"
          >
            {carouselSlides.map((slide, index) => (
              <HeroSlideCard
                key={slide.id}
                slide={slide}
                index={index}
                isActive={index === activeIndex}
                style={getCardStyle(index)}
                onSelect={() => goToSlide(index)}
              />
            ))}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              goToSlide((activeIndex - 1 + carouselSlides.length) % carouselSlides.length)
            }
            aria-label="Chuyển đến thẻ trước"
            className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
          >
            <ChevronLeft size={14} />
          </button>
          <div className="flex items-center gap-1.5" aria-label="Chọn thẻ">
            {carouselSlides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goToSlide(index)}
                aria-label={`Chuyển đến thẻ ${index + 1}: ${slide.title}`}
                aria-current={activeIndex === index ? 'true' : undefined}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  activeIndex === index ? 'w-5 bg-red-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => goToSlide((activeIndex + 1) % carouselSlides.length)}
            aria-label="Chuyển đến thẻ tiếp theo"
            className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
