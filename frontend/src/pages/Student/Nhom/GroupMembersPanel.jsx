import React from 'react';
import { Crown, GraduationCap, LogOut, UserMinus, UserPlus, Users } from 'lucide-react';
import AccountAvatar from '../../../components/common/AccountAvatar';
import CustomSelect from '../../../components/common/CustomSelect';

const roleOrder = { OWNER: 0, LECTURER: 1, MEMBER: 2 };

function RoleBadge({ role }) {
  if (role === 'OWNER') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-700 shrink-0">
        <Crown size={11} aria-hidden="true" />
        <span>Trưởng nhóm</span>
      </span>
    );
  }
  if (role === 'LECTURER') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-blue-700 shrink-0">
        <GraduationCap size={11} aria-hidden="true" />
        <span>Giảng viên</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 shrink-0">
      Thành viên
    </span>
  );
}

export default function GroupMembersPanel({
  members = [],
  isOwner = false,
  inviteCode,
  onInviteCodeChange,
  onInviteStudent,
  lecturers = [],
  lecturerAccountId,
  onLecturerAccountChange,
  onInviteLecturer,
  onRemoveMember,
  onRemoveLecturer,
  onLeaveGroup
}) {
  const sortedMembers = [...members].sort(
    (a, b) => (roleOrder[a.role] ?? 3) - (roleOrder[b.role] ?? 3)
  );

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50/80 p-4 sm:p-5 space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Users size={18} aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm text-[#0F2942]">Thành viên nhóm</h4>
              <span className="inline-flex items-center rounded-full bg-blue-100/80 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                {members.length}
              </span>
            </div>
          </div>
        </div>

        {!isOwner && (
          <button
            type="button"
            onClick={onLeaveGroup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 shadow-2xs transition-colors hover:bg-red-50 hover:border-red-300 cursor-pointer"
          >
            <LogOut size={14} aria-hidden="true" />
            <span>Rời nhóm</span>
          </button>
        )}
      </div>

      {isOwner && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F2942]">
            <UserPlus size={15} className="text-blue-600" aria-hidden="true" />
            <span>Thêm thành viên vào nhóm</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <form onSubmit={onInviteStudent} className="flex items-center gap-2">
              <input
                value={inviteCode}
                onChange={(event) => onInviteCodeChange(event.target.value)}
                placeholder="Mã sinh viên để thêm"
                required
                className="flex-1 min-w-0 h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 transition-all"
              />
              <button
                type="submit"
                className="h-9 shrink-0 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer"
              >
                Thêm
              </button>
            </form>

            <form onSubmit={onInviteLecturer} className="flex items-center gap-2">
              <CustomSelect
                ariaLabel="Chọn giảng viên"
                value={lecturerAccountId}
                onChange={(nextValue) => onLecturerAccountChange(nextValue)}
                required
                placeholder="Chọn giảng viên"
                size="sm"
                className="flex-1 min-w-0"
                options={[
                  { value: '', label: 'Chọn giảng viên' },
                  ...lecturers.map((lecturer) => ({
                    value: String(lecturer.accountId),
                    label: lecturer.name
                  }))
                ]}
              />
              <button
                type="submit"
                className="h-9 shrink-0 rounded-xl bg-[#0F2942] hover:bg-[#183a5c] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer"
              >
                Mời
              </button>
            </form>
          </div>
        </div>
      )}

      {sortedMembers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
          Chưa có thành viên nào trong nhóm.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedMembers.map((member) => {
            const avatarRing =
              member.role === 'OWNER'
                ? 'ring-2 ring-amber-400/80'
                : member.role === 'LECTURER'
                  ? 'ring-2 ring-blue-500/70'
                  : 'ring-1 ring-slate-200';

            return (
              <div
                key={`${member.role || 'MEMBER'}-${member.id}`}
                className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-3 flex items-center justify-between gap-3 hover:border-blue-200 hover:shadow-xs transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AccountAvatar name={member.name} src={member.avatarUrl} className={`w-10 h-10 text-xs shrink-0 ${avatarRing}`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-[#0F2942] truncate">{member.name}</p>
                      <RoleBadge role={member.role} />
                    </div>
                    {member.studentId && (
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                        {member.role === 'LECTURER' ? 'Mã GV' : 'MSSV'}: {member.studentId}
                      </p>
                    )}
                  </div>
                </div>

                {isOwner && member.role !== 'OWNER' && (
                  <button
                    type="button"
                    onClick={() =>
                      member.role === 'LECTURER'
                        ? onRemoveLecturer(member.id)
                        : onRemoveMember(member.studentId)
                    }
                    className="inline-flex items-center gap-1.5 shrink-0 rounded-lg border border-red-200/80 bg-red-50/70 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 hover:border-red-300 cursor-pointer"
                  >
                    <UserMinus size={13} aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
