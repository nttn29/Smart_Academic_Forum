import React, { useState } from 'react';

import FeedView from '../BaiViet/BaiViet';
import GroupsView from '../Nhom/Nhom';
import DocumentsView from '../TaiLieu/TaiLieu';
import MyQuestionsView from '../CauHoi/CauHoi';
import FriendsView from '../BanBe/BanBe';
import EventsView from '../SuKien/SuKien';
import DirectChatPage from '../../../components/chat/DirectChatPage';

export default function ForumViewRouter({
  activeTab,
  authRole,
  accountProfile,
  isAuthenticated,
  posts,
  myPosts = [],
  setPosts,
  groups,
  setGroups,
  documents,
  setDocuments,
  selectedGroup,
  setSelectedGroup,
  onRequireLogin,
  onOpenCreatePost,
  onOpenPostDetail,
  onOpenPdfModal,
  onOpenSummaryModal,
  onOpenReportModal,
  onShowToast,
  onNavigateTab,
  directConversationId,
  searchQuery
}) {
  const [lecturerDocuments, setLecturerDocuments] = useState([]);
  const renderFeed = () => (
    <FeedView
      searchQuery={searchQuery}
      accountProfile={accountProfile}
      isAuthenticated={isAuthenticated}
      posts={posts}
      setPosts={setPosts}
      onRequireLogin={onRequireLogin}
      onOpenCreatePost={onOpenCreatePost}
      onOpenPostDetail={onOpenPostDetail}
      onOpenPdfModal={onOpenPdfModal}
      onOpenReportModal={onOpenReportModal}
      onShowToast={onShowToast}
    />
  );

  switch (activeTab) {
    case 'feed':
      return renderFeed();
    case 'chat':
      return <DirectChatPage selectedId={directConversationId} onOpenGroups={() => onNavigateTab('groups')} />;
    case 'groups':
      return (
        <GroupsView
          authRole={authRole}
          chatMode={activeTab === 'chat'}
          isAuthenticated={isAuthenticated}
          groups={groups}
          setGroups={setGroups}
          onRequireLogin={onRequireLogin}
          selectedGroup={selectedGroup}
          setSelectedGroup={(group) => {
            if (group && !onRequireLogin()) return;
            setSelectedGroup(group);
          }}
          onShowToast={onShowToast}
        />
      );
    case 'documents':
      return (
        <DocumentsView
          canUpload
          searchQuery={searchQuery}
          documents={documents}
          setDocuments={setDocuments}
          onOpenPdfModal={onOpenPdfModal}
          onOpenSummaryModal={onOpenSummaryModal}
          onShowToast={onShowToast}
          onRequireLogin={onRequireLogin}
        />
      );
    case 'lecturer-library':
      return (
        <DocumentsView
          documents={lecturerDocuments}
          setDocuments={setLecturerDocuments}
          lecturerOnly
          onOpenPdfModal={onOpenPdfModal}
          onOpenSummaryModal={onOpenSummaryModal}
          onShowToast={onShowToast}
          onRequireLogin={onRequireLogin}
        />
      );
    case 'my-questions':
      return (
        <MyQuestionsView 
          posts={myPosts} 
          onOpenCreatePost={onOpenCreatePost} 
          onOpenPostDetail={onOpenPostDetail} 
        />
      );
    case 'friends':
      return <FriendsView onShowToast={onShowToast} setActiveTab={onNavigateTab} />;
    case 'events':
      return <EventsView onShowToast={onShowToast} onRequireLogin={onRequireLogin} />;
    default:
      return renderFeed();
  }
}
