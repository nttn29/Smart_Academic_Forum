package com.example.demo.forum.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.Comment;
import com.example.demo.forum.model.ForumNotification;
import com.example.demo.forum.model.ForumNotificationRead;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.ForumNotificationReadRepository;
import com.example.demo.forum.repository.ForumNotificationRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

class ForumNotificationServiceTest {

    private static final Account LECTURER = new Account(1L, "GV-001", "lecturer", "ThS. Nguyễn Minh Nhật", "", "CNTT");
    private static final Account STUDENT = new Account(2L, "SV-001", "student", "Sinh viên A", "", "CNTT");

    private ForumNotificationRepository notifications;
    private ForumNotificationReadRepository reads;
    private ForumNotificationService service;

    @BeforeEach
    void setUp() {
        notifications = mock(ForumNotificationRepository.class);
        reads = mock(ForumNotificationReadRepository.class);
        service = new ForumNotificationService(notifications, reads, null, null);
        when(notifications.save(any(ForumNotification.class))).thenAnswer(inv -> {
            ForumNotification item = inv.getArgument(0);
            if (item.getId() == null) item.setId(100L);
            return item;
        });
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
    }

    private void authenticate(Account account) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute("account", account);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @Test
    void lecturerPostCreatesBroadcastNotificationForStudents() {
        Post post = new Post();
        post.setId(42L);
        post.setType("article");
        post.setTitle("Hướng dẫn ôn tập cuối kỳ CSDL");
        post.setSubjectCode("CMU-CS203");
        post.setAuthorId("GV-001");
        post.setAuthorName("ThS. Nguyễn Minh Nhật");
        post.setAuthorRole("lecturer");

        service.notifyLecturerPost(post);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications).save(captor.capture());
        ForumNotification saved = captor.getValue();
        assertEquals(ForumNotificationService.TYPE_LECTURER_POST, saved.getType());
        assertNull(saved.getRecipientCode());
        assertEquals(42L, saved.getPostId());
        assertTrue(saved.getTitle().contains("ThS. Nguyễn Minh Nhật"));
        assertTrue(saved.getDescription().contains("[CMU-CS203]"));
    }

    @Test
    void studentPostDoesNotCreateNotification() {
        Post post = new Post();
        post.setId(43L);
        post.setAuthorId("SV-001");
        post.setAuthorName("Trần Trung Kiên");
        post.setAuthorRole("student");

        service.notifyLecturerPost(post);

        verify(notifications, never()).save(any());
    }

    @Test
    void lecturerReplyNotifiesCommentAuthorAndPostAuthorWithoutDuplicates() {
        Post post = new Post();
        post.setId(10L);
        post.setType("question");
        post.setTitle("Hỏi về thuật toán Dijkstra");
        post.setSubjectCode("CMU-CS311");
        post.setAuthorId("SV-POST");
        post.setAuthorRole("student");

        Comment parent = new Comment();
        parent.setId(5L);
        parent.setPostId(10L);
        parent.setAuthorId("SV-CMT");
        parent.setAuthorRole("student");

        Comment reply = new Comment();
        reply.setId(6L);
        reply.setPostId(10L);
        reply.setParentCommentId(5L);
        reply.setAuthorId("GV-001");
        reply.setAuthorName("ThS. Nguyễn Minh Nhật");
        reply.setAuthorRole("lecturer");
        reply.setContent("Em cần dùng priority queue để tối ưu độ phức tạp.");

        service.notifyComment(post, reply, parent, LECTURER);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications, times(2)).save(captor.capture());
        List<ForumNotification> saved = captor.getAllValues();

        assertEquals(ForumNotificationService.TYPE_LECTURER_REPLY_COMMENT, saved.get(0).getType());
        assertEquals("SV-CMT", saved.get(0).getRecipientCode());
        assertEquals(ForumNotificationService.TYPE_LECTURER_COMMENT_POST, saved.get(1).getType());
        assertEquals("SV-POST", saved.get(1).getRecipientCode());
    }

    @Test
    void lecturerReplyToPostAuthorsOwnCommentSendsSingleNotification() {
        Post post = new Post();
        post.setId(10L);
        post.setType("question");
        post.setTitle("Hỏi về chuẩn hóa 3NF");
        post.setAuthorId("SV-100");
        post.setAuthorRole("student");

        Comment parent = new Comment();
        parent.setId(5L);
        parent.setPostId(10L);
        parent.setAuthorId("SV-100");
        parent.setAuthorRole("student");

        Comment reply = new Comment();
        reply.setId(6L);
        reply.setPostId(10L);
        reply.setParentCommentId(5L);
        reply.setAuthorId("GV-001");
        reply.setAuthorName("ThS. Nguyễn Minh Nhật");
        reply.setAuthorRole("lecturer");
        reply.setContent("Đúng hướng rồi em nhé!");

        service.notifyComment(post, reply, parent, LECTURER);

        verify(notifications, times(1)).save(any());
    }

    @Test
    void studentCommentNotifiesOnlyThePostOwner() {
        Post post = studentPost("SV-POST");
        Comment comment = new Comment();
        comment.setId(20L);
        comment.setContent("Cảm ơn bạn đã chia sẻ.");

        service.notifyComment(post, comment, null, STUDENT);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications).save(captor.capture());
        ForumNotification saved = captor.getValue();
        assertEquals(ForumNotificationService.TYPE_POST_COMMENT, saved.getType());
        assertEquals("SV-POST", saved.getRecipientCode());
        assertEquals(STUDENT.code(), saved.getActorCode());
        assertEquals(10L, saved.getPostId());
        assertEquals(20L, saved.getCommentId());
    }

    @Test
    void studentReplyNotifiesCommentOwnerOnceWhenTheyAlsoOwnThePost() {
        Post post = studentPost("SV-POST");
        Comment parent = new Comment();
        parent.setAuthorRole("student");
        parent.setAuthorId("sv-post");
        Comment reply = new Comment();
        reply.setId(21L);

        service.notifyComment(post, reply, parent, STUDENT);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications).save(captor.capture());
        assertEquals(ForumNotificationService.TYPE_COMMENT_REPLY, captor.getValue().getType());
        assertEquals(21L, captor.getValue().getCommentId());
    }

    @Test
    void replyOnLecturerPostStillNotifiesTheStudentCommentOwner() {
        Post post = studentPost("GV-POST");
        post.setAuthorRole("lecturer");
        Comment parent = new Comment();
        parent.setAuthorRole("student");
        parent.setAuthorId("SV-COMMENT");

        service.notifyComment(post, new Comment(), parent, STUDENT);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications).save(captor.capture());
        assertEquals("SV-COMMENT", captor.getValue().getRecipientCode());
        assertEquals(ForumNotificationService.TYPE_COMMENT_REPLY, captor.getValue().getType());
    }

    @Test
    void likingAndReplyingToOwnContentDoesNotNotifyTheActor() {
        Post post = studentPost(STUDENT.code());
        Comment parent = new Comment();
        parent.setAuthorRole("student");
        parent.setAuthorId("sv-001");

        service.notifyPostLike(post, STUDENT);
        service.notifyComment(post, new Comment(), parent, STUDENT);

        verify(notifications, never()).save(any());
    }

    @Test
    void postLikeNotifiesTheOwnerAndRepeatingTheLikeDoesNotCreateAnotherNotification() {
        Post post = studentPost("SV-POST");
        when(notifications.existsByTypeAndPostIdAndActorCodeAndActorRole(
                ForumNotificationService.TYPE_POST_LIKE, 10L, STUDENT.code(), STUDENT.role()))
                .thenReturn(false, true);

        service.notifyPostLike(post, STUDENT);
        service.notifyPostLike(post, STUDENT);

        ArgumentCaptor<ForumNotification> captor = ArgumentCaptor.forClass(ForumNotification.class);
        verify(notifications).save(captor.capture());
        ForumNotification saved = captor.getValue();
        assertEquals(ForumNotificationService.TYPE_POST_LIKE, saved.getType());
        assertEquals("SV-POST", saved.getRecipientCode());
        assertEquals(10L, saved.getPostId());
        assertNull(saved.getCommentId());
    }

    private static Post studentPost(String authorCode) {
        Post post = new Post();
        post.setId(10L);
        post.setTitle("Thiết kế phần mềm");
        post.setAuthorRole("student");
        post.setAuthorId(authorCode);
        return post;
    }

    @Test
    void listAndMarkReadTracksUnreadStatePerStudent() {
        authenticate(new Account(5L, "SV-100", "student", "Sinh viên A", "", "CNTT"));

        ForumNotification n1 = new ForumNotification();
        n1.setId(1L);
        n1.setType(ForumNotificationService.TYPE_LECTURER_POST);
        n1.setTitle("Bài mới");
        n1.setDescription("Nội dung");
        n1.setActorCode("GV-1");
        n1.setActorName("GV A");

        ForumNotification n2 = new ForumNotification();
        n2.setId(2L);
        n2.setType(ForumNotificationService.TYPE_LECTURER_REPLY_COMMENT);
        n2.setRecipientCode("SV-100");
        n2.setTitle("Trả lời bình luận");
        n2.setDescription("Nội dung 2");
        n2.setActorCode("GV-1");
        n2.setActorName("GV A");

        when(notifications.findForStudent(eq("SV-100"), any())).thenReturn(List.of(n2, n1));
        when(reads.findReadNotificationIds(eq("SV-100"), eq(List.of(2L, 1L)))).thenReturn(List.of(1L));

        var items = service.listForCurrentAccount(20);
        assertEquals(2, items.size());
        assertTrue((Boolean) items.get(0).get("unread"));
        assertFalse((Boolean) items.get(1).get("unread"));

        when(notifications.findById(2L)).thenReturn(Optional.of(n2));
        when(reads.existsByNotificationIdAndRecipientCode(2L, "SV-100")).thenReturn(false);
        service.markRead(2L);
        verify(reads).save(any(ForumNotificationRead.class));

        ForumNotification otherStudentNotif = new ForumNotification();
        otherStudentNotif.setId(3L);
        otherStudentNotif.setRecipientCode("SV-OTHER");
        when(notifications.findById(3L)).thenReturn(Optional.of(otherStudentNotif));
        assertThrows(ResponseStatusException.class, () -> service.markRead(3L));
    }
}
