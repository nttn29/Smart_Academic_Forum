package com.example.demo.chat.model;

import com.example.demo.student.auth.model.Student;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "chat_members", uniqueConstraints = @UniqueConstraint(columnNames = {"group_id", "student_id"}))
public class ChatMember {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "group_id")
    public ChatGroup group;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "student_id")
    public Student student;
    @Column(nullable = false, length = 16)
    public String role = "MEMBER";
    @Column(nullable = false)
    public Instant joinedAt = Instant.now();
}
