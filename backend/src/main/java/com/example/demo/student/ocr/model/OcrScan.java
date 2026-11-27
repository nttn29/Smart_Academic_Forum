package com.example.demo.student.ocr.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "ocr_scans")
public class OcrScan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", nullable = false, length = 50)
    private String studentId;

    @Column(name = "title", columnDefinition = "NVARCHAR(255)")
    private String title;

    @Column(name = "file_name", columnDefinition = "NVARCHAR(255)", nullable = false)
    private String fileName;

    @Lob
    @Column(name = "image_url", columnDefinition = "NVARCHAR(MAX)")
    private String imageUrl;

    @Column(name = "file_size")
    private Long fileSize;

    @Lob
    @Column(name = "extracted_text", columnDefinition = "NVARCHAR(MAX)", nullable = false)
    private String extractedText;

    @Lob
    @Column(name = "corrected_text", columnDefinition = "NVARCHAR(MAX)")
    private String correctedText;

    @Column(name = "detected_subject_code", length = 50)
    private String detectedSubjectCode;

    @Column(name = "confidence_score")
    private Double confidenceScore;

    @Column(name = "matched_posts_count")
    private Integer matchedPostsCount = 0;

    @Column(name = "is_favorite")
    private Boolean isFavorite = false;

    @Column(name = "notes", columnDefinition = "NVARCHAR(500)")
    private String notes;

    @Column(name = "is_deleted")
    private Boolean isDeleted = false;

    @Column(name = "keywords", columnDefinition = "NVARCHAR(255)")
    private String keywords;

    @Lob
    @Column(name = "search_results_json", columnDefinition = "NVARCHAR(MAX)")
    private String searchResultsJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public OcrScan() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public Long getFileSize() { return fileSize; }
    public void setFileSize(Long fileSize) { this.fileSize = fileSize; }

    public String getExtractedText() { return extractedText; }
    public void setExtractedText(String extractedText) { this.extractedText = extractedText; }

    public String getCorrectedText() { return correctedText; }
    public void setCorrectedText(String correctedText) { this.correctedText = correctedText; }

    public String getDetectedSubjectCode() { return detectedSubjectCode; }
    public void setDetectedSubjectCode(String detectedSubjectCode) { this.detectedSubjectCode = detectedSubjectCode; }

    public Double getConfidenceScore() { return confidenceScore; }
    public void setConfidenceScore(Double confidenceScore) { this.confidenceScore = confidenceScore; }

    public Integer getMatchedPostsCount() { return matchedPostsCount; }
    public void setMatchedPostsCount(Integer matchedPostsCount) { this.matchedPostsCount = matchedPostsCount; }

    public Boolean getIsFavorite() { return isFavorite; }
    public void setIsFavorite(Boolean isFavorite) { this.isFavorite = isFavorite; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Boolean getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Boolean isDeleted) { this.isDeleted = isDeleted; }

    public String getKeywords() { return keywords; }
    public void setKeywords(String keywords) { this.keywords = keywords; }

    public String getSearchResultsJson() { return searchResultsJson; }
    public void setSearchResultsJson(String searchResultsJson) { this.searchResultsJson = searchResultsJson; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
