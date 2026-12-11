package com.example.demo.admin.data;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import jakarta.annotation.PostConstruct;

@Repository
public class AdminStore {
    private static final Pattern STUDENT_CODE = Pattern.compile("[A-Za-z0-9]{4,24}");
    private static final Pattern LECTURER_CODE = Pattern.compile("[A-Za-z0-9_-]{2,50}");
    private static final Pattern EMAIL = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    public record UserRequest(String name, String code, String email, String unit,
                              String cohort, String degree, String department) {}
    private final JdbcTemplate jdbc;
    public AdminStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostConstruct
    public void initialize() {
        jdbc.execute("IF COL_LENGTH('dbo.students', 'is_deleted') IS NULL ALTER TABLE dbo.students ADD is_deleted BIT NOT NULL DEFAULT 0");
        jdbc.execute("IF COL_LENGTH('dbo.lecturers', 'is_deleted') IS NULL ALTER TABLE dbo.lecturers ADD is_deleted BIT NOT NULL DEFAULT 0");
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_users', N'U') IS NULL
            CREATE TABLE dbo.admin_users (
              id BIGINT IDENTITY(1,1) PRIMARY KEY,
              name NVARCHAR(150) NOT NULL, email NVARCHAR(255) NOT NULL UNIQUE,
              code NVARCHAR(50) NOT NULL, role VARCHAR(20) NOT NULL,
              unit NVARCHAR(255) NOT NULL, joined_at DATE NOT NULL,
              active BIT NOT NULL DEFAULT 1)
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_subjects', N'U') IS NULL
            CREATE TABLE dbo.admin_subjects (
              code NVARCHAR(30) PRIMARY KEY, title NVARCHAR(200) NOT NULL,
              teacher NVARCHAR(150) NOT NULL, topic_count INT NOT NULL DEFAULT 0)
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_posts', N'U') IS NULL
            CREATE TABLE dbo.admin_posts (
              id BIGINT IDENTITY(1,1) PRIMARY KEY,
              title NVARCHAR(300) NOT NULL, author NVARCHAR(150) NOT NULL,
              subject_code NVARCHAR(30) NOT NULL, body NVARCHAR(MAX) NOT NULL,
              status VARCHAR(20) NOT NULL, votes INT NOT NULL DEFAULT 0,
              report_count INT NOT NULL DEFAULT 0, note NVARCHAR(MAX) NULL,
              created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_documents', N'U') IS NULL
            CREATE TABLE dbo.admin_documents (
              id BIGINT IDENTITY(1,1) PRIMARY KEY,
              title NVARCHAR(300) NOT NULL, subject_code NVARCHAR(30) NOT NULL,
              teacher NVARCHAR(150) NOT NULL, file_name NVARCHAR(255) NOT NULL,
              size_mb DECIMAL(8,2) NOT NULL, downloads INT NOT NULL DEFAULT 0,
              hidden BIT NOT NULL DEFAULT 0,
              created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_reports', N'U') IS NULL
            CREATE TABLE dbo.admin_reports (
              id BIGINT IDENTITY(1,1) PRIMARY KEY,
              title NVARCHAR(300) NOT NULL, report_count INT NOT NULL,
              target_type VARCHAR(20) NOT NULL, target_id BIGINT NOT NULL,
              status VARCHAR(20) NOT NULL DEFAULT 'open',
              created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_notifications', N'U') IS NULL
            CREATE TABLE dbo.admin_notifications (
              id BIGINT IDENTITY(1,1) PRIMARY KEY,
              title NVARCHAR(250) NOT NULL, text NVARCHAR(500) NOT NULL,
              time_label NVARCHAR(80) NOT NULL, group_label NVARCHAR(40) NOT NULL,
              page VARCHAR(30) NOT NULL, is_read BIT NOT NULL DEFAULT 0)
            """);
        jdbc.execute("""
            IF OBJECT_ID(N'dbo.admin_preferences', N'U') IS NULL
            CREATE TABLE dbo.admin_preferences (
              id INT PRIMARY KEY, name NVARCHAR(150) NOT NULL,
              email NVARCHAR(255) NOT NULL, phone NVARCHAR(50) NOT NULL,
              unit NVARCHAR(255) NOT NULL, teacher BIT NOT NULL,
              hide BIT NOT NULL, verify BIT NOT NULL, email_enabled BIT NOT NULL,
              push_enabled BIT NOT NULL, ai BIT NOT NULL, suggest BIT NOT NULL,
              threshold INT NOT NULL)
            """);
        if (count("admin_preferences") == 0) {
            jdbc.update("""
                INSERT INTO dbo.admin_preferences
                (id,name,email,phone,unit,teacher,hide,verify,email_enabled,push_enabled,ai,suggest,threshold)
                VALUES (1,N'',N'',N'',N'',1,1,1,1,1,1,1,5)
                """);
        }
    }

    private int count(String table) {
        // Table names are internal constants, never request data.
        return jdbc.queryForObject("SELECT COUNT(*) FROM dbo." + table, Integer.class);
    }

    public Map<String, Object> snapshot() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("users", jdbc.queryForList("""
            SELECT id,full_name AS name,email,student_id AS code,'student' AS role,faculty AS unit,CAST(created_at AS date) AS joinedAt,is_active AS active,cohort,CAST(NULL AS NVARCHAR(255)) AS degree,CAST(NULL AS NVARCHAR(255)) AS department FROM dbo.students WHERE is_deleted=0
            UNION ALL SELECT -id,full_name,email,lecturer_code,'lecturer',faculty,CAST(created_at AS date),is_active,NULL,degree,department FROM dbo.lecturers WHERE is_deleted=0
            """));
        result.put("subjects", jdbc.queryForList("""
            SELECT s.code,s.title,s.teacher,s.topic_count AS topics,
            (SELECT COUNT(*) FROM dbo.posts p WHERE p.subject_code=s.code) AS posts,
            (SELECT COUNT(*) FROM dbo.admin_documents d WHERE d.subject_code=s.code AND d.storage_key IS NOT NULL) AS documents
            FROM dbo.admin_subjects s ORDER BY s.code
            """));
        result.put("posts", jdbc.queryForList("""
            SELECT id,title,author_name AS author,subject_code AS subject,content AS body,status,upvotes_count AS votes,
            (SELECT COUNT(*) FROM dbo.comment_reports r WHERE r.post_id=p.id) AS reports,'' AS note,created_at AS createdAt
            FROM dbo.posts p ORDER BY id DESC
            """));
        result.put("documents", jdbc.queryForList("""
            SELECT id,title,subject_code AS subject,teacher,file_name AS fileName,
            size_mb AS size,downloads,hidden,CASE WHEN storage_key IS NULL THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END AS available
            FROM dbo.admin_documents ORDER BY id
            """));
        result.put("reports", jdbc.queryForList("""
            SELECT r.id,COALESCE(d.title,p.title) AS title,1 AS count,CASE WHEN r.document_id IS NULL THEN 'post' ELSE 'document' END AS targetType,COALESCE(r.document_id,r.post_id) AS targetId,r.created_at AS createdAt,r.reason
            FROM dbo.comment_reports r LEFT JOIN dbo.posts p ON p.id=r.post_id LEFT JOIN dbo.admin_documents d ON d.id=r.document_id WHERE r.status='open' ORDER BY r.id
            """));
        result.put("notifications", jdbc.queryForList("""
            SELECT id,title,text,time_label AS time,group_label AS [group],page,is_read AS [read]
            FROM dbo.admin_notifications ORDER BY id
            """));
        result.put("profile", jdbc.queryForMap("""
            SELECT name,email,phone,unit FROM dbo.admin_preferences WHERE id=1
            """));
        result.put("settings", jdbc.queryForMap("""
            SELECT teacher,hide,verify,email_enabled AS email,push_enabled AS push,
            ai,suggest,threshold FROM dbo.admin_preferences WHERE id=1
            """));
        result.put("metrics", Map.of(
                "users", jdbc.queryForObject("SELECT (SELECT COUNT(*) FROM dbo.students WHERE is_deleted=0)+(SELECT COUNT(*) FROM dbo.lecturers WHERE is_deleted=0)", Integer.class),
                "posts", count("posts"),
                "documents", jdbc.queryForObject("SELECT COUNT(*) FROM dbo.admin_documents WHERE storage_key IS NOT NULL", Integer.class),
                "inactiveUsers", jdbc.queryForObject("SELECT (SELECT COUNT(*) FROM dbo.students WHERE is_active=0 AND is_deleted=0)+(SELECT COUNT(*) FROM dbo.lecturers WHERE is_active=0 AND is_deleted=0)", Integer.class),
                "pending", jdbc.queryForObject("SELECT COUNT(*) FROM dbo.posts WHERE status='pending'", Integer.class),
                "reports", jdbc.queryForObject("SELECT COUNT(*) FROM dbo.comment_reports WHERE status='open'", Integer.class)));
        result.put("activity", activity());
        return result;
    }

    private List<Map<String, Object>> activity() {
        List<Map<String, Object>> days = new ArrayList<>();
        for (int offset = 6; offset >= 0; offset--) {
            LocalDate day = LocalDate.now().minusDays(offset);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("day", day.toString());
            row.put("posts", jdbc.queryForObject(
                    "SELECT COUNT(*) FROM dbo.posts WHERE CAST(created_at AS date)=?", Integer.class, day));
            row.put("docs", jdbc.queryForObject(
                    "SELECT COUNT(*) FROM dbo.admin_documents WHERE storage_key IS NOT NULL AND CAST(created_at AS date)=?", Integer.class, day));
            days.add(row);
        }
        return days;
    }

    @Transactional
    public void setUserActive(long id, boolean active) {
        Map<String, Object> existing = requireExistingUser(id);
        Long accountId = accountId(existing, id < 0);
        String table = id < 0 ? "lecturers" : "students";
        if (active && accountId != null && jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_accounts WHERE id=? AND status='PENDING_VERIFICATION'", Integer.class, accountId) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tài khoản phải xác thực email và tạo mật khẩu trước khi kích hoạt.");
        requireUpdated(jdbc.update("UPDATE dbo." + table + " SET is_active=? WHERE id=?", active, Math.abs(id)));
        if (accountId != null) jdbc.update("UPDATE dbo.user_accounts SET is_active=? WHERE id=?", active, accountId);
    }

    @Transactional
    public void updateUser(long id, UserRequest request) {
        Map<String, Object> existing = requireExistingUser(id);
        if (request == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin người dùng không hợp lệ.");
        boolean lecturer = id < 0;
        String name = clean(request.name());
        String code = clean(request.code());
        String email = clean(request.email()).toLowerCase(Locale.ROOT);
        String unit = clean(request.unit());
        String extra = clean(lecturer ? request.degree() : request.cohort());
        String department = clean(request.department());
        Long accountId = accountId(existing, lecturer);
        if (name.isBlank() || name.length() > 255 || unit.isBlank() || unit.length() > 255
                || email.length() > 255 || !EMAIL.matcher(email).matches()
                || (!lecturer && (!email.endsWith("@dtu.edu.vn") || !STUDENT_CODE.matcher(code).matches() || extra.length() > 50))
                || (lecturer && (!LECTURER_CODE.matcher(code).matches() || extra.length() > 255 || department.length() > 255)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin người dùng không hợp lệ.");
        if (lecturer) code = code.toUpperCase(Locale.ROOT);
        String table = lecturer ? "lecturers" : "students";
        String codeColumn = lecturer ? "lecturer_code" : "student_id";
        if (jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_accounts WHERE LOWER(email)=? AND id<>COALESCE(?, -1)", Integer.class, email, accountId) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM dbo.students WHERE LOWER(email)=? AND NOT (?=0 AND id=?)", Integer.class, email, lecturer ? 1 : 0, Math.abs(id)) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM dbo.lecturers WHERE LOWER(email)=? AND NOT (?=1 AND id=?)", Integer.class, email, lecturer ? 1 : 0, Math.abs(id)) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM dbo." + table + " WHERE " + codeColumn + "=? AND id<>?", Integer.class, code, Math.abs(id)) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc mã số đã được sử dụng.");
        if (!email.equalsIgnoreCase((String) existing.get("email")) && accountId != null
                && jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_accounts WHERE id=? AND status='PENDING_VERIFICATION'", Integer.class, accountId) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tài khoản đang chờ xác thực email; hãy hoàn tất xác thực trước khi đổi email.");
        if (lecturer) jdbc.update("UPDATE dbo.lecturers SET full_name=?,lecturer_code=?,email=?,faculty=?,degree=?,department=? WHERE id=?",
                name, code, email, unit, extra.isBlank() ? null : extra, department.isBlank() ? null : department, Math.abs(id));
        else jdbc.update("UPDATE dbo.students SET full_name=?,student_id=?,email=?,faculty=?,cohort=? WHERE id=?",
                name, code, email, unit, extra.isBlank() ? null : extra, Math.abs(id));
        if (accountId != null)
            jdbc.update("UPDATE dbo.user_accounts SET email=? WHERE id=?", email, accountId);
    }

    @Transactional
    public void deleteUser(long id) {
        Map<String, Object> existing = requireExistingUser(id);
        Long accountId = accountId(existing, id < 0);
        String table = id < 0 ? "lecturers" : "students";
        jdbc.update("UPDATE dbo." + table + " SET is_deleted=1,is_active=0 WHERE id=?", Math.abs(id));
        if (accountId != null) {
            jdbc.update("UPDATE dbo.user_accounts SET is_active=0,status='DELETED' WHERE id=?", accountId);
            jdbc.update("DELETE FROM dbo.account_verification_tokens WHERE account_id=?", accountId);
        }
    }

    private Long accountId(Map<String, Object> user, boolean lecturer) {
        if (user.get("account_id") != null) return ((Number) user.get("account_id")).longValue();
        return jdbc.query("SELECT id FROM dbo.user_accounts WHERE email=? AND role=?", (row, index) -> row.getLong(1),
                user.get("email"), lecturer ? "LECTURER" : "STUDENT").stream().findFirst().orElse(null);
    }

    private Map<String, Object> requireExistingUser(long id) {
        if (id == 0 || id == Long.MIN_VALUE) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng.");
        String table = id < 0 ? "lecturers" : "students";
        return jdbc.queryForList("SELECT email,account_id FROM dbo." + table + " WHERE id=? AND is_deleted=0", Math.abs(id))
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
    }

    private static String clean(String value) { return value == null ? "" : value.trim(); }

    public void moderatePost(long id, String status, String note) {
        if (!"approved".equals(status) && !"rejected".equals(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be approved or rejected");
        }
        if ("rejected".equals(status) && (note == null || note.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A rejection note is required");
        }
        int updated = jdbc.update("""
            UPDATE dbo.posts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'
            """, status, id);
        if (updated == 0) {
            if (jdbc.queryForObject("SELECT COUNT(*) FROM dbo.posts WHERE id=?", Integer.class, id) == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài viết.");
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bài viết đã được kiểm duyệt. Chỉ bài đang chờ duyệt mới có thể xử lý.");
        }
    }

    public void setDocumentHidden(long id, boolean hidden) {
        requireUpdated(jdbc.update("UPDATE dbo.admin_documents SET hidden=? WHERE id=?", hidden, id));
    }

    @Transactional
    public void resolveReport(long id, String action) {
        if (!"dismiss".equals(action) && !"remove".equals(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Action must be dismiss or remove");
        }
        List<Map<String, Object>> reports = jdbc.queryForList("SELECT post_id,document_id FROM dbo.comment_reports WHERE id=? AND status='open'", id);
        if (reports.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if ("remove".equals(action)) {
            if (reports.getFirst().get("document_id") != null) jdbc.update("UPDATE dbo.admin_documents SET hidden=1 WHERE id=?", reports.getFirst().get("document_id"));
            else jdbc.update("UPDATE dbo.posts SET status='rejected' WHERE id=?", reports.getFirst().get("post_id"));
        }
        jdbc.update("UPDATE dbo.comment_reports SET status=? WHERE id=?", "dismiss".equals(action) ? "dismissed" : "removed", id);
    }

    public void setNotificationRead(long id, boolean read) {
        requireUpdated(jdbc.update("UPDATE dbo.admin_notifications SET is_read=? WHERE id=?", read, id));
    }

    public void markAllNotificationsRead() {
        jdbc.update("UPDATE dbo.admin_notifications SET is_read=1 WHERE is_read=0");
    }

    public void deleteNotification(long id) {
        requireUpdated(jdbc.update("DELETE FROM dbo.admin_notifications WHERE id=?", id));
    }

    public void deleteReadNotifications() {
        jdbc.update("DELETE FROM dbo.admin_notifications WHERE is_read=1");
    }

    public void saveProfile(String name, String phone, String unit) {
        if (name == null || name.isBlank() || name.length() > 150 ||
                phone == null || phone.length() > 50 || unit == null || unit.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid profile");
        }
        jdbc.update("UPDATE dbo.admin_preferences SET name=?,phone=?,unit=? WHERE id=1",
                name.trim(), phone.trim(), unit.trim());
    }

    public void saveSettings(Map<String, Object> settings) {
        int threshold;
        try {
            threshold = ((Number) settings.get("threshold")).intValue();
        } catch (RuntimeException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid threshold");
        }
        if (threshold < 1 || threshold > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Threshold must be between 1 and 100");
        }
        String[] keys = {"teacher", "hide", "verify", "email", "push", "ai", "suggest"};
        for (String key : keys) {
            if (!(settings.get(key) instanceof Boolean)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid setting: " + key);
            }
        }
        jdbc.update("""
            UPDATE dbo.admin_preferences SET teacher=?,hide=?,verify=?,email_enabled=?,
            push_enabled=?,ai=?,suggest=?,threshold=? WHERE id=1
            """, settings.get("teacher"), settings.get("hide"), settings.get("verify"),
                settings.get("email"), settings.get("push"), settings.get("ai"),
                settings.get("suggest"), threshold);
    }

    private static void requireUpdated(int rows) {
        if (rows == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Admin record not found");
    }
}
