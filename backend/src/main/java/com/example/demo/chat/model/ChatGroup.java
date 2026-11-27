package com.example.demo.chat.model;

import com.example.demo.student.auth.model.Student;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_groups")
public class ChatGroup {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(nullable = false, length = 100, columnDefinition = "NVARCHAR(100)")
    public String name;
    @Column(nullable = false, length = 20, unique = true)
    public String code;
    @Column(nullable = false, length = 500, columnDefinition = "NVARCHAR(500)")
    public String description;
    @Column(nullable = false, length = 100, columnDefinition = "NVARCHAR(100)")
    public String faculty;
    @Column(nullable = false)
    public boolean isPublic;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "created_by")
    public Student creator;
    @Column(name = "created_by_lecturer_account_id")
    public Long lecturerOwnerAccountId;
    @Column(name = "invite_token", length = 64)
    public String inviteToken;
    @Column(nullable = false)
    public Instant createdAt = Instant.now();
    public Long getId() { return id; }
}
