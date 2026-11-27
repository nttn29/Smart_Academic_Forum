package com.example.demo.forum.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "verified_answers")
public class VerifiedAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "post_id", nullable = false, unique = true)
    private Long postId;

    @Column(name = "comment_id")
    private Long commentId;

    @Column(name = "verified_by_lecturer_code", nullable = false)
    private String verifiedByLecturerCode;

    @Column(name = "lecturer_name", columnDefinition = "NVARCHAR(255)", nullable = false)
    private String lecturerName;

    @Column(name = "badge_text", columnDefinition = "NVARCHAR(255)", nullable = false)
    private String badgeText;

    @Lob
    @Column(columnDefinition = "NVARCHAR(MAX)", nullable = false)
    private String summary;

    @Lob
    @Column(name = "solution_steps", columnDefinition = "NVARCHAR(MAX)")
    private String solutionSteps;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt = LocalDateTime.now();

    public VerifiedAnswer() {}

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getPostId() { return postId; }
    public void setPostId(Long postId) { this.postId = postId; }

    public Long getCommentId() { return commentId; }
    public void setCommentId(Long commentId) { this.commentId = commentId; }

    public String getVerifiedByLecturerCode() { return verifiedByLecturerCode; }
    public void setVerifiedByLecturerCode(String verifiedByLecturerCode) { this.verifiedByLecturerCode = verifiedByLecturerCode; }

    public String getLecturerName() { return lecturerName; }
    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

    public String getBadgeText() { return badgeText; }
    public void setBadgeText(String badgeText) { this.badgeText = badgeText; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getSolutionSteps() { return solutionSteps; }
    public void setSolutionSteps(String solutionSteps) { this.solutionSteps = solutionSteps; }

    public LocalDateTime getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(LocalDateTime verifiedAt) { this.verifiedAt = verifiedAt; }
}
