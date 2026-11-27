package com.example.demo.chat.service;

import com.example.demo.auth.Account;
import com.example.demo.auth.UserAccountService;
import com.example.demo.chat.model.DirectAttachment;
import com.example.demo.chat.model.DirectConversation;
import com.example.demo.chat.model.DirectMessage;
import com.example.demo.chat.repository.DirectAttachmentRepository;
import com.example.demo.chat.repository.DirectConversationRepository;
import com.example.demo.chat.repository.DirectMessageRepository;
import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DirectChatService {
    private final UserAccountService accounts;
    private final DirectConversationRepository conversations;
    private final DirectMessageRepository messages;
    private final DirectAttachmentRepository attachments;
    private final FileStorageService storage;
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;
    private volatile boolean directAttachmentTableReady = true;

    public DirectChatService(UserAccountService accounts, DirectConversationRepository conversations,
            DirectMessageRepository messages, DirectAttachmentRepository attachments,
            FileStorageService storage, JdbcTemplate jdbc, ApplicationEventPublisher events) {
        this.accounts = accounts;
        this.conversations = conversations;
        this.messages = messages;
        this.attachments = attachments;
        this.storage = storage;
        this.jdbc = jdbc;
        this.events = events;
    }

    @PostConstruct
    public void ensureDirectAttachmentTable() {
        try {
            jdbc.execute("""
                    IF OBJECT_ID(N'dbo.chat_direct_attachments', N'U') IS NULL
                    BEGIN
                        CREATE TABLE dbo.chat_direct_attachments (
                            id BIGINT IDENTITY(1,1) PRIMARY KEY,
                            conversation_id BIGINT NOT NULL REFERENCES dbo.chat_direct_conversations(id),
                            uploaded_by_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
                            message_id BIGINT NULL REFERENCES dbo.chat_direct_messages(id),
                            original_file_name NVARCHAR(255) NOT NULL,
                            storage_key VARCHAR(80) NOT NULL,
                            content_type VARCHAR(100) NOT NULL,
                            file_size BIGINT NOT NULL,
                            created_at DATETIMEOFFSET(6) NOT NULL
                        );
                    END
                    IF OBJECT_ID(N'dbo.chat_direct_attachments', N'U') IS NOT NULL
                       AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_direct_attachment_message' AND object_id = OBJECT_ID(N'dbo.chat_direct_attachments'))
                    BEGIN
                        CREATE INDEX ix_direct_attachment_message ON dbo.chat_direct_attachments(message_id);
                    END
                    """);
            directAttachmentTableReady = true;
        } catch (Exception ignored) {
            try {
                jdbc.queryForList("SELECT id FROM chat_direct_attachments WHERE 1 = 0");
                directAttachmentTableReady = true;
            } catch (Exception missing) {
                directAttachmentTableReady = false;
            }
        }
    }

    public Account actor(String authorization) {
        Account actor = accounts.authenticate(authorization);
        if (!"student".equals(actor.role()) && !"lecturer".equals(actor.role()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return actor;
    }

    private DirectConversation accessible(Long id, Account actor) {
        DirectConversation conversation = conversations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!actor.id().equals(conversation.studentAccountId) && !actor.id().equals(conversation.lecturerAccountId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return conversation;
    }

    private record Person(String name, String code) {}
    private Person person(Long accountId) {
        return jdbc.query("""
                SELECT COALESCE(s.full_name, l.full_name, a.email),
                       COALESCE(s.student_id, l.lecturer_code, a.email)
                FROM user_accounts a
                LEFT JOIN students s ON a.role = 'STUDENT' AND (s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email))
                LEFT JOIN lecturers l ON a.role = 'LECTURER' AND (l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email))
                WHERE a.id = ?
                """, (row, index) -> new Person(row.getString(1), row.getString(2)), accountId)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public record AttachmentView(Long id, String name, String contentType, long size, String uploaderName, Instant createdAt) {}
    public record MessageView(Long id, Long conversationId, Long senderId, String senderName,
            String content, String clientMessageId, Instant createdAt, List<AttachmentView> attachments) {}
    public record ConversationView(Long id, Long peerId, String peerName, String peerCode,
            String peerRole, MessageView lastMessage, long unreadCount) {}
    public record NewMessageEvent(Long studentAccountId, Long lecturerAccountId, MessageView message) {}
    public record NewConversationEvent(Long studentAccountId, Long lecturerAccountId, Long conversationId) {}

    private List<AttachmentView> messageAttachments(Long messageId, String senderName) {
        if (!directAttachmentTableReady) return List.of();
        return attachments.findByMessageId(messageId).stream()
                .map(a -> new AttachmentView(a.id, a.originalFileName, a.contentType, a.fileSize, senderName, a.createdAt))
                .toList();
    }

    private MessageView view(DirectMessage message) {
        String senderName = person(message.senderAccountId).name();
        List<AttachmentView> files = messageAttachments(message.id, senderName);
        return new MessageView(message.id, message.conversation.id, message.senderAccountId,
                senderName, message.content, message.clientMessageId, message.createdAt, files);
    }

    private ConversationView view(DirectConversation conversation, Account actor) {
        boolean student = actor.id().equals(conversation.studentAccountId);
        Long peerId = student ? conversation.lecturerAccountId : conversation.studentAccountId;
        Person peer = person(peerId);
        Long lastReadId = student ? conversation.studentLastReadMessageId : conversation.lecturerLastReadMessageId;
        return new ConversationView(conversation.id, peerId, peer.name(), peer.code(),
                student ? "LECTURER" : "STUDENT",
                messages.findFirstByConversationIdOrderByIdDesc(conversation.id).map(this::view).orElse(null),
                messages.countByConversationIdAndSenderAccountIdNotAndIdGreaterThan(conversation.id, actor.id(),
                        lastReadId == null ? 0L : lastReadId));
    }

    @Transactional(readOnly = true)
    public List<ConversationView> list(Account actor) {
        return conversations.findByStudentAccountIdOrLecturerAccountIdOrderByIdDesc(actor.id(), actor.id())
                .stream().map(item -> view(item, actor)).toList();
    }

    @Transactional
    public ConversationView start(Account actor, Long lecturerAccountId) {
        if (!"student".equals(actor.role())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (lecturerAccountId == null || lecturerAccountId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        boolean active = !jdbc.query("""
                SELECT a.id FROM user_accounts a JOIN lecturers l
                  ON (l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email))
                WHERE a.id = ? AND a.role = 'LECTURER' AND a.status = 'ACTIVE'
                  AND a.is_active = ? AND l.is_active = ?
                """, (row, index) -> row.getLong(1), lecturerAccountId, true, true).isEmpty();
        if (!active) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Giảng viên chưa kích hoạt tài khoản.");
        DirectConversation conversation = conversations.findByStudentAccountIdAndLecturerAccountId(actor.id(), lecturerAccountId)
                .orElseGet(() -> {
                    DirectConversation created = new DirectConversation();
                    created.studentAccountId = actor.id(); created.lecturerAccountId = lecturerAccountId;
                    DirectConversation saved = conversations.saveAndFlush(created);
                    events.publishEvent(new NewConversationEvent(saved.studentAccountId, saved.lecturerAccountId, saved.id));
                    return saved;
                });
        return view(conversation, actor);
    }

    @Transactional(readOnly = true)
    public List<MessageView> history(Long id, Account actor, Long beforeId, int limit) {
        accessible(id, actor);
        if (limit < 1 || limit > 50 || beforeId != null && beforeId < 1)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        List<DirectMessage> page = beforeId == null
                ? messages.findByConversationIdOrderByIdDesc(id, PageRequest.of(0, limit))
                : messages.findByConversationIdAndIdLessThanOrderByIdDesc(id, beforeId, PageRequest.of(0, limit));
        List<MessageView> result = new ArrayList<>();
        for (int i = page.size() - 1; i >= 0; i--) result.add(view(page.get(i)));
        return result;
    }

    @Transactional
    public AttachmentView upload(Long id, Account actor, MultipartFile file) {
        DirectConversation conversation = accessible(id, actor);
        try {
            var stored = storage.save(Area.CHAT, file);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try { storage.remove(Area.CHAT, stored.key()); }
                        catch (IOException error) { LoggerFactory.getLogger(DirectChatService.class).warn("Could not clean rolled back direct chat upload"); }
                    }
                }
            });
            DirectAttachment attachment = new DirectAttachment();
            attachment.conversation = conversation;
            attachment.uploaderAccountId = actor.id();
            attachment.originalFileName = stored.originalName();
            attachment.contentType = stored.contentType();
            attachment.fileSize = stored.size();
            attachment.storageKey = stored.key();
            attachments.saveAndFlush(attachment);
            return new AttachmentView(attachment.id, stored.originalName(), stored.contentType(), stored.size(),
                    person(actor.id()).name(), attachment.createdAt);
        } catch (IOException error) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể lưu tệp.");
        }
    }

    public DirectAttachment download(Long id, Long attachmentId, Account actor) {
        accessible(id, actor);
        DirectAttachment attachment = attachments.findById(attachmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!attachment.conversation.id.equals(id) || attachment.message == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return attachment;
    }

    public byte[] content(DirectAttachment attachment) {
        return storage.read(Area.CHAT, attachment.storageKey);
    }

    @Transactional
    public MessageView send(Long id, Account actor, String content, String clientMessageId, List<Long> attachmentIds) {
        DirectConversation conversation = accessible(id, actor);
        if (clientMessageId == null || !clientMessageId.matches("[A-Za-z0-9_-]{8,80}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn không hợp lệ.");
        Optional<DirectMessage> existing = messages.findByConversationIdAndSenderAccountIdAndClientMessageId(id, actor.id(), clientMessageId);
        if (existing.isPresent()) return view(existing.get());
        String text = content == null ? "" : content.trim();
        if (text.length() > 2000 || (text.isEmpty() && (attachmentIds == null || attachmentIds.isEmpty())))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn không hợp lệ.");
        List<DirectAttachment> pending = new ArrayList<>();
        if (attachmentIds != null) {
            if (attachmentIds.size() > 5 || new HashSet<>(attachmentIds).size() != attachmentIds.size())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tối đa 5 tệp đính kèm.");
            for (Long attachmentId : attachmentIds) {
                DirectAttachment file = attachments.findById(attachmentId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
                if (!file.conversation.id.equals(id) || !actor.id().equals(file.uploaderAccountId) || file.message != null)
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                pending.add(file);
            }
        }
        DirectMessage message = new DirectMessage();
        message.conversation = conversation; message.senderAccountId = actor.id();
        message.clientMessageId = clientMessageId; message.content = text;
        messages.saveAndFlush(message);
        for (DirectAttachment file : pending) file.message = message;
        attachments.saveAll(pending);
        MessageView result = view(message);
        events.publishEvent(new NewMessageEvent(conversation.studentAccountId, conversation.lecturerAccountId, result));
        return result;
    }

    @Transactional(readOnly = true)
    public Optional<MessageView> existing(Long id, Account actor, String clientId) {
        accessible(id, actor);
        return messages.findByConversationIdAndSenderAccountIdAndClientMessageId(id, actor.id(), clientId).map(this::view);
    }

    public void requireParticipant(Long id, Account actor) { accessible(id, actor); }

    @Transactional
    public void markRead(Long id, Account actor) {
        DirectConversation conversation = accessible(id, actor);
        Long latestId = messages.findFirstByConversationIdOrderByIdDesc(id).map(message -> message.id).orElse(0L);
        if (actor.id().equals(conversation.studentAccountId))
            conversation.studentLastReadMessageId = Math.max(latestId, conversation.studentLastReadMessageId == null ? 0L : conversation.studentLastReadMessageId);
        else
            conversation.lecturerLastReadMessageId = Math.max(latestId, conversation.lecturerLastReadMessageId == null ? 0L : conversation.lecturerLastReadMessageId);
        conversations.save(conversation);
    }
}
