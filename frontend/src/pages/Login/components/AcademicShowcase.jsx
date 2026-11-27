import React from 'react';
import DtuCampusCard from './DtuCampusCard';
import { BookOpen } from 'lucide-react';

export default function AcademicShowcase() {
  return (
    <div className="dtu-left-card">
      {/* Decorative concentric circular waves in the top right */}
      <svg
        className="dtu-contour-circles"
        viewBox="0 0 240 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="200" cy="40" r="60" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.12" />
        <circle cx="200" cy="40" r="110" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.09" />
        <circle cx="200" cy="40" r="160" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.06" />
        <circle cx="200" cy="40" r="210" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.04" />
      </svg>

      {/* Category Tag */}
      <div className="dtu-left-badge">
        <span className="dtu-left-dash" />
        <span>KẾT NỐI TRI THỨC</span>
      </div>

      {/* Main Heading */}
      <h1 className="dtu-left-title">
        Hành trình của bạn,<br />
        bắt đầu từ đây.
      </h1>

      {/* Description */}
      <p className="dtu-left-desc">
        Một nơi để theo dõi học tập, kết nối với nhà trường và chủ động cho mỗi bước tiến của bạn.
      </p>

      {/* Campus Building Graphic Card */}
      <DtuCampusCard />

      {/* Bottom Quote Row */}
      <div className="dtu-left-quote-row">
        <BookOpen size={18} color="#1d4ed8" strokeWidth={2} />
        <span>Tri thức hôm nay. Cơ hội ngày mai.</span>
      </div>
    </div>
  );
}
