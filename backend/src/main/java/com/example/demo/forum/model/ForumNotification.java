package com.example.demo.forum.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "forum_notifications",
        indexes = {
                @Index(name = "idx_forum_notifications_recipient_created", columnList = "recipient_code, created_at"),
                @Index(name = "idx_forum_notifications_created", columnList = "created_at")
        }
)
public class ForumNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "notification_type", nullable = false, length = 40)
    private String type;

    // NULL means broadcast to all students; non-null targets a specific student code.
    @Column(name = "recipient_code", length = 128)
    private String recipientCode;

    @Column(name = "actor_code", nullable = false, length = 128)
    private String actorCode;

    @Column(name = "actor_name", columnDefinition = "NVARCHAR(255)", nullable = false)
    private String actorName;

    @Column(name = "actor_role", nullable = false, length = 32)
    private String actorRole = "lecturer";

    @Column(name = "post_id")
    private Long postId;

    @Column(name = "comment_id")
    private Long commentId;

    @Column(name = "subject_code", length = 64)
    private String subjectCode;

    @Column(name = "title", columnDefinition = "NVARCHAR(300)", nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "NVARCHAR(1000)", nullable = false)
    private String description;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public ForumNotification() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getRecipientCode() { return recipientCode; }
    public void setRecipientCode(String recipientCode) { this.recipientCode = recipientCode; }

    public String getActorCode() { return actorCode; }
    public void setActorCode(String actorCode) { this.actorCode = actorCode; }

    public String getActorName() { return actorName; }
    public void setActorName(String actorName) { this.actorName = actorName; }

    public String getActorRole() { return actorRole; }
    public void setActorRole(String actorRole) { this.actorRole = actorRole; }

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }

    public Long getCommentId() { return commentId; }
    public void setCommentId(Long commentId) { this.commentId = commentId; }

    public String getSubjectCode() { return subjectCode; }
    public void setSubjectCode(String subjectCode) { this.subjectCode = subjectCode; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
