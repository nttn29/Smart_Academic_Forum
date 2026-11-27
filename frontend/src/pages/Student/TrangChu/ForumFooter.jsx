import React from 'react';

export default function ForumFooter({ onShowToast }) {
  const showToastFromLink = (event, message) => {
    event.preventDefault();
    onShowToast(message, 'info');
  };

  return (
    <footer className="w-full bg-[#0F2942] text-slate-300 border-t border-[#183a5c] py-6 px-4 text-xs mt-10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[#C8102E] text-white flex items-center justify-center font-bold text-xs">
            DTU
          </div>
          <div>
            <p className="font-bold text-white">
              DTU Smart Academic Forum (SAF) – Diễn đàn học thuật thông minh
            </p>
            <p className="text-[11px] text-slate-400">
              Đại học Duy Tân • Cơ sở 254 Nguyễn Văn Linh, Q. Thanh Khê, TP. Đà Nẵng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-400">
          <a
            href="#rules"
            onClick={(event) => showToastFromLink(event, 'Quy chế Liêm chính Học thuật DTU')}
            className="hover:text-white"
          >
            Quy chế Liêm chính
          </a>
          <span>•</span>
          <a
            href="#help"
            onClick={(event) => showToastFromLink(event, 'Hỗ trợ kỹ thuật: support@duytan.edu.vn')}
            className="hover:text-white"
          >
            Hỗ trợ kỹ thuật
          </a>
          <span>•</span>
          <span className="text-red-400 font-semibold">C1SE.73 Capstone 1</span>
        </div>
      </div>
    </footer>
  );
}
