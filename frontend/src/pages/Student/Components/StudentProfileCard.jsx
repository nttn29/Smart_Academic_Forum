import React from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { currentUser } from '../Data/forumData';

export default function StudentProfileCard({ authRole, isAuthenticated, studentProfile }) {
  if (!isAuthenticated) {
    return null;
  }

  const lecturer = authRole === 'lecturer';
  const fullName = studentProfile?.fullName || (lecturer ? 'Giảng viên' : currentUser.fullName);
  const displayName = studentProfile?.name || fullName;
  const studentId = studentProfile?.studentId || studentProfile?.username || (lecturer ? '' : currentUser.studentId);
  const faculty = studentProfile?.faculty || '';
  const cohort = lecturer ? 'Giảng viên' : studentProfile?.cohort || '';

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm text-left">
      <div className="flex items-center gap-3">
        <div className="relative">
          <AccountAvatar name={displayName} src={studentProfile?.avatarUrl || studentProfile?.avatar} className="w-12 h-12 ring-2 ring-blue-500/80" />
          <span className="absolute -bottom-1 -right-1 bg-emerald-500 w-3.5 h-3.5 rounded-full border-2 border-white" title="Đang hoạt động" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-sm text-[#0F2942] truncate">{displayName}</h3>
          <p className="text-xs text-slate-500 truncate">{faculty}</p>
          <p className="text-[11px] text-slate-400 font-mono">{lecturer ? 'Mã giảng viên' : 'MSSV'}: {studentId}</p>
        </div>
      </div>
      <div className="mt-3.5 pt-3 border-t border-slate-100 text-xs text-slate-500">{cohort}</div>

    </div>
  );
}
