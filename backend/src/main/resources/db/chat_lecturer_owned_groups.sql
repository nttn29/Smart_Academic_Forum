-- Run on an existing SQL Server database when JPA_DDL_AUTO is not update.
IF COL_LENGTH('dbo.chat_groups', 'created_by_lecturer_account_id') IS NULL
    ALTER TABLE dbo.chat_groups ADD created_by_lecturer_account_id BIGINT NULL;
IF COL_LENGTH('dbo.chat_groups', 'invite_token') IS NULL
    ALTER TABLE dbo.chat_groups ADD invite_token VARCHAR(64) NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.chat_groups') AND name='created_by' AND is_nullable=0)
    ALTER TABLE dbo.chat_groups ALTER COLUMN created_by BIGINT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.chat_groups') AND name='ux_chat_groups_invite_token')
    CREATE UNIQUE INDEX ux_chat_groups_invite_token ON dbo.chat_groups(invite_token) WHERE invite_token IS NOT NULL;
