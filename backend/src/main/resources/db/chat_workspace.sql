-- Apply once to SmartAcademicForumDB after confirming dbo.students(id) exists.
-- Additive migration: does not modify existing student/forum data.
IF OBJECT_ID(N'dbo.chat_groups', N'U') IS NULL
CREATE TABLE dbo.chat_groups (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL UNIQUE,
    description NVARCHAR(500) NOT NULL,
    faculty NVARCHAR(100) NOT NULL,
    is_public BIT NOT NULL,
    created_by BIGINT NOT NULL REFERENCES dbo.students(id),
    created_at DATETIMEOFFSET(6) NOT NULL
);

IF OBJECT_ID(N'dbo.chat_members', N'U') IS NULL
CREATE TABLE dbo.chat_members (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
    student_id BIGINT NOT NULL REFERENCES dbo.students(id),
    role VARCHAR(16) NOT NULL,
    joined_at DATETIMEOFFSET(6) NOT NULL,
    CONSTRAINT uq_chat_member UNIQUE(group_id, student_id)
);

IF OBJECT_ID(N'dbo.chat_messages', N'U') IS NULL
CREATE TABLE dbo.chat_messages (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
    sender_id BIGINT NOT NULL REFERENCES dbo.students(id),
    content NVARCHAR(2000) NULL,
    client_message_id VARCHAR(80) NOT NULL,
    created_at DATETIMEOFFSET(6) NOT NULL,
    CONSTRAINT uq_chat_message_retry UNIQUE(group_id, sender_id, client_message_id)
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_chat_message_history' AND object_id = OBJECT_ID(N'dbo.chat_messages'))
CREATE INDEX ix_chat_message_history ON dbo.chat_messages(group_id, id DESC);

IF OBJECT_ID(N'dbo.chat_attachments', N'U') IS NULL
CREATE TABLE dbo.chat_attachments (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
    uploaded_by BIGINT NOT NULL REFERENCES dbo.students(id),
    message_id BIGINT NULL REFERENCES dbo.chat_messages(id),
    original_file_name NVARCHAR(255) NOT NULL,
    storage_key VARCHAR(80) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    created_at DATETIMEOFFSET(6) NOT NULL
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_chat_attachment_message' AND object_id = OBJECT_ID(N'dbo.chat_attachments'))
CREATE INDEX ix_chat_attachment_message ON dbo.chat_attachments(message_id);
