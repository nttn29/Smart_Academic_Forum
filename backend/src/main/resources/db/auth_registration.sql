-- Apply once to the existing SQL Server database before starting the updated backend.
-- Existing accounts remain active; no existing rows are deleted.
IF COL_LENGTH('dbo.user_accounts', 'status') IS NULL
    ALTER TABLE dbo.user_accounts ADD status VARCHAR(32) NOT NULL
        CONSTRAINT DF_user_accounts_status DEFAULT 'ACTIVE';
GO
IF COL_LENGTH('dbo.students', 'account_id') IS NULL
    ALTER TABLE dbo.students ADD account_id BIGINT NULL;
GO
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.students') AND name = 'password' AND is_nullable = 0)
    ALTER TABLE dbo.students ALTER COLUMN password VARCHAR(255) NULL;
GO
IF COL_LENGTH('dbo.lecturers', 'account_id') IS NULL
    ALTER TABLE dbo.lecturers ADD account_id BIGINT NULL;
GO
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.lecturers') AND name = 'password' AND is_nullable = 0)
    ALTER TABLE dbo.lecturers ALTER COLUMN password VARCHAR(255) NULL;
GO
IF OBJECT_ID('dbo.account_verification_tokens', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.account_verification_tokens (
        account_id BIGINT NOT NULL PRIMARY KEY,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME2 NOT NULL,
        sent_at DATETIME2 NOT NULL,
        consumed_at DATETIME2 NULL,
        failed_attempts INT NOT NULL CONSTRAINT DF_account_verification_failed_attempts DEFAULT 0,
        setup_token_hash CHAR(64) NULL,
        setup_expires_at DATETIME2 NULL,
        setup_consumed_at DATETIME2 NULL,
        CONSTRAINT FK_account_verification_account FOREIGN KEY (account_id)
            REFERENCES dbo.user_accounts(id)
    );
END;
GO
IF COL_LENGTH('dbo.account_verification_tokens', 'failed_attempts') IS NULL
    ALTER TABLE dbo.account_verification_tokens ADD failed_attempts INT NOT NULL
        CONSTRAINT DF_account_verification_failed_attempts DEFAULT 0;
IF COL_LENGTH('dbo.account_verification_tokens', 'setup_token_hash') IS NULL
    ALTER TABLE dbo.account_verification_tokens ADD setup_token_hash CHAR(64) NULL;
IF COL_LENGTH('dbo.account_verification_tokens', 'setup_expires_at') IS NULL
    ALTER TABLE dbo.account_verification_tokens ADD setup_expires_at DATETIME2 NULL;
IF COL_LENGTH('dbo.account_verification_tokens', 'setup_consumed_at') IS NULL
    ALTER TABLE dbo.account_verification_tokens ADD setup_consumed_at DATETIME2 NULL;
GO
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_account_verification_setup_hash' AND object_id = OBJECT_ID(N'dbo.account_verification_tokens'))
    CREATE UNIQUE INDEX ix_account_verification_setup_hash
        ON dbo.account_verification_tokens(setup_token_hash) WHERE setup_token_hash IS NOT NULL;
GO
IF OBJECT_ID('dbo.student_password_reset_tokens', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.student_password_reset_tokens (
        account_id BIGINT NOT NULL PRIMARY KEY,
        token_hash VARCHAR(64) NOT NULL,
        sent_at DATETIME2 NOT NULL,
        expires_at DATETIME2 NOT NULL,
        consumed_at DATETIME2 NULL,
        failed_attempts INT NOT NULL
    );
END;
GO
