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

    public void notifyLecturerComment(Post post, Comment savedComment, @Nullable Comment parentComment) {
        if (post == null || savedComment == null || !isLecturerRole(savedComment.getAuthorRole())) {
            return;
        }
        String lecturerName = safeName(savedComment.getAuthorName(), "Giảng viên");
        String lecturerCode = safeTrim(savedComment.getAuthorId());
        if (lecturerCode.isEmpty()) {
            lecturerCode = "lecturer";
        }
        String replySnippet = preview(savedComment.getContent(), 160);
        String postTitle = preview(post.getTitle(), 160);
        String desc = buildCommentDescription(replySnippet, postTitle);
        String subject = safeTrim(post.getSubjectCode());

        Set<String> notifiedRecipients = new HashSet<>();

        // 1. Giảng viên trả lời trực tiếp bình luận của sinh viên
        if (parentComment != null && isStudentRole(parentComment.getAuthorRole())) {
            String parentAuthor = safeTrim(parentComment.getAuthorId());
            if (!parentAuthor.isEmpty() && !parentAuthor.equalsIgnoreCase(lecturerCode)) {
                ForumNotification replyNotif = new ForumNotification();
                replyNotif.setType(TYPE_LECTURER_REPLY_COMMENT);
                replyNotif.setRecipientCode(parentAuthor);
                replyNotif.setActorCode(lecturerCode);
                replyNotif.setActorName(lecturerName);
                replyNotif.setActorRole("lecturer");
                replyNotif.setPostId(post.getId());
                replyNotif.setCommentId(savedComment.getId());
                replyNotif.setSubjectCode(subject.isEmpty() ? null : subject);
                replyNotif.setTitle(truncate(lecturerName + " đã trả lời bình luận của bạn", 300));
                replyNotif.setDescription(truncate(desc, 1000));

                ForumNotification saved = notifications.save(replyNotif);
                Map<String, Object> dto = toDto(saved, true);
                runAfterCommit(() -> sendToStudentCode(parentAuthor, dto));
                notifiedRecipients.add(parentAuthor.toLowerCase(Locale.ROOT));
            }
        }

        // 2. Giảng viên trả lời / bình luận trên bài viết / câu hỏi của sinh viên
        if (isStudentRole(post.getAuthorRole())) {
            String postAuthor = safeTrim(post.getAuthorId());
            if (!postAuthor.isEmpty()
                    && !postAuthor.equalsIgnoreCase(lecturerCode)
                    && !notifiedRecipients.contains(postAuthor.toLowerCase(Locale.ROOT))) {
                String title;
                if (parentComment != null) {
                    title = lecturerName + " đã bình luận trong bài viết của bạn";
                } else if ("question".equalsIgnoreCase(post.getType())) {
                    title = lecturerName + " đã trả lời câu hỏi của bạn";
                } else {
                    title = lecturerName + " đã bình luận bài viết của bạn";
                }

                ForumNotification postNotif = new ForumNotification();
                postNotif.setType(TYPE_LECTURER_COMMENT_POST);
                postNotif.setRecipientCode(postAuthor);
                postNotif.setActorCode(lecturerCode);
                postNotif.setActorName(lecturerName);
                postNotif.setActorRole("lecturer");
                postNotif.setPostId(post.getId());
                postNotif.setCommentId(savedComment.getId());
                postNotif.setSubjectCode(subject.isEmpty() ? null : subject);
                postNotif.setTitle(truncate(title, 300));
                postNotif.setDescription(truncate(desc, 1000));

                ForumNotification saved = notifications.save(postNotif);
                Map<String, Object> dto = toDto(saved, true);
                runAfterCommit(() -> sendToStudentCode(postAuthor, dto));
            }
        }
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

    private void sendToStudentCode(String studentCode, Map<String, Object> payload) {
        if (messaging == null || jdbc == null || studentCode == null || studentCode.isBlank()) {
            return;
        }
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
