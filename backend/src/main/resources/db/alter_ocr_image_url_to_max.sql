USE SmartAcademicForumDB;
GO

IF COL_LENGTH('dbo.ocr_scans', 'image_url') IS NOT NULL
BEGIN
    ALTER TABLE dbo.ocr_scans
        ALTER COLUMN image_url NVARCHAR(MAX) NULL;
END;
GO
