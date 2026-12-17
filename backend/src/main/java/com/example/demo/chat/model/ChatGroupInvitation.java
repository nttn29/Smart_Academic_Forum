package com.example.demo.chat.model;

import jakarta.persistence.*;
import java.time.Instant;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "chat_group_invitations", uniqueConstraints = @UniqueConstraint(
        columnNames = {"group_id", "recipient_role", "recipient_id"}))
public class ChatGroupInvitation {
    public enum RecipientRole { STUDENT, LECTURER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    public ChatGroup group;

    @Column(name = "recipient_id", nullable = false)
    public Long recipientId;

    @Enumerated(EnumType.STRING)
    @Column(name = "recipient_role", nullable = false, length = 16)
    public RecipientRole recipientRole;

    @Column(nullable = false)
    public Instant createdAt = Instant.now();
}
