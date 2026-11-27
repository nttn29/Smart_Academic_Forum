-- ============================================================================
-- SMART ACADEMIC FORUM - OCR DATABASE SETUP
-- Mục tiêu: Thiết lập toàn diện Database cho phân hệ OCR Snap to Find
-- ============================================================================

USE SmartAcademicForumDB;
GO

-- 1. BẢNG OCR_SCANS: Lưu trữ toàn bộ phiên quét OCR của sinh viên
IF OBJECT_ID('dbo.ocr_scans', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ocr_scans (
        id BIGINT IDENTITY(1,1) PRIMARY KEY,
        student_id VARCHAR(50) NOT NULL,
        title NVARCHAR(255) NULL,
        file_name NVARCHAR(255) NOT NULL,
        image_url NVARCHAR(MAX) NULL,
        file_size BIGINT NULL,
        extracted_text NVARCHAR(MAX) NOT NULL,
        corrected_text NVARCHAR(MAX) NULL,
        detected_subject_code VARCHAR(50) NULL,
        confidence_score FLOAT NULL DEFAULT 0.0,
        matched_posts_count INT NULL DEFAULT 0,
        is_favorite BIT NULL DEFAULT 0,
        notes NVARCHAR(500) NULL,
        is_deleted BIT NULL DEFAULT 0,
        keywords NVARCHAR(255) NULL,
        search_results_json NVARCHAR(MAX) NULL,
        created_at DATETIME2 NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME2 NULL DEFAULT CURRENT_TIMESTAMP
    );
END
ELSE
BEGIN
    -- Đảm bảo các cột kiểu dữ liệu lớn NVARCHAR(MAX)
    IF COL_LENGTH('dbo.ocr_scans', 'image_url') IS NOT NULL
        ALTER TABLE dbo.ocr_scans ALTER COLUMN image_url NVARCHAR(MAX) NULL;

    IF COL_LENGTH('dbo.ocr_scans', 'extracted_text') IS NOT NULL
        ALTER TABLE dbo.ocr_scans ALTER COLUMN extracted_text NVARCHAR(MAX) NULL;

    IF COL_LENGTH('dbo.ocr_scans', 'corrected_text') IS NOT NULL
        ALTER TABLE dbo.ocr_scans ALTER COLUMN corrected_text NVARCHAR(MAX) NULL;

    IF COL_LENGTH('dbo.ocr_scans', 'search_results_json') IS NOT NULL
        ALTER TABLE dbo.ocr_scans ALTER COLUMN search_results_json NVARCHAR(MAX) NULL;

    IF COL_LENGTH('dbo.ocr_scans', 'keywords') IS NULL
        ALTER TABLE dbo.ocr_scans ADD keywords NVARCHAR(255) NULL;
END
GO

-- 2. TẠO INDEX TỐI ƯU TRUY VẤN LỊCH SỬ OCR CHO SINH VIÊN
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_ocr_history_student' AND object_id = OBJECT_ID('dbo.ocr_scans'))
BEGIN
    CREATE NONCLUSTERED INDEX idx_ocr_history_student
    ON dbo.ocr_scans (student_id, is_deleted, is_favorite, created_at DESC);
END
GO

-- 3. STORED PROCEDURE: Tìm kiếm câu hỏi tương đồng dựa trên văn bản OCR
IF OBJECT_ID('dbo.sp_SearchSimilarOcrPosts', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_SearchSimilarOcrPosts;
GO

CREATE PROCEDURE dbo.sp_SearchSimilarOcrPosts
    @SearchKeyword NVARCHAR(500),
    @SubjectCode VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Tìm các bài viết có tiêu đề hoặc nội dung chứa từ khóa tương đồng
    SELECT TOP 5
        p.id,
        p.title,
        p.content,
        p.subject_code AS subjectCode,
        p.author_id AS authorId,
        p.author_name AS authorName,
        p.author_cohort AS authorCohort,
        p.author_avatar AS authorAvatar,
        p.upvotes_count AS upvotesCount,
        p.comments_count AS commentsCount,
        p.has_verified_answer AS hasVerifiedAnswer,
        va.lecturer_name AS verifiedBy,
        va.summary AS verifiedSummary,
        va.badge_text AS badgeText
    FROM dbo.posts p
    LEFT JOIN dbo.verified_answers va ON p.id = va.post_id
    WHERE (
        @SearchKeyword IS NULL OR @SearchKeyword = '' OR
        p.title LIKE N'%' + @SearchKeyword + N'%' OR
        p.content LIKE N'%' + @SearchKeyword + N'%' OR
        p.tags LIKE N'%' + @SearchKeyword + N'%'
    )
    AND (@SubjectCode IS NULL OR @SubjectCode = '' OR p.subject_code = @SubjectCode)
    ORDER BY
        p.has_verified_answer DESC,
        p.upvotes_count DESC,
        p.created_at DESC;
END;
GO
