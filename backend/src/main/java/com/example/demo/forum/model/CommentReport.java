package com.example.demo.forum.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "comment_reports")
public class CommentReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "comment_id")
    private Long commentId;

    @Column(name = "post_id")
    private Long postId;

    @Column(name = "document_id")
    private Long documentId;

    @Column(name = "reporter_id")
    private String reporterId;

    @Column(name = "reporter_name")
    private String reporterName;

    @Column(name = "reporter_role")
    private String reporterRole;

    @Column(name = "reason", columnDefinition = "NVARCHAR(MAX)", nullable = false)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private String status = "open";

    protected CommentReport() {
    }

    public static CommentReport document(Long documentId, String reporterId, String name, String role, String reason) {
        CommentReport report = new CommentReport(null, null, reporterId, name, role, reason);
        report.documentId = documentId;
        return report;
    }

    public CommentReport(Long commentId, Long postId, String reporterId, String reporterName,
                         String reporterRole, String reason) {
        this.commentId = commentId;
        this.postId = postId;
        this.reporterId = reporterId;
        this.reporterName = reporterName;
        this.reporterRole = reporterRole;
        this.reason = reason;
    }
}
