-- Additive SQL Server migration. Run in SmartAcademicForumDB after backing up the database.
-- Existing metadata and uploaded files remain available for a reviewed import.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NULL
CREATE TABLE dbo.admin_documents (
 id BIGINT IDENTITY(1,1) PRIMARY KEY, title NVARCHAR(300) NOT NULL,
 subject_code NVARCHAR(30) NOT NULL, teacher NVARCHAR(150) NOT NULL,
 file_name NVARCHAR(255) NOT NULL, size_mb DECIMAL(8,2), downloads INT NOT NULL DEFAULT 0,
 hidden BIT NOT NULL DEFAULT 0, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
IF COL_LENGTH('dbo.admin_documents','description') IS NULL ALTER TABLE dbo.admin_documents ADD description NVARCHAR(2000) NULL;
IF COL_LENGTH('dbo.admin_documents','category') IS NULL ALTER TABLE dbo.admin_documents ADD category NVARCHAR(255) NULL;
IF COL_LENGTH('dbo.admin_documents','tags') IS NULL ALTER TABLE dbo.admin_documents ADD tags NVARCHAR(1000) NULL;
IF COL_LENGTH('dbo.admin_documents','storage_key') IS NULL ALTER TABLE dbo.admin_documents ADD storage_key VARCHAR(255) NULL;
IF COL_LENGTH('dbo.admin_documents','content_type') IS NULL ALTER TABLE dbo.admin_documents ADD content_type VARCHAR(255) NULL;
IF COL_LENGTH('dbo.admin_documents','file_size') IS NULL ALTER TABLE dbo.admin_documents ADD file_size BIGINT NULL;
IF COL_LENGTH('dbo.admin_documents','uploader_code') IS NULL ALTER TABLE dbo.admin_documents ADD uploader_code VARCHAR(255) NULL;
IF COL_LENGTH('dbo.admin_documents','uploader_role') IS NULL ALTER TABLE dbo.admin_documents ADD uploader_role VARCHAR(255) NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='ix_resource_subject' AND object_id=OBJECT_ID('dbo.admin_documents'))
CREATE INDEX ix_resource_subject ON dbo.admin_documents(subject_code,id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='uq_resource_storage' AND object_id=OBJECT_ID('dbo.admin_documents'))
EXEC('CREATE UNIQUE INDEX uq_resource_storage ON dbo.admin_documents(storage_key) WHERE storage_key IS NOT NULL');
IF OBJECT_ID(N'dbo.comment_reports', N'U') IS NOT NULL AND COL_LENGTH('dbo.comment_reports','status') IS NULL
ALTER TABLE dbo.comment_reports ADD status VARCHAR(255) NOT NULL CONSTRAINT df_report_status DEFAULT 'open';
IF OBJECT_ID(N'dbo.comment_reports', N'U') IS NOT NULL
ALTER TABLE dbo.comment_reports ALTER COLUMN comment_id BIGINT NULL;
IF OBJECT_ID(N'dbo.comment_reports', N'U') IS NOT NULL
ALTER TABLE dbo.comment_reports ALTER COLUMN post_id BIGINT NULL;
IF OBJECT_ID(N'dbo.comment_reports', N'U') IS NOT NULL AND COL_LENGTH('dbo.comment_reports','document_id') IS NULL
ALTER TABLE dbo.comment_reports ADD document_id BIGINT NULL;
IF OBJECT_ID('dbo.admin_subjects', 'U') IS NOT NULL
AND NOT EXISTS (SELECT 1 FROM dbo.admin_documents d WHERE NOT EXISTS (SELECT 1 FROM dbo.admin_subjects s WHERE s.code=d.subject_code))
AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='fk_resource_subject')
ALTER TABLE dbo.admin_documents WITH CHECK ADD CONSTRAINT fk_resource_subject FOREIGN KEY(subject_code) REFERENCES dbo.admin_subjects(code);
IF OBJECT_ID('dbo.forum_votes', 'U') IS NULL
CREATE TABLE dbo.forum_votes (
 id BIGINT IDENTITY(1,1) PRIMARY KEY,
 target_type VARCHAR(16) NOT NULL, target_id BIGINT NOT NULL, actor_key VARCHAR(255) NOT NULL,
 CONSTRAINT uq_forum_vote UNIQUE(target_type,target_id,actor_key)
);
