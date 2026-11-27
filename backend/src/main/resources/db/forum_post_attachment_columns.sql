-- Post attachments were added to the Post entity after some SQL Server databases
-- were created. Run this additive migration when JPA_DDL_AUTO=none.
USE SmartAcademicForumDB;
GO

SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID('dbo.posts', 'U') IS NULL
    THROW 50000, 'dbo.posts does not exist. Apply the forum schema first.', 1;

IF COL_LENGTH('dbo.posts', 'file_name') IS NULL
    ALTER TABLE dbo.posts ADD file_name NVARCHAR(255) NULL;

IF COL_LENGTH('dbo.posts', 'file_size') IS NULL
    ALTER TABLE dbo.posts ADD file_size NVARCHAR(255) NULL;

IF COL_LENGTH('dbo.posts', 'file_url') IS NULL
    ALTER TABLE dbo.posts ADD file_url NVARCHAR(MAX) NULL;

COMMIT TRANSACTION;
GO
