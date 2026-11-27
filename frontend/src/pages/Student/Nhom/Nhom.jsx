import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

import { chatApi } from '../../../services/chatApi';
import { lecturerGroupApi } from '../../../services/chatApi';
import LecturerGroupCreate from '../../../components/chat/LecturerGroupCreate';
import GroupCard from './GroupCard';
import GroupFilterBar from './GroupFilterBar';
import GroupRoom from './GroupRoom';

export default function GroupsView({
  authRole,
  chatMode = false,
  isAuthenticated,
  groups,
  setGroups,
  onRequireLogin,
  selectedGroup,
  setSelectedGroup,
  onShowToast
}) {
  const [groupFilter, setGroupFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [groupFaculty, setGroupFaculty] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(isAuthenticated);
  const processedInvite = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (authRole === 'student' && new URLSearchParams(window.location.search).has('invite')) return;
    let active = true;
    (authRole === 'lecturer' ? lecturerGroupApi.list() : chatApi.groups()).then((items) => { if (active) { setGroups(items); setLoadError(''); } })
      .catch((error) => { if (active) setLoadError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authRole, isAuthenticated, setGroups]);

  useEffect(() => {
    const inviteToken = new URLSearchParams(window.location.search).get('invite');
    if (!inviteToken || authRole !== 'student' || processedInvite.current === inviteToken) return;
    processedInvite.current = inviteToken;
    chatApi.joinInvite(inviteToken).then(group => {
      chatApi.groups().then(setGroups).catch(() => setGroups([group]));
      setSelectedGroup(group);
      window.history.replaceState({}, '', window.location.pathname);
      onShowToast?.(`Đã tham gia nhóm ${group.name}.`, 'success');
    }).catch(failure => setLoadError(failure.message));
  }, [authRole, setGroups, setSelectedGroup, onShowToast]);

  const normalizedSearch = appliedSearchQuery.trim().toLowerCase();
  const filteredGroups = groups.filter((group) => {
    const matchesSearch =
      !normalizedSearch ||
      group.name.toLowerCase().includes(normalizedSearch) ||
      group.code.toLowerCase().includes(normalizedSearch);
    if (!matchesSearch) return false;
    if (groupFilter === 'manage' && group.role !== 'OWNER') return false;
    if (groupFilter === 'joined' && (!group.role || group.role === 'OWNER')) return false;
    return true;
  });

  const handleCreateGroup = async (event) => {
    event.preventDefault();
    if (!onRequireLogin()) return;
    const normalizedCode = groupCode.trim().replace(/^#/, '').toUpperCase();
    if (groups.some((group) => group.code.replace(/^#/, '').toUpperCase() === normalizedCode)) {
      onShowToast?.('Mã nhóm này đã được sử dụng. Hãy chọn mã khác.', 'error');
      return;
    }

    if (creating) return;
    setCreating(true);
    let newGroup;
    try {
      newGroup = await chatApi.create({ name: groupName.trim(), code: normalizedCode,
        description: groupDescription.trim(), faculty: groupFaculty.trim(), isPublic });
    } catch (error) { onShowToast?.(error.message, 'error'); return; }
    finally { setCreating(false); }
    setGroups((previousGroups) => [newGroup, ...previousGroups]);
    setSelectedGroup(newGroup);
    setGroupName('');
    setGroupCode('');
    setGroupFaculty('');
    setGroupDescription('');
    setIsCreateOpen(false);
    onShowToast?.('Nhóm học tập đã được tạo.', 'success');
  };

  return (
    <>
      <GroupRoom
        key={selectedGroup ? `${selectedGroup.id}-${selectedGroup.role || 'guest'}` : 'none'}
        selectedGroup={selectedGroup}
        setSelectedGroup={setSelectedGroup}
        setGroups={setGroups}
        onRequireLogin={onRequireLogin}
        onShowToast={onShowToast}
      />

      {!selectedGroup && (
        <div className="space-y-5 text-left">
          {chatMode && <p className="text-sm text-slate-600">Chọn một nhóm để mở chat.</p>}
          <GroupFilterBar
            groupCount={groups.length}
            groupFilter={groupFilter}
            searchQuery={searchQuery}
            onFilterChange={setGroupFilter}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => setAppliedSearchQuery(searchQuery)}
            onRequireLogin={onRequireLogin}
            onCreateGroup={() => {
              if (onRequireLogin()) setIsCreateOpen(true);
            }}
          />

          {loading && <p className="text-xs text-slate-500">Đang tải nhóm...</p>}
          {loadError && <p role="alert" className="text-xs text-red-600">{loadError}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredGroups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                isAuthenticated={isAuthenticated}
                onSelect={authRole === 'lecturer' ? () => window.location.assign('/giang-vien?tab=groups') : setSelectedGroup}
              />
            ))}
          </div>
          {!loading && !loadError && filteredGroups.length === 0 && <p className="text-sm text-slate-500">Chưa có nhóm phù hợp. Bạn có thể tạo nhóm học tập mới.</p>}
        </div>
      )}

      {isCreateOpen && authRole === 'lecturer' && <LecturerGroupCreate onClose={() => setIsCreateOpen(false)} onCreated={group => setGroups(previous => [group, ...previous])} />}

      {isCreateOpen && authRole !== 'lecturer' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleCreateGroup} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl" aria-label="Tạo nhóm học tập">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#0F2942]">Tạo nhóm học tập</h2>
                <p className="mt-1 text-xs text-slate-500">Tạo không gian để cùng trao đổi và chia sẻ tài liệu.</p>
              </div>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Tên nhóm
              <input required maxLength={100} value={groupName} onChange={(event) => setGroupName(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="Ví dụ: Ôn tập môn Cấu trúc dữ liệu" />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-bold text-slate-700">
                Mã nhóm
                <input required maxLength={20} value={groupCode} onChange={(event) => setGroupCode(event.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="CS311-2026" />
              </label>
              <label className="block space-y-1 text-xs font-bold text-slate-700">
                Khoa / lớp
                <input required maxLength={100} value={groupFaculty} onChange={(event) => setGroupFaculty(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" />
              </label>
            </div>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              Mô tả nhóm
              <textarea required maxLength={500} rows={3} value={groupDescription} onChange={(event) => setGroupDescription(event.target.value)} className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500" placeholder="Nhóm cùng học nội dung gì?" />
            </label>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
              Nhóm công khai (có thể tự tham gia)
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200">Hủy</button>
              <button type="submit" disabled={creating} className="rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#a50d26]">Tạo nhóm</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
