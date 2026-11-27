import React, { useRef } from 'react';

import HeaderNav from '../Components/HeaderNav';
import HeroBanner from '../Components/HeroBanner';
import SidebarLeft from '../Components/SidebarLeft';
import SidebarRight from '../Components/SidebarRight';
import useDirectUnread from '../../../components/chat/useDirectUnread';

export default function ForumMainContent({
  groups,
  authRole,
  isAuthenticated,
  studentProfile,
  onProfileUpdate,
  activeTab,
  navigateTab,
  searchQuery,
  setSearchQuery,
  onOpenOcr,
  onRequireLogin,
  onLogout,
  onSelectGroup,
  activeView,
  onAskLecturer,
  posts,
  documents,
  onOpenPostDetail,
  onOpenPdfModal
}) {
  const feedRef = useRef(null);
  const directUnreadCount = useDirectUnread(isAuthenticated);
  const isLecturer = authRole === 'lecturer';
  const showSidebarRight = isAuthenticated && !isLecturer && activeTab === 'feed';

  const handleViewFeed = () => {
    navigateTab('feed');
    feedRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start'
    });
  };

  return (
    <>
      <HeaderNav
        authRole={authRole}
        directUnreadCount={directUnreadCount}
        isAuthenticated={isAuthenticated}
        studentProfile={studentProfile}
        onProfileUpdate={onProfileUpdate}
        activeTab={activeTab}
        setActiveTab={navigateTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenOcrModal={onOpenOcr}
        onRequireLogin={onRequireLogin}
        onLogout={onLogout}
        posts={posts}
        onOpenPostDetail={onOpenPostDetail}
      />

      <HeroBanner onViewFeed={handleViewFeed} />

      <main ref={feedRef} id="forum-feed" className="flex-1 w-full max-w-[1440px] mx-auto scroll-mt-16 px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 lg:sticky lg:top-20 z-10">
            <SidebarLeft
              authRole={authRole}
              directUnreadCount={directUnreadCount}
              groups={groups}
              isAuthenticated={isAuthenticated}
              studentProfile={studentProfile}
              activeTab={activeTab}
              setActiveTab={navigateTab}
              onSelectGroup={onSelectGroup}
            />
          </div>

          <div className={showSidebarRight ? 'lg:col-span-6 min-w-0' : 'lg:col-span-9 min-w-0'}>{activeView}</div>

          {showSidebarRight && (
            <div className="lg:col-span-3 lg:sticky lg:top-20 z-10 hidden lg:block">
              <SidebarRight onAskLecturer={onAskLecturer} />
            </div>
          )}
        </div>
      </main>
    </>
  );
}
