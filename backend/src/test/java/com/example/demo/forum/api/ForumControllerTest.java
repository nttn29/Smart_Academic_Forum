package com.example.demo.forum.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.example.demo.forum.model.Comment;
import com.example.demo.forum.model.CommentReport;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.CommentRepository;
import com.example.demo.forum.repository.CommentReportRepository;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.forum.repository.VerifiedAnswerRepository;

class ForumControllerTest {
    @org.junit.jupiter.api.BeforeEach
    void authenticateRequest() {
        var request = new org.springframework.mock.web.MockHttpServletRequest();
        request.setAttribute("account", new com.example.demo.auth.Account(1L, "L1", "lecturer", "Giảng viên", "", "CNTT"));
        org.springframework.web.context.request.RequestContextHolder.setRequestAttributes(
                new org.springframework.web.context.request.ServletRequestAttributes(request));
    }

    @org.junit.jupiter.api.AfterEach
    void clearRequest() {
        org.springframework.web.context.request.RequestContextHolder.resetRequestAttributes();
    }
    private final PostRepository posts = mock(PostRepository.class);
    private final CommentRepository comments = mock(CommentRepository.class);
    private final VerifiedAnswerRepository answers = mock(VerifiedAnswerRepository.class);
    private final CommentReportRepository reports = mock(CommentReportRepository.class);
    private final com.example.demo.subject.SubjectRepository subjects = mock(com.example.demo.subject.SubjectRepository.class);
    private final com.example.demo.forum.service.ForumNotificationService notifications = mock(com.example.demo.forum.service.ForumNotificationService.class);
    private final ForumController controller = new ForumController(posts, comments, answers, reports, subjects, mock(com.example.demo.forum.service.ForumVoteService.class), notifications);

    @Test
    void reportIsPersistedForCommentsPost() {
        Comment comment = new Comment();
        comment.setPostId(10L);
        when(comments.findById(2L)).thenReturn(Optional.of(comment));

        assertEquals(HttpStatus.OK, controller.reportComment(10L, 2L, Map.of("reason", "Spam")).getStatusCode());
        verify(reports).save(any(CommentReport.class));
    }

    @Test
    void reportCannotBeAttachedToAnotherPost() {
        Comment comment = new Comment();
        comment.setPostId(10L);
        when(comments.findById(2L)).thenReturn(Optional.of(comment));

        assertEquals(HttpStatus.BAD_REQUEST, controller.reportComment(11L, 2L, Map.of()).getStatusCode());
        verify(reports, never()).save(any(CommentReport.class));
    }

    @Test
    void verificationRejectsCommentFromAnotherPost() {
        Post post = new Post();
        post.setId(10L);
        post.setStatus("approved");
        Comment comment = new Comment();
        comment.setPostId(11L);
        when(posts.findById(10L)).thenReturn(Optional.of(post));
        when(comments.findById(2L)).thenReturn(Optional.of(comment));

        assertEquals(HttpStatus.BAD_REQUEST,
                controller.verifyAnswer(10L, Map.of("commentId", 2)).getStatusCode());
        verify(answers, never()).save(any());
    }

    @Test
    void commentLikeCannotUseAnotherPostsPath() {
        Comment comment = new Comment();
        comment.setPostId(10L);
        when(comments.findById(2L)).thenReturn(Optional.of(comment));

        assertEquals(HttpStatus.BAD_REQUEST, controller.likeComment(11L, 2L).getStatusCode());
        verify(comments, never()).save(any(Comment.class));
    }

    @Test
    void replyCannotUseParentCommentFromAnotherPost() {
        Post post = new Post();
        post.setId(10L);
        post.setStatus("approved");
        Comment parent = new Comment();
        parent.setPostId(11L);
        when(posts.findById(10L)).thenReturn(Optional.of(post));
        when(comments.findById(2L)).thenReturn(Optional.of(parent));

        assertEquals(HttpStatus.BAD_REQUEST, controller.addComment(10L,
                Map.of("content", "Reply", "parentCommentId", 2)).getStatusCode());
        verify(comments, never()).save(any(Comment.class));
    }

    @Test
    void replySavesAndReturnsParentCommentIdForSamePost() {
        Post post = new Post();
        post.setId(10L);
        post.setStatus("approved");
        Comment parent = new Comment();
        parent.setId(2L);
        parent.setPostId(10L);
        when(posts.findById(10L)).thenReturn(Optional.of(post));
        when(comments.findById(2L)).thenReturn(Optional.of(parent));
        when(comments.save(any(Comment.class))).thenAnswer(inv -> {
            Comment saved = inv.getArgument(0);
            saved.setId(99L);
            return saved;
        });

        var response = controller.addComment(10L, Map.of("content", "Nested reply", "parentCommentId", 2));
        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        Comment body = (Comment) response.getBody();
        assertEquals(2L, body.getParentCommentId());
        assertEquals("Nested reply", body.getContent());
        verify(notifications).notifyComment(post, body, parent, com.example.demo.auth.Account.current());
    }

    @Test
    void lecturerPostTriggersNotificationService() {
        when(subjects.existsById("CMU-CS203")).thenReturn(true);
        when(posts.save(any(Post.class))).thenAnswer(inv -> {
            Post saved = inv.getArgument(0);
            saved.setId(55L);
            return saved;
        });

        var response = controller.createPost(Map.of(
                "title", "Bài hướng dẫn SQL",
                "content", "Nội dung chi tiết",
                "subjectCode", "CMU-CS203",
                "type", "article"
        ));
        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertEquals("approved", body.get("status"));
        verify(notifications).notifyLecturerPost(any(Post.class));
    }

    @Test
    void studentPostStartsPendingAndIsExcludedFromPublicFeed() {
        var studentReq = new org.springframework.mock.web.MockHttpServletRequest();
        studentReq.setAttribute("account", new com.example.demo.auth.Account(2L, "SV-001", "student", "Sinh viên A", "", "CNTT"));
        org.springframework.web.context.request.RequestContextHolder.setRequestAttributes(
                new org.springframework.web.context.request.ServletRequestAttributes(studentReq));

        when(subjects.existsById("CMU-CS203")).thenReturn(true);
        when(posts.save(any(Post.class))).thenAnswer(inv -> {
            Post saved = inv.getArgument(0);
            saved.setId(66L);
            return saved;
        });

        var createResponse = controller.createPost(Map.of(
                "title", "Câu hỏi cần duyệt",
                "content", "Nội dung câu hỏi",
                "subjectCode", "CMU-CS203",
                "type", "question"
        ));
        assertEquals(HttpStatus.CREATED, createResponse.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> createdBody = (Map<String, Object>) createResponse.getBody();
        assertEquals("pending", createdBody.get("status"));
        verify(notifications, never()).notifyLecturerPost(any());

        Post pendingPost = new Post();
        pendingPost.setId(66L);
        pendingPost.setStatus("pending");
        pendingPost.setAuthorId("SV-001");
        Post approvedPost = new Post();
        approvedPost.setId(67L);
        approvedPost.setStatus("approved");
        when(posts.findAllByOrderByIsPinnedDescCreatedAtDesc()).thenReturn(java.util.List.of(pendingPost, approvedPost));

        var feedResponse = controller.getAllPosts(null, null);
        @SuppressWarnings("unchecked")
        var feedList = (java.util.List<Map<String, Object>>) feedResponse.getBody();
        assertEquals(1, feedList.size());
        assertEquals(67L, feedList.get(0).get("id"));
    }

    @Test
    void pendingPostRejectsCommentsUntilApproved() {
        Post pending = new Post();
        pending.setId(77L);
        pending.setStatus("pending");
        when(posts.findById(77L)).thenReturn(Optional.of(pending));

        var response = controller.addComment(77L, Map.of("content", "Bình luận sớm"));
        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        verify(comments, never()).save(any(Comment.class));
    }
}
