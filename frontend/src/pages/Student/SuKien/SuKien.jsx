import React, { useState } from 'react';
import {
  Calendar,
  MapPin,
  Users,
  Award,
  CheckCircle,
  Bookmark
} from 'lucide-react';


export default function EventsView({ onShowToast, onRequireLogin }) {
  const [events, setEvents] = useState([]);
  const [eventTab, setEventTab] = useState('all'); // all, registered

  const handleToggleRegister = (id, title, isCurrentlyRegistered) => {
    if (!onRequireLogin()) return;
    setEvents((prev) =>
      prev.map((e) =>
        e.id === id
          ? {
              ...e,
              isRegistered: !e.isRegistered,
              participants: isCurrentlyRegistered ? e.participants - 1 : e.participants + 1
            }
          : e
      )
    );

    if (onShowToast) {
      onShowToast(
        isCurrentlyRegistered
          ? `Đã hủy đăng ký: ${title}`
          : `Đăng ký thành công tham gia: ${title}! Vé mời đã được lưu vào Lịch cá nhân.`,
        isCurrentlyRegistered ? 'info' : 'success'
      );
    }
  };

  const filtered = events.filter((e) => {
    if (eventTab === 'registered' && !e.isRegistered) return false;
    return true;
  });

  return (
    <div className="space-y-5 text-left">
      {/* 1. Header */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200/80 shadow-sm">
        <p role="status" className="text-xs text-slate-500 mb-3">Danh sách sự kiện chưa được kết nối với hệ thống.</p>
        <h2 className="text-base sm:text-lg font-black text-[#0F2942] flex items-center gap-2">
          <Calendar size={20} className="text-[#C8102E]" />
          <span>Sự Kiện Học Thuật, Seminar & Cuộc Thi (Academic Events)</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Cập nhật các hội thảo công nghệ, cuộc thi nghiên cứu khoa học và ngày hội tuyển dụng của Đại học Duy Tân.
        </p>
      </div>

      {/* 2. Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-1">
        <button
          type="button"
          onClick={() => setEventTab('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            eventTab === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả sự kiện ({events.length})
        </button>
        <button
          type="button"
          onClick={() => { if (onRequireLogin()) setEventTab('registered'); }}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            eventTab === 'registered'
              ? 'bg-[#C8102E] text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Đã đăng ký ({events.filter((e) => e.isRegistered).length})
        </button>
      </div>

      {/* 3. Events List */}
      <div className="space-y-4">
        {filtered.map((evt) => (
          <div
            key={evt.id}
            className="bg-white rounded-xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow overflow-hidden p-5 sm:p-6"
          >
            <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-[#C8102E] mb-2">
                  <Calendar size={14} />
                  <span>{evt.date} • {evt.time}</span>
                  {evt.isRegistered && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle size={11} />
                      <span>Đã có vé mời</span>
                    </span>
                  )}
                </div>

                <h3 className="font-extrabold text-base text-[#0F2942] hover:text-blue-600 transition-colors cursor-pointer leading-snug">
                  {evt.title}
                </h3>

                <div className="space-y-1.5 mt-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className="text-slate-400 shrink-0" />
                    <span>Địa điểm: <strong className="text-slate-800">{evt.location}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award size={14} className="text-amber-500 shrink-0" />
                    <span>Diễn giả: <strong className="text-slate-800">{evt.speakers}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-blue-500 shrink-0" />
                    <span>Số lượng đã tham gia: <strong className="text-slate-800">{evt.participants} sinh viên</strong></span>
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="w-full sm:w-auto shrink-0 flex sm:flex-col items-center gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <button
                  type="button"
                  onClick={() => handleToggleRegister(evt.id, evt.title, evt.isRegistered)}
                  className={`w-full sm:w-36 py-2.5 px-4 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5 ${
                    evt.isRegistered
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-[#C8102E] hover:bg-[#a50d26] text-white active:scale-95'
                  }`}
                >
                  {evt.isRegistered ? (
                    <>
                      <CheckCircle size={14} />
                      <span>Đã đăng ký</span>
                    </>
                  ) : (
                    <span>Đăng ký tham gia</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireLogin()) return;
                    if (onShowToast) onShowToast('Đã lưu sự kiện vào Lịch cá nhân!', 'info');
                  }}
                  className="w-full sm:w-36 py-2 px-3 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Bookmark size={13} />
                  <span>Lưu vào lịch</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
