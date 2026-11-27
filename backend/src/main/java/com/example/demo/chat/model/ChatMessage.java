package com.example.demo.chat.model;

import com.example.demo.student.auth.model.Student;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_messages", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"group_id", "sender_id", "client_message_id"}),
        @UniqueConstraint(columnNames = {"group_id", "sender_account_id", "client_message_id"}) },
        indexes = @Index(name = "ix_chat_message_history", columnList = "group_id,id"))
public class ChatMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "group_id")
    public ChatGroup group;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "sender_id")
    public Student sender;
    @Column(name = "sender_account_id")
    public Long senderAccountId;
    @Column(columnDefinition = "NVARCHAR(2000)", length = 2000)
    public String content;
    @Column(name = "client_message_id", nullable = false, length = 80)
    public String clientMessageId;
    @Column(nullable = false)
    public Instant createdAt = Instant.now();
}
