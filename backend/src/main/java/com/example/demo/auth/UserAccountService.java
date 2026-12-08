package com.example.demo.auth;

import com.example.demo.chat.auth.ChatTokenService;
import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserAccountService {
    private static final Pattern BCRYPT_HASH = Pattern.compile("^\\$2[aby]?\\$[0-9]{2}\\$[./A-Za-z0-9]{53}$");
    private record Session(Instant expiresAt, String passwordHash) {}
    public record User(long id, String email, String role, String hash, boolean active, String status,
                       String name, String code, String faculty, String avatarUrl) {}
    public record Login(String token, String role, String email, String fullName, String studentId,
                        String faculty, long userId, String avatarUrl) {
        public Login(String token, String role, String email, String fullName, String studentId,
                     String faculty, long userId) {
            this(token, role, email, fullName, studentId, faculty, userId, "");
        }
    }
    private final JdbcTemplate jdbc;
    private final ChatTokenService tokens;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final AuthRateLimiter loginLimits = new AuthRateLimiter();

    public UserAccountService(JdbcTemplate jdbc, ChatTokenService tokens) {
        this.jdbc = jdbc;
        this.tokens = tokens;
    }

    @PostConstruct
    public void ensureAvatarColumns() {
        try {
            Boolean sqlServer = jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Boolean>) conn ->
                    conn.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT).contains("sql server"));
            if (!Boolean.TRUE.equals(sqlServer)) return;
            jdbc.execute("IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.students') AND name='avatar_url' AND max_length <> -1) ALTER TABLE dbo.students ALTER COLUMN avatar_url NVARCHAR(MAX) NULL");
            jdbc.execute("IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.lecturers') AND name='avatar_url' AND max_length <> -1) ALTER TABLE dbo.lecturers ALTER COLUMN avatar_url NVARCHAR(MAX) NULL");
        } catch (Exception ignored) {}
    }

    private User find(String where, Object... values) {
        return jdbc.query("""
                SELECT a.id, a.email, a.role, a.password_hash, a.is_active, a.status,
                       COALESCE(s.full_name, l.full_name, u.name),
                       COALESCE(s.student_id, l.lecturer_code, u.code),
                       COALESCE(s.faculty, l.faculty, u.unit),
                       COALESCE(s.avatar_url, l.avatar_url, '')
                FROM user_accounts a
                LEFT JOIN students s ON (s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email)) AND a.role = 'STUDENT'
                LEFT JOIN lecturers l ON (l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email)) AND a.role = 'LECTURER'
                LEFT JOIN admin_users u ON (u.account_id = a.id OR (u.account_id IS NULL AND u.email = a.email)) AND a.role = 'ADMIN'
                WHERE
                """ + where, (row, number) -> new User(row.getLong(1), row.getString(2),
                row.getString(3), row.getString(4), row.getBoolean(5), row.getString(6), row.getString(7),
                row.getString(8), row.getString(9), row.getString(10)), values).stream().findFirst().orElse(null);
    }

    public Login login(String identifier, String password) {
        String rateKey = identifier == null ? "" : identifier.trim().toLowerCase(java.util.Locale.ROOT);
        loginLimits.check("account-login", rateKey, 10, 60);
        boolean invalidWhitespace = identifier == null || identifier.isEmpty()
                || identifier.chars().anyMatch(Character::isWhitespace)
                || password == null || password.isEmpty()
                || !password.equals(password.trim());
        User user = invalidWhitespace ? null : find("LOWER(a.email) = ? OR s.student_id = ? OR l.lecturer_code = ?",
                identifier.toLowerCase(java.util.Locale.ROOT), identifier, identifier);
        String storedHash = user == null ? null : user.hash();
        boolean usesBcrypt = storedHash != null && BCRYPT_HASH.matcher(storedHash).matches();
        boolean passwordMatches = !invalidWhitespace && storedHash != null
                && (usesBcrypt ? encoder.matches(password, storedHash) : password.equals(storedHash));
        if (user == null || !user.active() || !"ACTIVE".equals(user.status()) || !passwordMatches) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email, mã số hoặc mật khẩu không hợp lệ, hoặc tài khoản chưa kích hoạt.");
        }
        if (!usesBcrypt) {
            try {
                String upgradedHash = encoder.encode(password);
                if (jdbc.update("UPDATE user_accounts SET password_hash = ? WHERE id = ? AND password_hash = ?",
                        upgradedHash, user.id(), storedHash) == 1) storedHash = upgradedHash;
            } catch (Exception ignored) {}
        }
        String role = user.role().toLowerCase(java.util.Locale.ROOT);
        if (!java.util.Set.of("student", "lecturer", "admin").contains(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        String token = tokens.issueAccount(user.id(), role);
        if (token == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_JWT_SECRET chưa được cấu hình.");
        Instant now = Instant.now();
        sessions.entrySet().removeIf(entry -> !now.isBefore(entry.getValue().expiresAt()));
        sessions.put(token, new Session(now.plusSeconds(28800), storedHash));
        jdbc.update("UPDATE user_accounts SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?", user.id());
        return new Login(token, role, user.email(), user.name() == null ? user.email() : user.name(),
                user.code() == null ? user.email() : user.code(), user.faculty() == null ? "" : user.faculty(),
                user.id(), user.avatarUrl() == null ? "" : user.avatarUrl());
    }

    public Account authenticate(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        String token = authorization.substring(7);
        Session session = sessions.get(token);
        var claims = tokens.claims(token);
        if (session == null || !Instant.now().isBefore(session.expiresAt()) || claims == null || !claims.path("account").asBoolean(false)) {
            sessions.remove(token);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        User user = find("a.id = ?", claims.path("sub").asLong());
        if (user == null || !user.active() || !"ACTIVE".equals(user.status()) || !user.role().equalsIgnoreCase(claims.path("role").asText())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        if (!session.passwordHash().equals(user.hash())) {
            sessions.remove(token);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return new Account(user.id(), user.code() == null ? user.email() : user.code(),
                user.role().toLowerCase(java.util.Locale.ROOT), user.name() == null ? user.email() : user.name(),
                user.avatarUrl() == null ? "" : user.avatarUrl(), user.faculty() == null ? "" : user.faculty());
    }

    public void logout(String authorization) {
        if (authorization != null && authorization.startsWith("Bearer ")) sessions.remove(authorization.substring(7));
    }

    public void updatePassword(String emailOrCode, String newPassword) {
        if (emailOrCode == null || newPassword == null) return;
        String identifier = emailOrCode.trim();
        String hash = encoder.encode(newPassword);
        jdbc.update("""
            UPDATE user_accounts SET password_hash = ?
            WHERE id IN (
                SELECT a.id FROM user_accounts a
                LEFT JOIN students s ON s.account_id = a.id OR (s.account_id IS NULL AND s.email = a.email)
                LEFT JOIN lecturers l ON l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email)
                WHERE a.email = ? OR s.student_id = ? OR l.lecturer_code = ?
            )
            """, hash, identifier, identifier, identifier);
    }
}
