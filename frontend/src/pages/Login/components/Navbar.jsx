import React, { useState } from 'react';
import DtuLogo from './DtuLogo';
import { BookOpen, HelpCircle, Globe, ChevronDown } from 'lucide-react';

export default function Navbar({ onHelpClick, onForumClick }) {
  const [lang, setLang] = useState('Tiếng Việt');

  return (
    <header className="dtu-header">
      <div className="dtu-brand">
        <DtuLogo size={38} />
        <div className="dtu-brand-text">
          <div className="dtu-brand-title">ĐẠI HỌC DUY TÂN</div>
          <div className="dtu-brand-sub">Cổng thông tin sinh viên</div>
        </div>
      </div>

      <div className="dtu-nav-actions">
        <button
          type="button"
          onClick={onForumClick}
          className="dtu-forum-link"
          aria-label="Mở Diễn đàn học thuật"
        >
          <BookOpen size={16} />
          <span>Diễn đàn</span>
        </button>

        <a
          href="https://duytan.edu.vn"
          target="_blank"
          rel="noopener noreferrer"
          className="dtu-nav-link"
        >
          Trang chủ trường
        </a>

        <button
          type="button"
          onClick={onHelpClick}
          className="dtu-help-link"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <HelpCircle size={17} strokeWidth={2.2} />
          <span>Trợ giúp</span>
        </button>

        <button
          type="button"
          className="dtu-lang-btn"
          onClick={() => setLang((prev) => (prev === 'Tiếng Việt' ? 'English' : 'Tiếng Việt'))}
          title="Chuyển đổi ngôn ngữ"
        >
          <Globe size={15} />
          <span>{lang}</span>
          <ChevronDown size={14} />
        </button>
      </div>
    </header>
  );
}
