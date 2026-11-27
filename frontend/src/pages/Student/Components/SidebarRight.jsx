import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { apiFetch } from '../../../services/apiFetch';
import { BookOpen, Users, X } from 'lucide-react';


export default function SidebarRight({ onAskLecturer }) {
  const [onlineLecturers, setLecturers] = useState([]);
  const [selectedLecturer, setSelectedLecturer] = useState(null);
  useEffect(() => { apiFetch('/api/lecturers').then(response => response.ok ? response.json() : []).then(setLecturers).catch(() => setLecturers([])); }, []);
  useEffect(() => {
    if (!selectedLecturer) return undefined;
    const closeOnEscape = event => { if (event.key === 'Escape') setSelectedLecturer(null); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedLecturer]);
  return (
    <aside className="space-y-5">
      <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm text-left">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-blue-600" />
            <h3 className="font-bold text-sm text-[#0F2942]">Giảng viên</h3>
          </div>
          <span className="text-[11px] bg-emerald-100 text-emerald-700 font-semibold px-2 py-0.5 rounded-full">
            {onlineLecturers.length} tài khoản
          </span>
        </div>

        <div className="space-y-2.5">
          {onlineLecturers.map((lecturer) => (
            <div key={lecturer.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-all">
              <button type="button" onClick={() => setSelectedLecturer(lecturer)}
                aria-label={`Xem thông tin giảng viên ${lecturer.name}`}
                className="flex flex-1 items-center gap-2.5 min-w-0 text-left cursor-pointer rounded-lg hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500">
                <div className="relative shrink-0">
                  <AccountAvatar name={lecturer.name} src={lecturer.avatar} className="w-8 h-8 text-xs" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{lecturer.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{lecturer.faculty}</p>
                </div>
              </button>
              <button type="button" onClick={() => onAskLecturer?.(lecturer.accountId)} className="text-[11px] text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 font-medium px-2 py-1 rounded-md transition-colors shrink-0 cursor-pointer" title="Hỏi bài qua tin nhắn">
                Hỏi bài
              </button>
            </div>
          ))}
        </div>

      </div>
      {selectedLecturer && createPortal(<div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
        role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedLecturer(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="lecturer-details-title"
          className="w-full max-w-md rounded-2xl bg-white p-6 text-left shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <AccountAvatar name={selectedLecturer.name} src={selectedLecturer.avatar} className="h-12 w-12" />
              <div className="min-w-0"><h2 id="lecturer-details-title" className="text-lg font-bold text-[#0F2942]">{selectedLecturer.name}</h2>
                <p className="text-xs font-semibold text-blue-600">Giảng viên{selectedLecturer.degree ? ` · ${selectedLecturer.degree}` : ''}</p></div>
            </div>
            <button type="button" onClick={() => setSelectedLecturer(null)} aria-label="Đóng thông tin giảng viên"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
          </div>
          <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
            <div><dt className="font-semibold text-slate-500">Khoa / ngành</dt><dd className="mt-1 text-slate-800">{selectedLecturer.faculty || 'Chưa cập nhật'}</dd></div>
            {selectedLecturer.department && <div><dt className="font-semibold text-slate-500">Bộ môn</dt><dd className="mt-1 text-slate-800">{selectedLecturer.department}</dd></div>}
            <div><dt className="flex items-center gap-2 font-semibold text-slate-500"><BookOpen size={16} /> Môn giảng dạy</dt>
              <dd className="mt-2">{selectedLecturer.subjects?.length
                ? <ul className="space-y-2">{selectedLecturer.subjects.map(subject => <li key={subject.code} className="rounded-lg bg-slate-50 px-3 py-2 text-slate-800">{subject.title} <span className="text-slate-500">({subject.code})</span></li>)}</ul>
                : <span className="text-slate-500">Chưa có môn học được phân công.</span>}</dd></div>
          </dl>
          <div className="mt-6 flex justify-end"><button type="button" onClick={() => { onAskLecturer?.(selectedLecturer.accountId); setSelectedLecturer(null); }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Hỏi bài</button></div>
        </section>
      </div>, document.body)}
    </aside>
  );
}
