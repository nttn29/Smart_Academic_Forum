package com.example.demo.forum;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.demo.auth.Account;
import com.example.demo.forum.api.ForumController;
import com.example.demo.forum.model.Comment;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.forum.service.ForumNotificationService;
import com.example.demo.forum.service.ForumVoteService;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

@DataJpaTest
@Import({ForumController.class, ForumVoteService.class, ForumNotificationService.class})
class ForumInteractionNotificationTest {

    @Autowired ForumController forum;
    @Autowired ForumNotificationService notifications;
    @Autowired PostRepository posts;

    @AfterEach
    void clearAccount() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void likesCommentsAndRepliesAreStoredForTheRightStudents() {
        Post post = new Post();
        post.setStatus("approved");
        post.setTitle("Thảo luận C++");
        post.setContent("Bài tập quản lý điểm");
        post.setSubjectCode("CS201");
        post.setAuthorId("SV-POST");
        post.setAuthorName("Chủ bài viết");
        Long postId = posts.saveAndFlush(post).getId();

        authenticate(2L, "SV-COMMENT");
        var commentResponse = forum.addComment(postId, Map.of("content", "Em dùng mảng được không?"));
        assertEquals(HttpStatus.CREATED, commentResponse.getStatusCode());
        Long parentId = ((Comment) commentResponse.getBody()).getId();

        authenticate(3L, "SV-REPLY");
        assertEquals(HttpStatus.OK, forum.upvotePost(postId).getStatusCode());
        forum.upvotePost(postId);
        forum.unlikePost(postId);
        assertEquals(true, ((Map<?, ?>) forum.upvotePost(postId).getBody()).get("isUpvoted"));
        var replyResponse = forum.addComment(postId, Map.of(
                "content", "Có thể dùng mảng để lưu điểm.", "parentCommentId", parentId));
        assertEquals(HttpStatus.CREATED, replyResponse.getStatusCode());
        Long replyId = ((Comment) replyResponse.getBody()).getId();
        assertTrue(notifications.listForCurrentAccount(20).isEmpty());

        authenticate(1L, "SV-POST");
        var forPostOwner = notifications.listForCurrentAccount(20);
        assertEquals(3, forPostOwner.size());
        assertEquals(1, forPostOwner.stream().filter(n -> "POST_LIKE".equals(n.get("type"))).count());
        assertEquals(Set.of("POST_COMMENT", "POST_LIKE"),
                forPostOwner.stream().map(n -> n.get("type")).collect(Collectors.toSet()));
        assertTrue(forPostOwner.stream().allMatch(n -> postId.equals(n.get("postId")) && Boolean.TRUE.equals(n.get("unread"))));

        authenticate(2L, "SV-COMMENT");
        var replies = notifications.listForCurrentAccount(20);
        assertEquals(1, replies.size());
        var replyNotice = replies.getFirst();
        assertEquals("COMMENT_REPLY", replyNotice.get("type"));
        assertEquals(replyId, replyNotice.get("commentId"));
        Long replyNoticeId = (Long) replyNotice.get("id");
        notifications.markRead(replyNoticeId);
        assertFalse((Boolean) notifications.listForCurrentAccount(20).getFirst().get("unread"));

        authenticate(4L, "SV-OTHER");
        assertTrue(notifications.listForCurrentAccount(20).isEmpty());
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ResponseStatusException.class, () -> notifications.markRead(replyNoticeId)).getStatusCode());
    }

    private static void authenticate(Long id, String code) {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(id, code, "student", code, "", "CNTT"));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
}
