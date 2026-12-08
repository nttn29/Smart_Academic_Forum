package com.example.demo.auth;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StudentPasswordResetService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern LETTER = Pattern.compile("[A-Za-z]");
    private static final Pattern DIGIT = Pattern.compile("[0-9]");
    private static final String STUDENT_PROFILE = """
            s.is_active = ?
            AND (s.account_id = a.id OR (s.account_id IS NULL AND LOWER(s.email) = LOWER(a.email)))
            """;
    private record StudentAccount(long id, long profileId, String email, String passwordHash) {}

    private final JdbcTemplate jdbc;
    private final RegistrationService otpMail;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public StudentPasswordResetService(JdbcTemplate jdbc, RegistrationService otpMail) {
        this.jdbc = jdbc;
        this.otpMail = otpMail;
    }

    static String normalizeIdentifier(String identifier) {
        String value = identifier == null ? "" : identifier.trim().toLowerCase(Locale.ROOT);
        if (value.isBlank() || value.length() > 255 || !value.matches("[^\\s@]+(?:@[^\\s@]+)?")) {
            throw bad("Vui lòng nhập email tài khoản hoặc mã số sinh viên hợp lệ.");
        }
        return value;
    }

    private StudentAccount findStudent(String identifier) {
        String match = identifier.contains("@") ? "LOWER(a.email) = ?" : "LOWER(s.student_id) = ?";
        var accounts = jdbc.query("""
                SELECT a.id, s.id, a.email, COALESCE(a.password_hash, '')
                FROM user_accounts a JOIN students s ON
                """ + STUDENT_PROFILE + """
                WHERE a.role = 'STUDENT' AND a.status = 'ACTIVE' AND a.is_active = ? AND
                """ + match, (row, index) -> new StudentAccount(
                row.getLong(1), row.getLong(2), row.getString(3), row.getString(4)), true, true, identifier);
        return accounts.size() == 1 ? accounts.getFirst() : null;
    }

    @Transactional
    public void requestCode(String identifier) {
        StudentAccount account = findStudent(identifier);
        if (account == null) return;

        String previousHash = jdbc.query(
                "SELECT token_hash FROM student_password_reset_tokens WHERE account_id = ?",
                (row, index) -> row.getString(1), account.id()).stream().findFirst().orElse(null);
        String otp;
        String tokenHash;
        do {
            otp = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
            tokenHash = otpHash(account, otp);
        } while (tokenHash.equals(previousHash));

        int saved = jdbc.update("""
                UPDATE student_password_reset_tokens
                SET token_hash = ?, sent_at = CURRENT_TIMESTAMP,
                    expires_at = DATEADD(minute, 5, CURRENT_TIMESTAMP),
                    consumed_at = NULL, failed_attempts = 0
                WHERE account_id = ? AND sent_at <= DATEADD(second, -60, CURRENT_TIMESTAMP)
                """, tokenHash, account.id());
        if (saved == 0 && previousHash == null) {
            saved = jdbc.update("""
                    INSERT INTO student_password_reset_tokens
                        (account_id, token_hash, sent_at, expires_at, failed_attempts)
                    SELECT ?, ?, CURRENT_TIMESTAMP, DATEADD(minute, 5, CURRENT_TIMESTAMP), 0
                    WHERE NOT EXISTS (SELECT 1 FROM student_password_reset_tokens WHERE account_id = ?)
                    """, account.id(), tokenHash, account.id());
        }
        if (saved == 0) return;
        otpMail.sendOtpEmail(account.email(), "Smart Academic Forum - Mã đặt lại mật khẩu",
                "Mã OTP của bạn: " + otp + "\nMã có hiệu lực 5 phút và chỉ dùng một lần.\n"
                        + "Nhập mã tại mục Quên mật khẩu trên trang đăng nhập. "
                        + "Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.");
    }

    @Transactional
    public boolean reset(String identifier, String otp, String password, String confirmation) {
        if (otp == null || !otp.matches("[0-9]{6}")) throw bad("Vui lòng nhập đủ 6 chữ số của mã OTP.");
        if (password == null || password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72
                || !password.equals(password.strip()) || !LETTER.matcher(password).find()
                || !DIGIT.matcher(password).find() || !password.equals(confirmation)) {
            throw bad("Mật khẩu cần ít nhất 12 ký tự, tối đa 72 byte, gồm chữ và số; xác nhận phải trùng khớp.");
        }
        StudentAccount account = findStudent(identifier);
        if (account == null) return false;

        int consumed = jdbc.update("""
                UPDATE student_password_reset_tokens SET consumed_at = CURRENT_TIMESTAMP
                WHERE account_id = ? AND token_hash = ? AND consumed_at IS NULL
                  AND expires_at > CURRENT_TIMESTAMP AND failed_attempts < 5
                """, account.id(), otpHash(account, otp));
        if (consumed != 1) {
            jdbc.update("""
                    UPDATE student_password_reset_tokens SET failed_attempts = failed_attempts + 1
                    WHERE account_id = ? AND consumed_at IS NULL
                      AND expires_at > CURRENT_TIMESTAMP AND failed_attempts < 5
                    """, account.id());
            return false;
        }

        String encoded = encoder.encode(password);
        int updated = jdbc.update("""
                UPDATE user_accounts SET password_hash = ?
                WHERE id = ? AND role = 'STUDENT' AND status = 'ACTIVE' AND is_active = ?
                  AND LOWER(email) = LOWER(?) AND COALESCE(password_hash, '') = ?
                """, encoded, account.id(), true, account.email(), account.passwordHash());
        int profileUpdated = jdbc.update("""
                UPDATE students SET password = ?
                WHERE id = ? AND is_active = ?
                  AND (account_id = ? OR (account_id IS NULL AND LOWER(email) = LOWER(?)))
                """, encoded, account.profileId(), true, account.id(), account.email());
        if (updated != 1 || profileUpdated != 1) throw bad("Tài khoản đã thay đổi. Vui lòng gửi lại mã OTP.");
        return true;
    }

    private String otpHash(StudentAccount account, String otp) {
        String credential = account.profileId() + ":" + account.email().toLowerCase(Locale.ROOT) + ":" + account.passwordHash();
        return otpMail.otpHash("saf-password-reset", account.id(), credential + ":" + otp);
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
