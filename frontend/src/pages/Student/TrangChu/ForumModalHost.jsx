import React from 'react';

import OcrSnapModal from '../Modals/OcrSnapModal';
import AiCopilotModal from '../Modals/AiCopilotModal';
import CreatePostModal from '../Modals/CreatePostModal';
import PdfPreviewModal from '../Modals/PdfPreviewModal';
import AiSummaryModal from '../Modals/AiSummaryModal';
import ReportModal from '../Modals/ReportModal';
import PostDetailModal from '../Modals/PostDetailModal';

export default function ForumModalHost({
  isOcrOpen,
  onCloseOcr,
  onOpenPostDetail,
  onCreatePostFromOcr,
  isCopilotOpen,
  onCloseCopilot,
  isCreatePostOpen,
  onCloseCreatePost,
  createPostInitialTab,
  createPostInitialData,
  onPostCreated,
  isPdfModalOpen,
  onClosePdfModal,
  currentPdfDoc,
  onOpenPdfModal,
  onOpenSummaryModal,
  isAiSummaryOpen,
  onCloseAiSummary,
  currentSummaryDoc,
  isReportOpen,
  onCloseReport,
  reportTargetItem,
  isPostDetailOpen,
  onClosePostDetail,
  currentDetailPost,
  onShowToast,
  onRequireLogin
}) {
  return (
    <>
      <OcrSnapModal
        isOpen={isOcrOpen}
        onClose={onCloseOcr}
        onOpenPostDetail={(post) => onOpenPostDetail(post, true)}
        onOpenPdfDocument={onOpenPdfModal}
        onCreatePostFromOcr={onCreatePostFromOcr}
        onShowToast={onShowToast}
      />

      <AiCopilotModal
        isOpen={isCopilotOpen}
        onClose={onCloseCopilot}
        onShowToast={onShowToast}
      />

      <CreatePostModal
        isOpen={isCreatePostOpen}
        onClose={onCloseCreatePost}
        initialTab={createPostInitialTab}
        initialData={createPostInitialData}
        onPostCreated={onPostCreated}
        onShowToast={onShowToast}
      />

      <PdfPreviewModal
        isOpen={isPdfModalOpen}
        onClose={onClosePdfModal}
        documentData={currentPdfDoc}
        onOpenSummaryModal={onOpenSummaryModal}
        onShowToast={onShowToast}
        onRequireLogin={onRequireLogin}
      />

      <AiSummaryModal
        isOpen={isAiSummaryOpen}
        onClose={onCloseAiSummary}
        onBack={() => {
          onCloseAiSummary();
          if (onOpenPdfModal && currentSummaryDoc) {
            onOpenPdfModal(currentSummaryDoc);
          }
        }}
        documentData={currentSummaryDoc}
        onShowToast={onShowToast}
      />

      <ReportModal
        isOpen={isReportOpen}
        onClose={onCloseReport}
        targetItem={reportTargetItem}
        onShowToast={onShowToast}
      />

      <PostDetailModal
        isOpen={isPostDetailOpen}
        onClose={onClosePostDetail}
        post={currentDetailPost}
        onOpenPdfModal={onOpenPdfModal}
        onShowToast={onShowToast}
        onRequireLogin={onRequireLogin}
      />
    </>
  );
}
