package com.example.demo.chat.ws;

import com.example.demo.chat.repository.ChatMemberRepository;
import com.example.demo.chat.service.ChatService;
import com.example.demo.chat.service.DirectChatService;
import com.example.demo.student.auth.repository.StudentRepository;
import java.security.Principal;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Controller
public class ChatEvents {
    private final SimpMessagingTemplate messaging;
    private final ChatMemberRepository members;
    private final StudentRepository students;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final ChatService chat;
    private final Map<Long, Long> lastTyping = new ConcurrentHashMap<>();
    public ChatEvents(SimpMessagingTemplate messaging, ChatMemberRepository members, StudentRepository students,
            org.springframework.jdbc.core.JdbcTemplate jdbc, ChatService chat) {
        this.messaging = messaging; this.members = members; this.students = students; this.jdbc = jdbc; this.chat = chat;
    }

    private void toStudent(Long studentId, String destination, Object payload) {
        messaging.convertAndSendToUser(studentId.toString(), destination, payload);
        jdbc.query("SELECT a.id FROM user_accounts a JOIN students s ON s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email) WHERE s.id = ? AND a.role = 'STUDENT' AND a.status = 'ACTIVE' AND a.is_active = ?",
                (row, index) -> row.getLong(1), studentId, true).forEach(accountId ->
                messaging.convertAndSendToUser("a" + accountId, destination, payload));
    }

    private static String directPreview(DirectChatService.MessageView msg) {
        if (msg.content() != null && !msg.content().isBlank()) return msg.content();
        if (msg.attachments() != null && !msg.attachments().isEmpty()) return "📎 " + msg.attachments().get(0).name();
        return "Tin nhắn mới";
    }

    private static String groupPreview(ChatService.MessageView msg) {
        if (msg.content() != null && !msg.content().isBlank()) return msg.content();
        if (msg.attachments() != null && !msg.attachments().isEmpty()) return "📎 " + msg.attachments().get(0).name();
        return "Tin nhắn mới";
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void directCommitted(DirectChatService.NewMessageEvent event) {
        var msg = event.message();
        String destination = "/queue/direct/" + msg.conversationId();
        messaging.convertAndSendToUser("a" + event.studentAccountId(), destination, msg);
        messaging.convertAndSendToUser("a" + event.lecturerAccountId(), destination, msg);
        messaging.convertAndSendToUser("a" + event.studentAccountId(), "/queue/direct/inbox", Map.of("conversationId", msg.conversationId()));
        messaging.convertAndSendToUser("a" + event.lecturerAccountId(), "/queue/direct/inbox", Map.of("conversationId", msg.conversationId()));

        Long recipientAccountId = event.studentAccountId().equals(msg.senderId())
                ? event.lecturerAccountId()
                : event.studentAccountId();
        if (recipientAccountId != null) {
            messaging.convertAndSendToUser("a" + recipientAccountId, "/queue/chat/notifications", Map.of(
                    "kind", "direct",
                    "targetId", msg.conversationId(),
                    "groupName", "",
                    "senderAccountId", msg.senderId(),
                    "senderName", msg.senderName() == null ? "Tin nhắn mới" : msg.senderName(),
                    "preview", directPreview(msg),
                    "messageId", msg.id()
            ));
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void directStarted(DirectChatService.NewConversationEvent event) {
        messaging.convertAndSendToUser("a" + event.studentAccountId(), "/queue/direct/inbox", Map.of("conversationId", event.conversationId()));
        messaging.convertAndSendToUser("a" + event.lecturerAccountId(), "/queue/direct/inbox", Map.of("conversationId", event.conversationId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void committed(ChatService.NewMessageEvent event) {
        var msg = event.message();
        String groupName = jdbc.query("SELECT name FROM chat_groups WHERE id = ?",
                (row, index) -> row.getString(1), event.groupId()).stream().findFirst().orElse("Nhóm học tập");
        Map<String, Object> notif = Map.of(
                "kind", "group",
                "targetId", event.groupId(),
                "groupName", groupName,
                "senderAccountId", msg.senderAccountId() == null ? -1L : msg.senderAccountId(),
                "senderName", msg.senderName() == null ? "Thành viên" : msg.senderName(),
                "preview", groupPreview(msg),
                "messageId", msg.id()
        );
        members.findStudentIdsByGroupId(event.groupId()).forEach(studentId -> {
            toStudent(studentId, "/queue/groups/" + event.groupId(), msg);
            if (msg.senderId() == null || !studentId.equals(msg.senderId())) {
                toStudent(studentId, "/queue/chat/notifications", notif);
            }
        });
        jdbc.query("SELECT account_id FROM chat_group_lecturers WHERE group_id = ?", (row, index) -> row.getLong(1), event.groupId())
                .forEach(id -> {
                    messaging.convertAndSendToUser("a" + id, "/queue/groups/" + event.groupId(), msg);
                    if (msg.senderAccountId() == null || !id.equals(msg.senderAccountId())) {
                        messaging.convertAndSendToUser("a" + id, "/queue/chat/notifications", notif);
                    }
                });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void removed(ChatService.MemberRemovedEvent event) {
        toStudent(event.studentId(), "/queue/groups/" + event.groupId() + "/revoked", Map.of("revoked", true));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void lecturerRemoved(ChatService.LecturerRemovedEvent event) {
        messaging.convertAndSendToUser("a" + event.accountId(),
                "/queue/groups/" + event.groupId() + "/revoked", Map.of("revoked", true));
    }

    public record TypingRequest(boolean typing) {}

    @MessageMapping("/groups/{groupId}/typing")
    public void typing(@DestinationVariable Long groupId, @Payload TypingRequest request, Principal principal) {
        boolean accountPrincipal = principal.getName().startsWith("a");
        Long accountId = accountPrincipal ? Long.valueOf(principal.getName().substring(1)) : null;
        Long senderId = accountPrincipal ? jdbc.query("SELECT s.id FROM students s JOIN user_accounts a ON a.id = ? AND a.role = 'STUDENT' WHERE s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email)",
                (row, index) -> row.getLong(1), accountId).stream().findFirst().orElse(null)
                : Long.valueOf(principal.getName());
        boolean lecturer = senderId == null;
        if (lecturer) chat.requireLecturerMember(groupId, accountId);
        else if (!members.existsByGroupIdAndStudentId(groupId, senderId)) return;
        long now = System.currentTimeMillis();
        Long typingId = lecturer ? -accountId : senderId;
        if (request.typing() && now - lastTyping.getOrDefault(typingId, 0L) < 500) return;
        lastTyping.put(typingId, now);
        String senderName = lecturer ? jdbc.query("SELECT COALESCE(l.full_name, a.email) FROM user_accounts a LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email) WHERE a.id = ?",
                (row, index) -> row.getString(1), accountId).stream().findFirst().orElse("Giảng viên")
                : students.findById(senderId).orElseThrow().getFullName();
        Map<String, Object> payload = Map.of("senderId", typingId, "senderName", senderName, "typing", request.typing());
        members.findStudentIdsByGroupId(groupId).stream().filter(id -> !id.equals(senderId)).forEach(id ->
                toStudent(id, "/queue/groups/" + groupId + "/typing", payload));
        jdbc.query("SELECT account_id FROM chat_group_lecturers WHERE group_id = ?", (row, index) -> row.getLong(1), groupId)
                .stream().filter(id -> !id.equals(accountId)).forEach(id ->
                messaging.convertAndSendToUser("a" + id, "/queue/groups/" + groupId + "/typing", payload));
    }
}
