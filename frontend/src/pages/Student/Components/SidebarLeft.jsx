import React from 'react';
import GroupMiniList from './GroupMiniList';
import StudentNavigationMenu from './StudentNavigationMenu';
import StudentProfileCard from './StudentProfileCard';

export default function SidebarLeft({
  authRole,
  directUnreadCount,
  groups,
  isAuthenticated,
  studentProfile,
  activeTab,
  setActiveTab,
  onSelectGroup
}) {
  return (
    <aside className="space-y-5">
      <StudentProfileCard authRole={authRole} isAuthenticated={isAuthenticated} studentProfile={studentProfile} />
      <StudentNavigationMenu
        directUnreadCount={directUnreadCount}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
      <GroupMiniList
        groups={groups}
        isAuthenticated={isAuthenticated}
        onSelectGroup={onSelectGroup}
        setActiveTab={setActiveTab}
      />

    </aside>
  );
}
