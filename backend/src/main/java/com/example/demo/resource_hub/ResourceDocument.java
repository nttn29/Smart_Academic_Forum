package com.example.demo.resource_hub;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "admin_documents", indexes = @Index(name = "ix_resource_subject", columnList = "subject_code,id"))
public class ResourceDocument {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(nullable = false, columnDefinition = "NVARCHAR(300)")
    public String title;
    @Column(name = "subject_code", nullable = false, length = 30)
    public String subjectCode;
    @Column(nullable = false, columnDefinition = "NVARCHAR(150)")
    public String teacher;
    @Column(name = "file_name", nullable = false, columnDefinition = "NVARCHAR(255)")
    public String fileName;
    @Column(name = "size_mb", precision = 8, scale = 2)
    public BigDecimal sizeMb;
    public int downloads;
    public boolean hidden;
    public LocalDateTime createdAt = LocalDateTime.now(java.time.ZoneOffset.UTC);
    @Column(columnDefinition = "NVARCHAR(2000)")
    public String description;
    public String category;
    @Column(columnDefinition = "NVARCHAR(1000)")
    public String tags;
    public String storageKey;
    public String contentType;
    public Long fileSize;
    public String uploaderCode;
    public String uploaderRole;
}
