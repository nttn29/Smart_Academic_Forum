import React from 'react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import { MessageSquare, UserCheck, UserPlus } from 'lucide-react';

export default function BanBeCard({ student, onToggleFriend, onOpenMessages }) {
  return (
    <article className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5">
      <AccountAvatar name={student.name} className="w-12 h-12 ring-2 ring-blue-500/60" />
      <div className="flex-1 min-w-0">
        <h4 className="font-bold text-sm text-[#0F2942] truncate">{student.name}</h4>
        <p className="text-xs text-slate-500 truncate">{student.major}</p>
        <p className="text-[11px] text-blue-600 font-medium mt-0.5">
          {student.commonSubjects} môn học chung
        </p>

        <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onToggleFriend(student.id, student.name, student.isFriend)}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
              student.isFriend
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
            }`}
          >
            {student.isFriend ? (
              <>
                <UserCheck size={14} className="text-emerald-600" />
                <span>Đã kết nối</span>
              </>
            ) : (
              <>
                <UserPlus size={14} />
                <span>Kết nối</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMessages}
            className="p-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
            title="Nhắn tin"
          >
            <MessageSquare size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}
