-- Run once on SQL Server before starting the updated backend. Existing chat data is retained.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
IF OBJECT_ID(N'dbo.chat_direct_conversations', N'U') IS NULL
CREATE TABLE dbo.chat_direct_conversations (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    student_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
    lecturer_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
    created_at DATETIMEOFFSET(6) NOT NULL,
    student_last_read_message_id BIGINT NULL,
    lecturer_last_read_message_id BIGINT NULL,
    CONSTRAINT uq_chat_direct_pair UNIQUE(student_account_id, lecturer_account_id)
);

IF COL_LENGTH('dbo.chat_direct_conversations', 'student_last_read_message_id') IS NULL
ALTER TABLE dbo.chat_direct_conversations ADD student_last_read_message_id BIGINT NULL;
IF COL_LENGTH('dbo.chat_direct_conversations', 'lecturer_last_read_message_id') IS NULL
ALTER TABLE dbo.chat_direct_conversations ADD lecturer_last_read_message_id BIGINT NULL;

IF OBJECT_ID(N'dbo.chat_direct_messages', N'U') IS NULL
CREATE TABLE dbo.chat_direct_messages (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES dbo.chat_direct_conversations(id),
    sender_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
    client_message_id VARCHAR(80) NOT NULL,
    content NVARCHAR(2000) NOT NULL,
    created_at DATETIMEOFFSET(6) NOT NULL,
    CONSTRAINT uq_chat_direct_retry UNIQUE(conversation_id, sender_account_id, client_message_id)
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_direct_message_history' AND object_id = OBJECT_ID(N'dbo.chat_direct_messages'))
CREATE INDEX ix_direct_message_history ON dbo.chat_direct_messages(conversation_id, id DESC);

IF OBJECT_ID(N'dbo.chat_group_lecturers', N'U') IS NULL
CREATE TABLE dbo.chat_group_lecturers (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
    account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
    joined_at DATETIMEOFFSET(6) NOT NULL,
    CONSTRAINT uq_chat_group_lecturer UNIQUE(group_id, account_id)
);

IF COL_LENGTH('dbo.chat_messages', 'sender_account_id') IS NULL
ALTER TABLE dbo.chat_messages ADD sender_account_id BIGINT NULL REFERENCES dbo.user_accounts(id);

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.chat_messages') AND name = N'sender_id' AND is_nullable = 0)
ALTER TABLE dbo.chat_messages ALTER COLUMN sender_id BIGINT NULL;

GO

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'uq_chat_lecturer_message_retry' AND object_id = OBJECT_ID(N'dbo.chat_messages'))
CREATE UNIQUE INDEX uq_chat_lecturer_message_retry ON dbo.chat_messages(group_id, sender_account_id, client_message_id)
WHERE sender_account_id IS NOT NULL;
