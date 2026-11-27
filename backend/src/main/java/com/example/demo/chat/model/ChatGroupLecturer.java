package com.example.demo.chat.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_group_lecturers", uniqueConstraints = @UniqueConstraint(columnNames = {"group_id", "account_id"}))
public class ChatGroupLecturer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "group_id", nullable = false)
    public Long groupId;
    @Column(name = "account_id", nullable = false)
    public Long accountId;
    @Column(nullable = false)
    public Instant joinedAt = Instant.now();
}
