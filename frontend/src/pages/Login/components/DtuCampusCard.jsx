import React, { useState } from 'react';

export default function DtuCampusCard() {
  const [imgError, setImgError] = useState(false);
  const campusImgUrl = 'https://files01.duytan.edu.vn/svruploads/is-duytan/639046019013268078-dtqt-website-banner-block-01.jpg';

  return (
    <div className="dtu-campus-card">
      {!imgError ? (
        <img
          src={campusImgUrl}
          alt="Khuôn viên Đại học Duy Tân"
          className="dtu-campus-img"
          onError={() => setImgError(true)}
        />
      ) : (
        <svg
          className="dtu-campus-img"
          viewBox="0 0 600 360"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="xMidYMid slice"
        >
          <rect width="600" height="360" fill="#1e293b" />
          <text x="300" y="180" fill="#94a3b8" fontSize="16" textAnchor="middle" fontWeight="600">
            Khuôn viên Đại học Duy Tân
          </text>
        </svg>
      )}

      {/* Overlay caption matching mockup */}
      <div className="dtu-campus-overlay">
        <div className="campus-quote-title">Cùng học hỏi. Cùng vươn xa.</div>
        <div className="campus-quote-sub">Khuôn viên Đại học Duy Tân</div>
      </div>
    </div>
  );
}
