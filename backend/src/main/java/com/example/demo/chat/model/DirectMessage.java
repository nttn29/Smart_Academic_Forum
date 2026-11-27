package com.example.demo.chat.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_direct_messages", uniqueConstraints = @UniqueConstraint(columnNames = {"conversation_id", "sender_account_id", "client_message_id"}),
        indexes = @Index(name = "ix_direct_message_history", columnList = "conversation_id,id"))
public class DirectMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "conversation_id")
    public DirectConversation conversation;
    @Column(name = "sender_account_id", nullable = false)
    public Long senderAccountId;
    @Column(name = "client_message_id", nullable = false, length = 80)
    public String clientMessageId;
    @Column(nullable = false, length = 2000, columnDefinition = "NVARCHAR(2000)")
    public String content;
    @Column(nullable = false)
    public Instant createdAt = Instant.now();
}
