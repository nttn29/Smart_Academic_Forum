package com.example.demo.diagnostics;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Order(1)
public class SqlServerBootstrap implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SqlServerBootstrap.class);
    private static final Pattern DB_NAME_PATTERN = Pattern.compile("(?i)(?:^|;)databaseName=([^;]+)");

    private final JdbcTemplate jdbc;
    private final String adminUsername;
    private final String adminPassword;

    public SqlServerBootstrap(
            JdbcTemplate jdbc,
            @Value("${admin.username:}") String adminUsername,
            @Value("${admin.password:}") String adminPassword
    ) {
        this.jdbc = jdbc;
        this.adminUsername = adminUsername == null ? "" : adminUsername.trim();
        this.adminPassword = adminPassword == null ? "" : adminPassword;
    }

    /**
     * Ensures the target SQL Server database exists before Spring creates the JPA EntityManagerFactory.
     * Safe no-op for non-SQL-Server URLs or when the database already exists.
     */
    public static void ensureDatabaseExists() {
        String dbUrl = envOrProp("DB_URL");
        String dbUser = envOrProp("DB_USERNAME");
        String dbPass = envOrProp("DB_PASSWORD");
        if (dbUrl == null || !dbUrl.toLowerCase(Locale.ROOT).startsWith("jdbc:sqlserver://")) {
            return;
        }
        if (dbUser == null || dbUser.isBlank() || dbPass == null || dbPass.isBlank()) {
            return;
        }
        Matcher matcher = DB_NAME_PATTERN.matcher(dbUrl);
        if (!matcher.find()) {
            return;
        }
        String dbName = matcher.group(1).trim();
        if (dbName.isEmpty() || !dbName.matches("^[A-Za-z0-9_]+$") || "master".equalsIgnoreCase(dbName)) {
            return;
        }
        String masterUrl = dbUrl.replaceAll("(?i)databaseName=[^;]+", "databaseName=master");
        int maxAttempts = 10;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try (Connection conn = DriverManager.getConnection(masterUrl, dbUser, dbPass);
                 Statement stmt = conn.createStatement()) {
                stmt.execute("IF DB_ID(N'" + dbName + "') IS NULL CREATE DATABASE [" + dbName + "]");
                log.info("Verified SQL Server database [{}] exists.", dbName);
                try (Connection dbConn = DriverManager.getConnection(dbUrl, dbUser, dbPass);
                     Statement dbStmt = dbConn.createStatement()) {
                    dbStmt.execute("""
                            IF OBJECT_ID(N'dbo.user_accounts', N'U') IS NULL
                            CREATE TABLE dbo.user_accounts (
                                id BIGINT IDENTITY(1,1) PRIMARY KEY,
                                email NVARCHAR(255) NOT NULL UNIQUE,
                                role VARCHAR(20) NOT NULL,
                                password_hash VARCHAR(255) NULL,
                                is_active BIT NOT NULL DEFAULT 1,
                                status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
                                activated_at DATETIME2 NULL,
                                last_login_at DATETIME2 NULL,
                                created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
                            )
                            """);
                }
                return;
            } catch (Exception ex) {
                log.warn("Waiting for SQL Server ({}/{}): {}", attempt, maxAttempts, ex.getMessage());
                if (attempt < maxAttempts) {
                    try {
                        Thread.sleep(3000L);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        return;
                    }
                }
            }
        }
    }

    private static String envOrProp(String key) {
        String val = System.getenv(key);
        return (val != null && !val.isBlank()) ? val : System.getProperty(key);
    }

    @Override
    public void run(ApplicationArguments args) {
        Boolean isSqlServer = jdbc.execute((ConnectionCallback<Boolean>) conn ->
                conn.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT).contains("sql server"));
        if (!Boolean.TRUE.equals(isSqlServer)) {
            return;
        }

        ensureAuthAndChatSchema();
        seedInitialAdminIfConfigured();
        seedDefaultSubjectsIfEmpty();
    }

    private void ensureAuthAndChatSchema() {
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.user_accounts', N'U') IS NULL
                CREATE TABLE dbo.user_accounts (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    email NVARCHAR(255) NOT NULL UNIQUE,
                    role VARCHAR(20) NOT NULL,
                    password_hash VARCHAR(255) NULL,
                    is_active BIT NOT NULL DEFAULT 1,
                    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
                    activated_at DATETIME2 NULL,
                    last_login_at DATETIME2 NULL,
                    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
                )
                """);
        jdbc.execute("IF COL_LENGTH('dbo.user_accounts', 'status') IS NULL ALTER TABLE dbo.user_accounts ADD status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'");
        jdbc.execute("IF COL_LENGTH('dbo.students', 'account_id') IS NULL ALTER TABLE dbo.students ADD account_id BIGINT NULL");
        jdbc.execute("IF COL_LENGTH('dbo.students', 'is_deleted') IS NULL ALTER TABLE dbo.students ADD is_deleted BIT NOT NULL DEFAULT 0");
        jdbc.execute("IF COL_LENGTH('dbo.lecturers', 'account_id') IS NULL ALTER TABLE dbo.lecturers ADD account_id BIGINT NULL");
        jdbc.execute("IF COL_LENGTH('dbo.lecturers', 'is_deleted') IS NULL ALTER TABLE dbo.lecturers ADD is_deleted BIT NOT NULL DEFAULT 0");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_users', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_users', 'account_id') IS NULL ALTER TABLE dbo.admin_users ADD account_id BIGINT NULL");

        jdbc.execute("""
                IF OBJECT_ID(N'dbo.account_verification_tokens', N'U') IS NULL
                CREATE TABLE dbo.account_verification_tokens (
                    account_id BIGINT NOT NULL PRIMARY KEY,
                    token_hash CHAR(64) NOT NULL UNIQUE,
                    expires_at DATETIME2 NOT NULL,
                    sent_at DATETIME2 NOT NULL,
                    consumed_at DATETIME2 NULL,
                    failed_attempts INT NOT NULL DEFAULT 0,
                    setup_token_hash CHAR(64) NULL,
                    setup_expires_at DATETIME2 NULL,
                    setup_consumed_at DATETIME2 NULL,
                    CONSTRAINT FK_account_verification_account FOREIGN KEY (account_id) REFERENCES dbo.user_accounts(id)
                )
                """);

        // Ensure Resource Hub columns on dbo.admin_documents
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','description') IS NULL ALTER TABLE dbo.admin_documents ADD description NVARCHAR(2000) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','category') IS NULL ALTER TABLE dbo.admin_documents ADD category NVARCHAR(255) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','tags') IS NULL ALTER TABLE dbo.admin_documents ADD tags NVARCHAR(1000) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','storage_key') IS NULL ALTER TABLE dbo.admin_documents ADD storage_key VARCHAR(255) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','content_type') IS NULL ALTER TABLE dbo.admin_documents ADD content_type VARCHAR(255) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','file_size') IS NULL ALTER TABLE dbo.admin_documents ADD file_size BIGINT NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','uploader_code') IS NULL ALTER TABLE dbo.admin_documents ADD uploader_code VARCHAR(255) NULL");
        jdbc.execute("IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NOT NULL AND COL_LENGTH('dbo.admin_documents','uploader_role') IS NULL ALTER TABLE dbo.admin_documents ADD uploader_role VARCHAR(255) NULL");

        // Ensure Chat tables & columns
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_groups', N'U') IS NULL
                CREATE TABLE dbo.chat_groups (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    name NVARCHAR(100) NOT NULL,
                    code VARCHAR(20) NOT NULL UNIQUE,
                    description NVARCHAR(500) NOT NULL,
                    faculty NVARCHAR(100) NOT NULL,
                    is_public BIT NOT NULL,
                    created_by BIGINT NULL REFERENCES dbo.students(id),
                    created_by_lecturer_account_id BIGINT NULL,
                    invite_token VARCHAR(64) NULL,
                    created_at DATETIMEOFFSET(6) NOT NULL
                )
                """);
        jdbc.execute("IF COL_LENGTH('dbo.chat_groups', 'created_by_lecturer_account_id') IS NULL ALTER TABLE dbo.chat_groups ADD created_by_lecturer_account_id BIGINT NULL");
        jdbc.execute("IF COL_LENGTH('dbo.chat_groups', 'invite_token') IS NULL ALTER TABLE dbo.chat_groups ADD invite_token VARCHAR(64) NULL");
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_group_invitations', N'U') IS NULL
                CREATE TABLE dbo.chat_group_invitations (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id) ON DELETE CASCADE,
                    recipient_id BIGINT NOT NULL,
                    recipient_role VARCHAR(16) NOT NULL,
                    created_at DATETIMEOFFSET(6) NOT NULL,
                    CONSTRAINT uq_chat_group_invitation UNIQUE (group_id, recipient_role, recipient_id)
                );

                IF OBJECT_ID(N'dbo.chat_members', N'U') IS NULL
                CREATE TABLE dbo.chat_members (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
                    student_id BIGINT NOT NULL REFERENCES dbo.students(id),
                    role VARCHAR(16) NOT NULL,
                    joined_at DATETIMEOFFSET(6) NOT NULL,
                    CONSTRAINT uq_chat_member UNIQUE(group_id, student_id)
                )
                """);
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_messages', N'U') IS NULL
                CREATE TABLE dbo.chat_messages (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
                    sender_id BIGINT NULL REFERENCES dbo.students(id),
                    sender_account_id BIGINT NULL REFERENCES dbo.user_accounts(id),
                    content NVARCHAR(2000) NULL,
                    client_message_id VARCHAR(80) NOT NULL,
                    created_at DATETIMEOFFSET(6) NOT NULL
                )
                """);
        jdbc.execute("IF COL_LENGTH('dbo.chat_messages', 'sender_account_id') IS NULL ALTER TABLE dbo.chat_messages ADD sender_account_id BIGINT NULL REFERENCES dbo.user_accounts(id)");
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_attachments', N'U') IS NULL
                CREATE TABLE dbo.chat_attachments (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
                    uploaded_by BIGINT NULL REFERENCES dbo.students(id),
                    uploaded_by_account_id BIGINT NULL,
                    message_id BIGINT NULL REFERENCES dbo.chat_messages(id),
                    original_file_name NVARCHAR(255) NOT NULL,
                    storage_key VARCHAR(80) NOT NULL,
                    content_type VARCHAR(100) NOT NULL,
                    file_size BIGINT NOT NULL,
                    created_at DATETIMEOFFSET(6) NOT NULL
                )
                """);
        jdbc.execute("IF COL_LENGTH('dbo.chat_attachments', 'uploaded_by_account_id') IS NULL ALTER TABLE dbo.chat_attachments ADD uploaded_by_account_id BIGINT NULL");
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_group_lecturers', N'U') IS NULL
                CREATE TABLE dbo.chat_group_lecturers (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    group_id BIGINT NOT NULL REFERENCES dbo.chat_groups(id),
                    account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
                    joined_at DATETIMEOFFSET(6) NOT NULL
                )
                """);
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_direct_conversations', N'U') IS NULL
                CREATE TABLE dbo.chat_direct_conversations (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    student_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
                    lecturer_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
                    created_at DATETIMEOFFSET(6) NOT NULL,
                    student_last_read_message_id BIGINT NULL,
                    lecturer_last_read_message_id BIGINT NULL,
                    CONSTRAINT uq_chat_direct_pair UNIQUE(student_account_id, lecturer_account_id)
                )
                """);
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_direct_messages', N'U') IS NULL
                CREATE TABLE dbo.chat_direct_messages (
                    id BIGINT IDENTITY(1,1) PRIMARY KEY,
                    conversation_id BIGINT NOT NULL REFERENCES dbo.chat_direct_conversations(id),
                    sender_account_id BIGINT NOT NULL REFERENCES dbo.user_accounts(id),
                    client_message_id VARCHAR(80) NOT NULL,
                    content NVARCHAR(2000) NOT NULL,
                    created_at DATETIMEOFFSET(6) NOT NULL,
                    CONSTRAINT uq_chat_direct_retry UNIQUE(conversation_id, sender_account_id, client_message_id)
                )
                """);
        jdbc.execute("""
                IF OBJECT_ID(N'dbo.chat_direct_attachments', N'U') IS NULL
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
                )
                """);
    }

    private void seedInitialAdminIfConfigured() {
        if (adminUsername.isBlank() || adminPassword.isBlank()) {
            return;
        }
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.user_accounts WHERE LOWER(email) = LOWER(?)",
                Integer.class,
                adminUsername
        );
        if (existing != null && existing > 0) {
            return;
        }
        String hash = new BCryptPasswordEncoder().encode(adminPassword);
        jdbc.update(
                "INSERT INTO dbo.user_accounts(email, role, password_hash, is_active, status, activated_at) VALUES (?, 'ADMIN', ?, 1, 'ACTIVE', CURRENT_TIMESTAMP)",
                adminUsername.toLowerCase(Locale.ROOT),
                hash
        );
        Long accountId = jdbc.queryForObject(
                "SELECT id FROM dbo.user_accounts WHERE LOWER(email) = LOWER(?)",
                Long.class,
                adminUsername
        );
        Integer adminProfileCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.admin_users WHERE LOWER(email) = LOWER(?)",
                Integer.class,
                adminUsername
        );
        if (adminProfileCount == null || adminProfileCount == 0) {
            jdbc.update(
                    "INSERT INTO dbo.admin_users(name, email, code, role, unit, joined_at, active, account_id) VALUES (N'Quản trị viên SAF', ?, 'ADMIN-01', 'admin', N'Đại học Duy Tân', CAST(GETDATE() AS date), 1, ?)",
                    adminUsername.toLowerCase(Locale.ROOT),
                    accountId
            );
        }
        log.info("Seeded initial ADMIN account for {}.", adminUsername);
    }

    private void seedDefaultSubjectsIfEmpty() {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM dbo.admin_subjects", Integer.class);
        if (count != null && count > 0) {
            return;
        }
        Object[][] defaults = {
                {"CMU-CS203", "Cơ sở dữ liệu", "Khoa Đào tạo Quốc tế", 0},
                {"CMU-CS311", "Cấu trúc dữ liệu & Giải thuật", "Khoa Đào tạo Quốc tế", 0},
                {"CMU-SE301", "Nhập môn Kỹ thuật Phần mềm", "Khoa Đào tạo Quốc tế", 0},
                {"CMU-SE450", "Kiến trúc Phần mềm", "Khoa Đào tạo Quốc tế", 0},
                {"AI302", "Trí tuệ Nhân tạo", "Khoa Công nghệ Thông tin", 0}
        };
        for (Object[] row : defaults) {
            jdbc.update(
                    "INSERT INTO dbo.admin_subjects(code, title, teacher, topic_count) VALUES (?, ?, ?, ?)",
                    row[0], row[1], row[2], row[3]
            );
        }
        log.info("Seeded {} default subjects into dbo.admin_subjects.", defaults.length);
    }
}
