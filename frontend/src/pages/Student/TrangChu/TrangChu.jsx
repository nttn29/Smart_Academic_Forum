import { apiFetch as fetch, resourceFile } from '../../../services/apiFetch.js';
import React, { useCallback, useState, useEffect, useRef } from 'react';

import ForumFooter from './ForumFooter';
import ForumMainContent from './ForumMainContent';
import ForumModalHost from './ForumModalHost';
import ForumToastList from './ForumToastList';
import ForumViewRouter from './ForumViewRouter';
import ChatNotificationManager from '../../../components/chat/ChatNotificationManager';
import { directChatApi } from '../../../services/chatApi';
import { postIdFromSearch } from '../../../utils/postPermalink';

export default function ForumPage({ authRole, isAuthenticated, studentProfile, onProfileUpdate, onRequireLogin, onLogout }) {
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).has('invite') ? 'groups' : 'feed');
  const [directConversationId, setDirectConversationId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [posts, setPosts] = useState([]);
  const [myPosts, setMyPosts] = useState([]);

  // Đồng bộ bài viết trực tiếp từ Database backend thực tế
  useEffect(() => {
    const loadAllPosts = async () => {
      try {
        const res = await fetch('/api/posts');
        if (res.ok) {
          const apiPosts = await res.json();
          if (Array.isArray(apiPosts)) {
            setPosts(apiPosts.filter((p) => !p.status || p.status === 'approved'));
          }
        }
      } catch (err) {
        console.warn('Backend /api/posts error:', err);
      }
      if (isAuthenticated) {
        try {
          const mineRes = await fetch('/api/posts/mine');
          if (mineRes.ok) {
            const mine = await mineRes.json();
            if (Array.isArray(mine)) setMyPosts(mine);
          }
        } catch (err) {
          console.warn('Backend /api/posts/mine error:', err);
        }
      } else {
        setMyPosts([]);
      }
    };

    loadAllPosts();

    const handleNewPostEvent = (e) => {
      if (e.detail && e.detail.status === 'approved') {
        setPosts(prev => [e.detail, ...prev.filter(p => String(p.id) !== String(e.detail.id))]);
      }
    };

    window.addEventListener('saf-post-created', handleNewPostEvent);

    const handleCommentLikedEvent = (e) => {
      if (e.detail?.commentId != null) {
        const { commentId, likesCount } = e.detail;
        setPosts(prev => prev.map(p => {
          if (!Array.isArray(p.comments)) return p;
          const hasCmt = p.comments.some(c => String(c.id) === String(commentId));
          if (!hasCmt) return p;
          return {
            ...p,
            comments: p.comments.map(c => String(c.id) === String(commentId) ? { ...c, upvotesCount: likesCount, likes: likesCount } : c)
          };
        }));
      }
    };
    window.addEventListener('saf-comment-liked', handleCommentLikedEvent);

    const handlePostUpvotedEvent = (e) => {
      if (e.detail?.postId != null) {
        const { postId, upvotesCount, isUpvoted } = e.detail;
        setPosts(prev => prev.map(p => {
          if (String(p.id) !== String(postId)) return p;
          return {
            ...p,
            stats: {
              ...(p.stats || {}),
              upvotes: upvotesCount,
              isUpvoted
            }
          };
        }));
      }
    };
    window.addEventListener('saf-post-upvoted', handlePostUpvotedEvent);

    const applyCommentAdded = ({ postTitle, postId, comment } = {}) => {
      if (!comment) return;
      setPosts(prevPosts => prevPosts.map(p => {
        const isMatch = (postId && String(p.id) === String(postId)) ||
                        (postTitle && p.title && p.title.trim().toLowerCase() === postTitle.trim().toLowerCase());
        if (!isMatch) return p;
        const currentComments = Array.isArray(p.comments) ? p.comments : [];
        if (currentComments.some(c => String(c.id) === String(comment.id) && c.content === comment.content)) return p;
        return {
          ...p,
          stats: { ...p.stats, comments: (p.stats?.comments || currentComments.length) + 1 },
          comments: [...currentComments, comment]
        };
      }));
    };

    const applyPostApproved = ({ id, title } = {}) => {
      setPosts(prevPosts => prevPosts.map(p => {
        const isMatch = (id && String(p.id) === String(id)) ||
                        (title && p.title && p.title.trim().toLowerCase() === title.trim().toLowerCase());
        return isMatch ? { ...p, status: 'approved' } : p;
      }));
    };

    const applyAnswerVerified = ({ postId, commentId, verifiedAnswer } = {}) => {
      if (!postId) return;
      setPosts(prevPosts => prevPosts.map(p => {
        if (String(p.id) !== String(postId)) return p;
        const updatedComments = (Array.isArray(p.comments) ? p.comments : []).map(c =>
          String(c.id) === String(commentId) ? { ...c, isVerifiedChoice: true, isVerified: true } : c
        );
        return { ...p, hasVerifiedAnswer: true, verifiedAnswer, comments: updatedComments };
      }));
    };

    const handleCommentAddedEvent = (e) => { if (e.detail) applyCommentAdded(e.detail); };
    window.addEventListener('saf-comment-added', handleCommentAddedEvent);

    const handlePostApprovedEvent = (e) => { if (e.detail) applyPostApproved(e.detail); };
    window.addEventListener('saf-post-approved', handlePostApprovedEvent);

    const handleAnswerVerifiedEvent = (e) => { if (e.detail) applyAnswerVerified(e.detail); };
    window.addEventListener('saf-answer-verified', handleAnswerVerifiedEvent);

    const handleStorageEvent = (e) => {
      if (e.newValue) {
        try {
          if (e.key === 'saf_answer_verified_event') applyAnswerVerified(JSON.parse(e.newValue));
          else if (e.key === 'saf_post_approved_event') applyPostApproved(JSON.parse(e.newValue));
          else if (e.key === 'saf_last_comment_event') applyCommentAdded(JSON.parse(e.newValue));
        } catch {}
      }
      loadAllPosts();
    };
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('saf-post-created', handleNewPostEvent);
      window.removeEventListener('saf-comment-added', handleCommentAddedEvent);
      window.removeEventListener('saf-comment-liked', handleCommentLikedEvent);
      window.removeEventListener('saf-post-upvoted', handlePostUpvotedEvent);
      window.removeEventListener('saf-post-approved', handlePostApprovedEvent);
      window.removeEventListener('saf-answer-verified', handleAnswerVerifiedEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [isAuthenticated]);
  const [groups, setGroups] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);

  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [createPostInitialTab, setCreatePostInitialTab] = useState('question');
  const [createPostInitialData, setCreatePostInitialData] = useState(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [currentPdfDoc, setCurrentPdfDoc] = useState(null);
  const [isAiSummaryOpen, setIsAiSummaryOpen] = useState(false);
  const [currentSummaryDoc, setCurrentSummaryDoc] = useState(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportTargetItem, setReportTargetItem] = useState(null);
  const [isPostDetailOpen, setIsPostDetailOpen] = useState(false);
  const [openedFromOcr, setOpenedFromOcr] = useState(false);
  const [currentDetailPost, setCurrentDetailPost] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts((previousToasts) => [...previousToasts, { id, message, type }]);
    setTimeout(() => {
      setToasts((previousToasts) => previousToasts.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    let request;
    const openLinkedPost = async () => {
      request?.abort();
      const postId = postIdFromSearch(window.location.search);
      if (!postId) return;
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch('/api/posts/' + postId, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(response.status === 404
            ? 'Bài viết không còn công khai hoặc bạn không có quyền xem.'
            : 'Không thể mở bài viết từ liên kết.');
        }
        const post = await response.json();
        if (controller.signal.aborted) return;
        setOpenedFromOcr(false);
        setCurrentDetailPost(post);
        setIsPostDetailOpen(true);
      } catch (error) {
        if (controller.signal.aborted) return;
        addToast(error.message || 'Không thể mở bài viết từ liên kết.', 'error');
      }
    };

    openLinkedPost();
    window.addEventListener('popstate', openLinkedPost);
    return () => {
      request?.abort();
      window.removeEventListener('popstate', openLinkedPost);
    };
  }, [addToast]);

  const removeToast = (id) => {
    setToasts((previousToasts) => previousToasts.filter((toast) => toast.id !== id));
  };

  const requireLogin = () => {
    if (isAuthenticated) return true;
    onRequireLogin();
    return false;
  };

  const navigateTab = (tab) => {
    if (tab !== 'feed' && !requireLogin()) return;
    if (tab === 'groups') {
      setSelectedGroup(null);
    }
    setActiveTab(tab);
  };

  const askLecturer = async (accountId) => {
    if (!requireLogin()) return;
    try {
      const conversation = await directChatApi.start(accountId);
      setDirectConversationId(conversation.id);
      setActiveTab('chat');
    } catch (error) { addToast(error.message, 'error'); }
  };

  const handleOpenCreatePost = (tab = 'question') => {
    if (!requireLogin()) return;
    setCreatePostInitialData(null);
    setCreatePostInitialTab(tab);
    setIsCreatePostOpen(true);
  };

  const handleCreatePostFromOcr = (ocrInfo) => {
    if (!requireLogin()) return;
    setIsOcrOpen(false);
    setCreatePostInitialTab('question');

    let initialTitle = '';
    let initialContent = '';
    let initialSubject = '';
    let initialTags = [];

    if (ocrInfo) {
      initialContent = ocrInfo.text || '';
      initialSubject = ocrInfo.subjectCode || '';
      initialTags = Array.isArray(ocrInfo.keywords) ? ocrInfo.keywords : [];

      if (initialContent.trim()) {
        const firstLine = initialContent.trim().split('\n')[0].trim();
        initialTitle = firstLine.length > 70 ? firstLine.substring(0, 67) + '...' : firstLine;
      }
    }

    setCreatePostInitialData({
      title: initialTitle,
      content: initialContent,
      subjectCode: initialSubject,
      tags: initialTags
    });
    setIsCreatePostOpen(true);
  };

  const pdfBlobUrlRef = useRef(null);

  const handleClosePdfModal = () => {
    setIsPdfModalOpen(false);
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = null;
    }
  };

  const handleOpenPdf = async (document) => {
    if (!requireLogin()) return;
    if (!document) return;
    if (document.fileUrl || document.url) {
      setCurrentPdfDoc(document);
      setIsPdfModalOpen(true);
      return;
    }
    if (document.available === false) {
      addToast('Tài liệu này chưa có tệp gốc để xem trước.', 'error');
      return;
    }
    if (document.id) {
      try {
        const file = await resourceFile(document, false, true);
        if (pdfBlobUrlRef.current) URL.revokeObjectURL(pdfBlobUrlRef.current);
        pdfBlobUrlRef.current = file.url;
        setCurrentPdfDoc({
          ...document,
          url: file.url,
          format: file.type === 'application/pdf' ? 'PDF' : (document.format || 'FILE')
        });
        setIsPdfModalOpen(true);
        return;
      } catch (error) {
        addToast(error.message || 'Không thể mở xem trước tài liệu.', 'error');
        return;
      }
    }
    setCurrentPdfDoc(document);
    setIsPdfModalOpen(true);
  };

  const handleOpenPdfRef = useRef(handleOpenPdf);
  handleOpenPdfRef.current = handleOpenPdf;

  useEffect(() => {
    const handlePdfEvent = (e) => {
      if (e.detail) {
        handleOpenPdfRef.current?.(e.detail);
      }
    };
    window.addEventListener('saf-open-pdf', handlePdfEvent);
    return () => window.removeEventListener('saf-open-pdf', handlePdfEvent);
  }, []);

  const handleOpenSummary = (document) => {
    if (!requireLogin()) return;
    setCurrentSummaryDoc(document);
    setIsAiSummaryOpen(true);
  };

  const handleOpenReport = (post) => {
    if (!requireLogin()) return;
    setReportTargetItem(post);
    setIsReportOpen(true);
  };

  const handleOpenPostDetail = (post, fromOcr = false) => {
    if (fromOcr) {
      setOpenedFromOcr(true);
      setIsOcrOpen(false);
    } else {
      setOpenedFromOcr(false);
    }
    setCurrentDetailPost(post);
    setIsPostDetailOpen(true);
  };

  const handleClosePostDetail = () => {
    setIsPostDetailOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has('post')) {
      url.searchParams.delete('post');
      window.history.replaceState(window.history.state, '', url);
    }
    if (openedFromOcr) {
      setOpenedFromOcr(false);
      setIsOcrOpen(true);
    }
  };

  const handlePostCreated = (newPost) => {
    if (!requireLogin()) return;
    if (newPost) {
      setMyPosts((current) => [newPost, ...current.filter((p) => String(p.id) !== String(newPost.id))]);
      if (newPost.status === 'approved') {
        setPosts((currentPosts) => [newPost, ...currentPosts.filter((p) => String(p.id) !== String(newPost.id))]);
      }
    }
    setActiveTab(newPost?.status === 'pending' && newPost?.type === 'question' ? 'my-questions' : 'feed');
  };

  const handleSelectGroup = (group) => {
    if (!requireLogin()) return;
    setSelectedGroup(groups.find((item) => String(item.id) === String(group.id)) || null);
    setActiveTab('groups');
  };

  const handleOpenOcr = () => {
    if (requireLogin()) setIsOcrOpen(true);
  };

  const handleOpenCopilot = () => {
    if (requireLogin()) setIsCopilotOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      <ForumMainContent
        groups={groups}
        authRole={authRole}
        isAuthenticated={isAuthenticated}
        studentProfile={studentProfile}
        onProfileUpdate={onProfileUpdate}
        activeTab={activeTab}
        navigateTab={navigateTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenOcr={handleOpenOcr}
        onRequireLogin={onRequireLogin}
        onLogout={onLogout}
        onSelectGroup={handleSelectGroup}
        onAskLecturer={askLecturer}
        onViewEvents={() => navigateTab('events')}
        posts={posts}
        documents={documents}
        onOpenPostDetail={handleOpenPostDetail}
        onOpenPdfModal={handleOpenPdf}
        activeView={
          <ForumViewRouter
            searchQuery={searchQuery}
            activeTab={activeTab}
            authRole={authRole}
            accountProfile={studentProfile}
            isAuthenticated={isAuthenticated}
            posts={posts}
            myPosts={myPosts}
            setPosts={setPosts}
            groups={groups}
            setGroups={setGroups}
            documents={documents}
            setDocuments={setDocuments}
            selectedGroup={selectedGroup}
            setSelectedGroup={setSelectedGroup}
            onRequireLogin={requireLogin}
            onOpenCreatePost={handleOpenCreatePost}
            onOpenPostDetail={handleOpenPostDetail}
            onOpenPdfModal={handleOpenPdf}
            onOpenSummaryModal={handleOpenSummary}
            onOpenReportModal={handleOpenReport}
            onShowToast={addToast}
            onNavigateTab={navigateTab}
            directConversationId={directConversationId}
          />
        }
      />

      <ForumFooter onShowToast={addToast} />

      <button
        type="button"
        onClick={handleOpenCopilot}
        className={`fixed bottom-5 right-5 z-50 h-16 w-16 sm:bottom-6 sm:right-6 sm:h-20 sm:w-20 rounded-full bg-white shadow-xl hover:scale-105 active:scale-95 transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 cursor-pointer ${
          isCopilotOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100 shadow-xl'
        }`}
        title="Mở Trợ lý AI Academic"
        aria-label="Mở Trợ lý AI Academic"
      >
        <img
          src="/academic-copilot.svg"
          alt=""
          width="80"
          height="80"
          className="h-full w-full object-contain"
          draggable={false}
        />
      </button>

      <ForumModalHost
        isOcrOpen={isOcrOpen}
        onCloseOcr={() => setIsOcrOpen(false)}
        onOpenPostDetail={handleOpenPostDetail}
        onCreatePostFromOcr={handleCreatePostFromOcr}
        isCopilotOpen={isCopilotOpen}
        onCloseCopilot={() => setIsCopilotOpen(false)}
        isCreatePostOpen={isCreatePostOpen}
        onCloseCreatePost={() => {
          setIsCreatePostOpen(false);
          setCreatePostInitialData(null);
        }}
        createPostInitialTab={createPostInitialTab}
        createPostInitialData={createPostInitialData}
        onPostCreated={handlePostCreated}
        isPdfModalOpen={isPdfModalOpen}
        onClosePdfModal={handleClosePdfModal}
        currentPdfDoc={currentPdfDoc}
        onOpenPdfModal={handleOpenPdf}
        onOpenSummaryModal={handleOpenSummary}
        isAiSummaryOpen={isAiSummaryOpen}
        onCloseAiSummary={() => setIsAiSummaryOpen(false)}
        currentSummaryDoc={currentSummaryDoc}
        isReportOpen={isReportOpen}
        onCloseReport={() => setIsReportOpen(false)}
        reportTargetItem={reportTargetItem}
        isPostDetailOpen={isPostDetailOpen}
        onClosePostDetail={handleClosePostDetail}
        currentDetailPost={currentDetailPost}
        onShowToast={addToast}
        onRequireLogin={requireLogin}
      />

      <ForumToastList toasts={toasts} onRemoveToast={removeToast} />
      <ChatNotificationManager
        enabled={isAuthenticated}
        onShowToast={addToast}
        onOpenChat={({ kind, targetId }) => {
          if (kind === 'group') {
            const matched = groups.find((item) => String(item.id) === String(targetId));
            setSelectedGroup(matched || null);
            setActiveTab('groups');
          } else {
            if (targetId) setDirectConversationId(targetId);
            setActiveTab('chat');
          }
        }}
      />
    </div>
  );
}
