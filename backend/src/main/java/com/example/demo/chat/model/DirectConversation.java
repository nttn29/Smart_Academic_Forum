package com.example.demo.chat.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_direct_conversations", uniqueConstraints = @UniqueConstraint(columnNames = {"student_account_id", "lecturer_account_id"}))
public class DirectConversation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "student_account_id", nullable = false)
    public Long studentAccountId;
    @Column(name = "lecturer_account_id", nullable = false)
    public Long lecturerAccountId;
    @Column(nullable = false)
    public Instant createdAt = Instant.now();
    @Column(name = "student_last_read_message_id")
    public Long studentLastReadMessageId;
    @Column(name = "lecturer_last_read_message_id")
    public Long lecturerLastReadMessageId;
}
