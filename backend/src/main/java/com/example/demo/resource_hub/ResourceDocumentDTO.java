package com.example.demo.resource_hub;

import java.util.List;

/**
 * Data Transfer Object (DTO) chứa thông tin tài liệu trong Resource Hub.
 * Không sử dụng Entity hay JPA để đảm bảo độc lập với Database.
 */
public class ResourceDocumentDTO {

    private String originalFileName;
    private String description;
    private boolean hidden;
    private boolean available;
    public boolean isAvailable() { return available; }
    public void setAvailable(boolean value) { available = value; }
    private boolean canManage;
    private String uploaderRole;
    private int downloads;
    public int getDownloads() { return downloads; }
    public void setDownloads(int value) { downloads = value; }
    public boolean isCanManage() { return canManage; }
    public void setCanManage(boolean value) { canManage = value; }
    public String getUploaderRole() { return uploaderRole; }
    public void setUploaderRole(String value) { uploaderRole = value; }
    public String getOriginalFileName() { return originalFileName; }
    public void setOriginalFileName(String value) { originalFileName = value; }
    public String getDescription() { return description; }
    public void setDescription(String value) { description = value; }
    public boolean isHidden() { return hidden; }
    public void setHidden(boolean value) { hidden = value; }
    private String id;
    private String title;
    private String subjectCode;
    private String category;
    private List<String> tags;
    private String fileName;
    private String fileSize;
    private String uploadedBy;
    private String createdAt;

    public ResourceDocumentDTO() {
    }

    public ResourceDocumentDTO(String id, String title, String subjectCode, String category,
                               List<String> tags, String fileName, String fileSize,
                               String uploadedBy, String createdAt) {
        this.id = id;
        this.title = title;
        this.subjectCode = subjectCode;
        this.category = category;
        this.tags = tags;
        this.fileName = fileName;
        this.fileSize = fileSize;
        this.uploadedBy = uploadedBy;
        this.createdAt = createdAt;
    }

    // --- Getter và Setter ---

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSubjectCode() {
        return subjectCode;
    }

    public void setSubjectCode(String subjectCode) {
        this.subjectCode = subjectCode;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public String getFileName() {
        return fileName;
    }

    public void setFileName(String fileName) {
        this.fileName = fileName;
    }

    public String getFileSize() {
        return fileSize;
    }

    public void setFileSize(String fileSize) {
        this.fileSize = fileSize;
    }

    public String getUploadedBy() {
        return uploadedBy;
    }

    public void setUploadedBy(String uploadedBy) {
        this.uploadedBy = uploadedBy;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }
}

