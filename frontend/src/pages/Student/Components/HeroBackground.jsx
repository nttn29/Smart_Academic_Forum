import React from 'react';

/**
 * HeroBackground - Nền Hero Dark Navy cao cấp kết hợp Ghost Image Campus DTU
 * 
 * Thông số kỹ thuật:
 * - Background Image: Hình ảnh tòa nhà Đại học Duy Tân (/dtu-building.png) phủ kín Hero, object-cover.
 * - Color Overlay & Fade Out:
 *   + Gradient ngang: Phủ tối rất đậm bên trái (opacity 92% - 96%) để chữ trắng tương phản sắc nét.
 *     Bên phải giảm độ phủ xuống 50% - 62% để lộ rõ kiến trúc tòa nhà phía sau các thẻ.
 *   + Gradient dọc: Mép trên giáp Header và mép đáy chuyển màu dần về nền tối hoàn toàn (#070F1E),
 *     giúp bức ảnh tan biến liền mạch vào giao diện không có đường cắt cứng.
 * - Mesh Light Orbs: Quầng xanh điện #3B82F6 (24%), quầng đỏ crimson #DC2626 (22%),
 *   đốm sáng mờ sau cụm tiêu đề, và quầng xanh dịu ở đáy.
 * - Chân Vignette: Phủ tối dần về #020617 (opacity 80%).
 */
export default function HeroBackground({
  className = '',
  style = {},
  backgroundImage = '/dtu-building-hd.jpg',
  children,
}) {
  return (
    <div
      className={`relative w-full overflow-hidden bg-[#0F1E36] ${className}`}
      style={{
        background: 'linear-gradient(135deg, #0F1E36 0%, #162846 100%)',
        ...style,
      }}
      aria-hidden="true"
    >
      {/* 1. Lớp hình ảnh campus / tòa nhà DTU HD làm ghost image toàn cảnh (nâng opacity 55%-65% thấy rõ kiến trúc) */}
      {backgroundImage && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={backgroundImage}
            alt="DTU Campus Building Background"
            className="h-full w-full object-cover object-right lg:object-center opacity-55 sm:opacity-65 filter brightness-95 contrast-105 transition-opacity duration-700"
            onError={(e) => {
              // Fallback nếu ảnh nội bộ chưa tải được
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/dtu-building.png';
            }}
          />
        </div>
      )}

      {/* 2. Lớp Color Overlay ngang: Giảm bớt độ đặc (trái 82%-88%, phải 38%-52%) để ảnh sáng rõ hơn */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'linear-gradient(to right, rgba(15, 30, 54, 0.88) 0%, rgba(15, 30, 54, 0.82) 42%, rgba(15, 30, 54, 0.52) 72%, rgba(15, 30, 54, 0.38) 100%)',
        }}
      />

      {/* 3. Lớp Color Overlay dọc: Mép trên giáp Header & mép dưới đáy tan biến vào #0F1E36 */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15, 30, 54, 0.75) 0%, rgba(15, 30, 54, 0.15) 20%, rgba(15, 30, 54, 0.08) 60%, rgba(15, 30, 54, 0.65) 85%, #0F1E36 100%)',
        }}
      />

      {/* 4. Quầng xanh điện #3B82F6 lớn ở phía trên bên phải (độ trong suốt ~26%) */}
      <div
        className="pointer-events-none absolute -top-28 -right-28 h-[520px] w-[520px] rounded-full sm:h-[640px] sm:w-[640px] lg:h-[780px] lg:w-[780px] blur-[110px] sm:blur-[130px] lg:blur-[150px]"
        style={{
          background:
            'radial-gradient(circle, rgba(59, 130, 246, 0.26) 0%, rgba(59, 130, 246, 0.10) 45%, transparent 70%)',
          transform: 'translate3d(0, 0, 0)',
        }}
      />

      {/* 5. Quầng đỏ crimson #DC2626 ở phía dưới bên phải (độ trong suốt ~22%) */}
      <div
        className="pointer-events-none absolute -bottom-24 right-2 h-[440px] w-[440px] rounded-full sm:h-[540px] sm:w-[540px] lg:h-[680px] lg:w-[680px] blur-[105px] sm:blur-[125px] lg:blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(220, 38, 38, 0.22) 0%, rgba(220, 38, 38, 0.06) 45%, transparent 70%)',
          transform: 'translate3d(0, 0, 0)',
        }}
      />

      {/* 6. Đốm sáng xanh dương trên cùng bên trái: hắt sáng nhẹ lên đầu dòng 'Đại học Duy Tân' */}
      <div
        className="pointer-events-none absolute top-[20%] left-[2%] sm:left-[4%] -translate-y-1/2 h-[320px] w-[320px] sm:h-[380px] sm:w-[380px] rounded-full blur-[115px] sm:blur-[135px]"
        style={{
          background:
            'radial-gradient(circle at 45% 45%, rgba(96, 165, 250, 0.26) 0%, rgba(59, 130, 246, 0.20) 40%, rgba(37, 99, 235, 0.14) 65%, transparent 75%)',
          transform: 'translate3d(0, 0, 0)',
        }}
      />

      {/* 7. Đốm sáng đỏ tím dưới chân tiêu đề (sau cụm từ 'tạo Tri thức') */}
      <div
        className="pointer-events-none absolute top-[38%] left-[16%] sm:left-[20%] -translate-y-1/2 h-[260px] w-[260px] sm:h-[320px] sm:w-[320px] rounded-full blur-[95px] sm:blur-[115px]"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(225, 29, 72, 0.18) 0%, rgba(220, 38, 38, 0.12) 45%, transparent 70%)',
          transform: 'translate3d(0, 0, 0)',
        }}
      />

      {/* 8. Ánh xanh dịu ở giữa phía dưới để tạo chiều sâu trường ảnh */}
      <div
        className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 h-[280px] w-[460px] rounded-full sm:w-[620px] lg:w-[780px] blur-[100px] sm:blur-[120px]"
        style={{
          background: 'radial-gradient(ellipse, rgba(59, 130, 246, 0.15) 0%, transparent 70%)',
          transform: 'translate3d(0, 0, 0)',
        }}
      />

      {/* 9. Phủ vignette ở chân Hero, chuyển từ trong suốt sang #020617 dịu nhẹ */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 sm:h-48 lg:h-56"
        style={{
          background:
            'linear-gradient(to bottom, rgba(15, 30, 54, 0) 0%, rgba(15, 30, 54, 0.35) 50%, rgba(2, 6, 23, 0.70) 100%)',
        }}
      />

      {/* Render children nội dung (Tiêu đề + Carousel) */}
      {children}
    </div>
  );
}
