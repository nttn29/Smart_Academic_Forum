package com.example.demo.chat.service;

import com.example.demo.chat.model.ChatAttachment;
import com.example.demo.chat.repository.ChatAttachmentRepository;
import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;
import com.example.demo.student.auth.model.Student;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ChatAttachmentService {
    private final ChatService chat;
    private final ChatAttachmentRepository attachments;
    private final FileStorageService storage;
    private final JdbcTemplate jdbc;

    public ChatAttachmentService(ChatService chat, ChatAttachmentRepository attachments,
            FileStorageService storage, JdbcTemplate jdbc) {
        this.chat = chat;
        this.attachments = attachments;
        this.storage = storage;
        this.jdbc = jdbc;
    }

    @PostConstruct
    public void ensureAttachmentColumns() {
        try {
            jdbc.execute("""
                    IF OBJECT_ID(N'dbo.chat_attachments', N'U') IS NOT NULL
                    BEGIN
                        IF COL_LENGTH('dbo.chat_attachments', 'uploaded_by_account_id') IS NULL
                            ALTER TABLE dbo.chat_attachments ADD uploaded_by_account_id BIGINT NULL;
                        IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.chat_attachments') AND name = N'uploaded_by' AND is_nullable = 0)
                            ALTER TABLE dbo.chat_attachments ALTER COLUMN uploaded_by BIGINT NULL;
                    END
                    """);
        } catch (Exception ignored) {
            // Ignore on non-SQL Server dialects (e.g., H2 unit tests).
        }
    }

    private String uploaderName(ChatAttachment file) {
        if (file.uploader != null) return file.uploader.getFullName();
        if (file.uploaderAccountId != null) {
            return jdbc.query(
                    "SELECT COALESCE(l.full_name, s.full_name, a.email) FROM user_accounts a "
                            + "LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email) "
                            + "LEFT JOIN students s ON s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email) "
                            + "WHERE a.id = ?",
                    (row, index) -> row.getString(1), file.uploaderAccountId
            ).stream().findFirst().orElse("Giảng viên");
        }
        return "Thành viên";
    }

    @Transactional
    public ChatService.AttachmentView upload(Long groupId, Student actor, MultipartFile file) {
        chat.requireMember(groupId, actor.getId());
        try {
            var stored = storage.save(Area.CHAT, file);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try { storage.remove(Area.CHAT, stored.key()); }
                        catch (IOException error) { LoggerFactory.getLogger(ChatAttachmentService.class).warn("Could not clean rolled back chat upload"); }
                    }
                }
            });
            chat.requireMember(groupId, actor.getId());
            ChatAttachment attachment = new ChatAttachment();
            attachment.group = chat.group(groupId);
            attachment.uploader = actor;
            attachment.originalFileName = stored.originalName();
            attachment.contentType = stored.contentType();
            attachment.fileSize = stored.size();
            attachment.storageKey = stored.key();
            attachments.saveAndFlush(attachment);
            return new ChatService.AttachmentView(attachment.id, stored.originalName(), stored.contentType(), stored.size(), actor.getFullName(), attachment.createdAt);
        } catch (IOException error) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể lưu tệp."); }
    }

    @Transactional
    public ChatService.AttachmentView uploadForLecturer(Long groupId, Long accountId, MultipartFile file) {
        chat.requireLecturerMember(groupId, accountId);
        try {
            var stored = storage.save(Area.CHAT, file);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try { storage.remove(Area.CHAT, stored.key()); }
                        catch (IOException error) { LoggerFactory.getLogger(ChatAttachmentService.class).warn("Could not clean rolled back lecturer chat upload"); }
                    }
                }
            });
            chat.requireLecturerMember(groupId, accountId);
            ChatAttachment attachment = new ChatAttachment();
            attachment.group = chat.group(groupId);
            attachment.uploaderAccountId = accountId;
            attachment.originalFileName = stored.originalName();
            attachment.contentType = stored.contentType();
            attachment.fileSize = stored.size();
            attachment.storageKey = stored.key();
            attachments.saveAndFlush(attachment);
            return new ChatService.AttachmentView(attachment.id, stored.originalName(), stored.contentType(), stored.size(), uploaderName(attachment), attachment.createdAt);
        } catch (IOException error) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể lưu tệp."); }
    }

    public ChatAttachment download(Long groupId, Long attachmentId, Student actor) {
        chat.requireMember(groupId, actor.getId());
        ChatAttachment attachment = attachments.findById(attachmentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!attachment.group.getId().equals(groupId) || attachment.message == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return attachment;
    }

    @Transactional(readOnly = true)
    public List<ChatService.AttachmentView> list(Long groupId, Student actor) {
        chat.requireMember(groupId, actor.getId());
        return attachments.findByGroupIdAndMessageIsNotNullOrderByIdDesc(groupId).stream().map(file ->
                new ChatService.AttachmentView(file.id, file.originalFileName, file.contentType, file.fileSize,
                        uploaderName(file), file.createdAt)).toList();
    }

    @Transactional(readOnly = true)
    public List<ChatService.AttachmentView> listForLecturer(Long groupId, Long accountId) {
        chat.requireLecturerMember(groupId, accountId);
        return attachments.findByGroupIdAndMessageIsNotNullOrderByIdDesc(groupId).stream().map(file ->
                new ChatService.AttachmentView(file.id, file.originalFileName, file.contentType, file.fileSize,
                        uploaderName(file), file.createdAt)).toList();
    }

    public ChatAttachment downloadForLecturer(Long groupId, Long attachmentId, Long accountId) {
        chat.requireLecturerMember(groupId, accountId);
        ChatAttachment attachment = attachments.findById(attachmentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!attachment.group.getId().equals(groupId) || attachment.message == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return attachment;
    }

    public byte[] content(ChatAttachment attachment) {
        return storage.read(Area.CHAT, attachment.storageKey);
    }
}
