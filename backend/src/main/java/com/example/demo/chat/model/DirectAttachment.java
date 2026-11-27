package com.example.demo.chat.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_direct_attachments")
public class DirectAttachment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "conversation_id")
    public DirectConversation conversation;
    @Column(name = "uploaded_by_account_id", nullable = false)
    public Long uploaderAccountId;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "message_id")
    public DirectMessage message;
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
