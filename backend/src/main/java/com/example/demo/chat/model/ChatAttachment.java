package com.example.demo.chat.model;

import com.example.demo.student.auth.model.Student;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_attachments")
public class ChatAttachment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "group_id")
    public ChatGroup group;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "uploaded_by")
    public Student uploader;
    @Column(name = "uploaded_by_account_id")
    public Long uploaderAccountId;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "message_id")
    public ChatMessage message;
    @Column(nullable = false, length = 255, columnDefinition = "NVARCHAR(255)")
    public String originalFileName;
    @Column(nullable = false, length = 80)
    public String storageKey;
    @Column(nullable = false, length = 100)
    public String contentType;
    @Column(nullable = false)
    public long fileSize;
    @Column(nullable = false)
    public Instant createdAt = Instant.now();
}
