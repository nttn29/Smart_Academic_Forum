-- Additive migration for lecturer group attachments and 1-1 direct chat attachments.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID(N'dbo.chat_attachments', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.chat_attachments', 'uploaded_by_account_id') IS NULL
        ALTER TABLE dbo.chat_attachments ADD uploaded_by_account_id BIGINT NULL;
    IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.chat_attachments') AND name = N'uploaded_by' AND is_nullable = 0)
        ALTER TABLE dbo.chat_attachments ALTER COLUMN uploaded_by BIGINT NULL;
END

IF OBJECT_ID(N'dbo.chat_direct_attachments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.chat_direct_attachments (
        id BIGINT IDENTITY(1,1) PRIMARY KEY,
        conversation_id BIGINT NOT NULL REFERENCES dbo.chat_direct_conversations(id),
        uploaded_by_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
        message_id BIGINT NULL REFERENCES dbo.chat_direct_messages(id),
        original_file_name NVARCHAR(255) NOT NULL,
        storage_key VARCHAR(80) NOT NULL,
        content_type VARCHAR(100) NOT NULL,
        file_size BIGINT NOT NULL,
        created_at DATETIMEOFFSET(6) NOT NULL
    );
END

IF OBJECT_ID(N'dbo.chat_direct_attachments', N'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_direct_attachment_message' AND object_id = OBJECT_ID(N'dbo.chat_direct_attachments'))
BEGIN
    CREATE INDEX ix_direct_attachment_message ON dbo.chat_direct_attachments(message_id);
END
