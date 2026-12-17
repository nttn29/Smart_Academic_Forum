package com.example.demo.forum.service;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.Comment;
import com.example.demo.forum.model.ForumNotification;
import com.example.demo.forum.model.ForumNotificationRead;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.ForumNotificationReadRepository;
import com.example.demo.forum.repository.ForumNotificationRepository;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.lang.Nullable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ForumNotificationService {

    public static final String TYPE_LECTURER_POST = "LECTURER_POST";
    public static final String TYPE_LECTURER_REPLY_COMMENT = "LECTURER_REPLY_COMMENT";
    public static final String TYPE_LECTURER_COMMENT_POST = "LECTURER_COMMENT_POST";
    public static final String TYPE_POST_LIKE = "POST_LIKE";
    public static final String TYPE_POST_COMMENT = "POST_COMMENT";
    public static final String TYPE_COMMENT_REPLY = "COMMENT_REPLY";
    public static final String WS_DESTINATION = "/queue/forum/notifications";

    private final ForumNotificationRepository notifications;
    private final ForumNotificationReadRepository reads;
    @Nullable
    private final SimpMessagingTemplate messaging;
    @Nullable
    private final JdbcTemplate jdbc;

    @Autowired
    public ForumNotificationService(
            ForumNotificationRepository notifications,
            ForumNotificationReadRepository reads,
            @Autowired(required = false) @Nullable SimpMessagingTemplate messaging,
            @Autowired(required = false) @Nullable JdbcTemplate jdbc
    ) {
        this.notifications = notifications;
        this.reads = reads;
        this.messaging = messaging;
        this.jdbc = jdbc;
    }

    public void notifyLecturerPost(Post post) {
        if (post == null || !isLecturerRole(post.getAuthorRole())) {
            return;
        }
        String lecturerName = safeName(post.getAuthorName(), "Giảng viên");
        String lecturerCode = safeTrim(post.getAuthorId());
        if (lecturerCode.isEmpty()) {
            lecturerCode = "lecturer";
        }
        String title = "article".equalsIgnoreCase(post.getType())
                ? lecturerName + " đã đăng bài hướng dẫn mới"
                : lecturerName + " đã đăng bài viết mới";

        String subject = safeTrim(post.getSubjectCode());
        String postTitle = preview(post.getTitle(), 240);
        String desc = subject.isEmpty() ? postTitle : "[" + subject + "] " + postTitle;

        ForumNotification item = new ForumNotification();
        item.setType(TYPE_LECTURER_POST);
        item.setRecipientCode(null);
        item.setActorCode(lecturerCode);
        item.setActorName(lecturerName);
        item.setActorRole("lecturer");
        item.setPostId(post.getId());
        item.setSubjectCode(subject.isEmpty() ? null : subject);
        item.setTitle(truncate(title, 300));
        item.setDescription(truncate(desc, 1000));

        ForumNotification saved = notifications.save(item);
        Map<String, Object> dto = toDto(saved, true);
        runAfterCommit(() -> broadcastToAllStudents(dto));
    }

    public void notifyComment(Post post, Comment comment, @Nullable Comment parentComment, Account actor) {
        String replyRecipient = parentComment == null ? ""
                : studentRecipient(parentComment.getAuthorRole(), parentComment.getAuthorId(), actor);
        String postRecipient = studentRecipient(post.getAuthorRole(), post.getAuthorId(), actor);
        boolean lecturer = isLecturerRole(actor.role());
        String description = buildCommentDescription(preview(comment.getContent(), 160), preview(post.getTitle(), 160));

        if (!replyRecipient.isEmpty()) {
            saveInteraction(post, comment.getId(), actor, replyRecipient,
                    lecturer ? TYPE_LECTURER_REPLY_COMMENT : TYPE_COMMENT_REPLY,
                    " đã trả lời bình luận của bạn", description);
        }

        if (!postRecipient.isEmpty() && !postRecipient.equalsIgnoreCase(replyRecipient)) {
            String action;
            if (parentComment != null) {
                action = " đã bình luận trong bài viết của bạn";
            } else if ("question".equalsIgnoreCase(post.getType())) {
                action = " đã trả lời câu hỏi của bạn";
            } else {
                action = " đã bình luận bài viết của bạn";
            }
            saveInteraction(post, comment.getId(), actor, postRecipient,
                    lecturer ? TYPE_LECTURER_COMMENT_POST : TYPE_POST_COMMENT, action, description);
        }
    }

    public void notifyPostLike(Post post, Account actor) {
        String recipient = studentRecipient(post.getAuthorRole(), post.getAuthorId(), actor);
        if (recipient.isEmpty() || notifications.existsByTypeAndPostIdAndActorCodeAndActorRole(
                TYPE_POST_LIKE, post.getId(), actor.code(), actor.role())) {
            return;
        }
        saveInteraction(post, null, actor, recipient, TYPE_POST_LIKE,
                " đã thích bài viết của bạn", preview(post.getTitle(), 160));
    }

    private static String studentRecipient(String role, String code, Account actor) {
        if (!isStudentRole(role)) return "";
        String recipient = safeTrim(code);
        return isStudentRole(actor.role()) && recipient.equalsIgnoreCase(actor.code()) ? "" : recipient;
    }

    private void saveInteraction(Post post, @Nullable Long commentId, Account actor, String recipient,
                                 String type, String action, String description) {
        String name = safeName(actor.name(), isLecturerRole(actor.role()) ? "Giảng viên" : "Thành viên");
        String subject = safeTrim(post.getSubjectCode());
        ForumNotification item = new ForumNotification();
        item.setType(type);
        item.setRecipientCode(recipient);
        item.setActorCode(actor.code());
        item.setActorName(truncate(name, 255));
        item.setActorRole(actor.role());
        item.setPostId(post.getId());
        item.setCommentId(commentId);
        item.setSubjectCode(subject.isEmpty() ? null : subject);
        item.setTitle(truncate(name + action, 300));
        item.setDescription(truncate(description, 1000));
        notifications.save(item);
        runAfterCommit(() -> sendToStudentCode(recipient));
    }

    public List<Map<String, Object>> listForCurrentAccount(int limit) {
        Account account = Account.current();
        if (!isStudentRole(account.role())) {
            return List.of();
        }
        int safeLimit = Math.max(1, Math.min(limit, 50));
        List<ForumNotification> items = notifications.findForStudent(account.code(), PageRequest.of(0, safeLimit));
        if (items.isEmpty()) {
            return List.of();
        }
        List<Long> ids = items.stream().map(ForumNotification::getId).toList();
        Set<Long> readIds = new HashSet<>(reads.findReadNotificationIds(account.code(), ids));
        return items.stream()
                .map(item -> toDto(item, !readIds.contains(item.getId())))
                .toList();
    }

    @Transactional
    public void markRead(Long notificationId) {
        Account account = Account.current();
        if (!isStudentRole(account.role())) {
            return;
        }
        Optional<ForumNotification> found = notifications.findById(notificationId);
        if (found.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo.");
        }
        ForumNotification notification = found.get();
        if (notification.getRecipientCode() != null
                && !notification.getRecipientCode().equalsIgnoreCase(account.code())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền truy cập thông báo này.");
        }
        saveReadRecord(notificationId, account.code());
    }

    @Transactional
    public int markAllRead() {
        Account account = Account.current();
        if (!isStudentRole(account.role())) {
            return 0;
        }
        List<ForumNotification> items = notifications.findForStudent(account.code(), PageRequest.of(0, 100));
        if (items.isEmpty()) {
            return 0;
        }
        List<Long> ids = items.stream().map(ForumNotification::getId).toList();
        Set<Long> readIds = new HashSet<>(reads.findReadNotificationIds(account.code(), ids));
        int marked = 0;
        for (Long id : ids) {
            if (!readIds.contains(id)) {
                saveReadRecord(id, account.code());
                marked++;
            }
        }
        return marked;
    }

    private void saveReadRecord(Long notificationId, String recipientCode) {
        if (reads.existsByNotificationIdAndRecipientCode(notificationId, recipientCode)) {
            return;
        }
        try {
            reads.save(new ForumNotificationRead(notificationId, recipientCode));
        } catch (DataIntegrityViolationException ignored) {
            // Ignore duplicate concurrent mark-as-read calls.
        }
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private void broadcastToAllStudents(Map<String, Object> payload) {
        if (messaging == null || jdbc == null) {
            return;
        }
        try {
            jdbc.query(
                    "SELECT id FROM user_accounts WHERE role = 'STUDENT' AND status = 'ACTIVE' AND is_active = ?",
                    (row, idx) -> row.getLong(1),
                    true
            ).forEach(accountId -> messaging.convertAndSendToUser("a" + accountId, WS_DESTINATION, payload));

            jdbc.query(
                    "SELECT id FROM students WHERE is_active = ?",
                    (row, idx) -> row.getLong(1),
                    true
            ).forEach(studentPk -> messaging.convertAndSendToUser(studentPk.toString(), WS_DESTINATION, payload));
        } catch (Exception ignored) {
            // WebSocket push is best-effort; notifications are already persisted in DB.
        }
    }

    private void sendToStudentCode(String studentCode) {
        if (messaging == null || jdbc == null || studentCode == null || studentCode.isBlank()) {
            return;
        }
        // Fetch personal notification contents through the authenticated HTTP endpoint.
        Map<String, Boolean> payload = Map.of("refresh", true);
        try {
            jdbc.query(
                    """
                    SELECT DISTINCT a.id
                    FROM user_accounts a
                    LEFT JOIN students s ON s.account_id = a.id OR (s.account_id IS NULL AND LOWER(s.email) = LOWER(a.email))
                    WHERE a.role = 'STUDENT' AND a.status = 'ACTIVE' AND a.is_active = ?
                      AND (s.student_id = ? OR LOWER(a.email) = LOWER(?))
                    """,
                    (row, idx) -> row.getLong(1),
                    true,
                    studentCode,
                    studentCode
            ).forEach(accountId -> messaging.convertAndSendToUser("a" + accountId, WS_DESTINATION, payload));

            jdbc.query(
                    "SELECT id FROM students WHERE (student_id = ? OR LOWER(email) = LOWER(?)) AND is_active = ?",
                    (row, idx) -> row.getLong(1),
                    studentCode,
                    studentCode,
                    true
            ).forEach(studentPk -> messaging.convertAndSendToUser(studentPk.toString(), WS_DESTINATION, payload));
        } catch (Exception ignored) {
            // WebSocket push is best-effort; notifications are already persisted in DB.
        }
    }

    public static Map<String, Object> toDto(ForumNotification item, boolean unread) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", item.getId());
        map.put("type", item.getType());
        map.put("title", item.getTitle());
        map.put("desc", item.getDescription());
        map.put("description", item.getDescription());
        map.put("actorName", item.getActorName());
        map.put("actorCode", item.getActorCode());
        map.put("actorRole", item.getActorRole());
        map.put("postId", item.getPostId());
        map.put("commentId", item.getCommentId());
        map.put("subjectCode", item.getSubjectCode());
        map.put("unread", unread);
        map.put("createdAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        return map;
    }

    static boolean isLecturerRole(String role) {
        if (role == null) return false;
        String normalized = role.trim().toLowerCase(Locale.ROOT);
        return "lecturer".equals(normalized) || "giảng viên".equals(normalized);
    }

    static boolean isStudentRole(String role) {
        if (role == null) return false;
        String normalized = role.trim().toLowerCase(Locale.ROOT);
        return "student".equals(normalized) || "sinh viên".equals(normalized);
    }

    private static String safeTrim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String safeName(String value, String fallback) {
        String trimmed = safeTrim(value);
        return trimmed.isEmpty() ? fallback : trimmed;
    }

    private static String preview(String value, int maxLen) {
        String collapsed = safeTrim(value).replaceAll("\\s+", " ");
        if (collapsed.length() <= maxLen) return collapsed;
        return collapsed.substring(0, Math.max(0, maxLen - 1)).trim() + "…";
    }

    private static String buildCommentDescription(String replySnippet, String postTitle) {
        if (!replySnippet.isEmpty() && !postTitle.isEmpty()) {
            return "\"" + replySnippet + "\" · Trong: " + postTitle;
        }
        if (!replySnippet.isEmpty()) {
            return replySnippet;
        }
        return postTitle;
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) return "";
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}
