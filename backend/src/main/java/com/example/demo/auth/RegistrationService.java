package com.example.demo.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RegistrationService {
    private static final Pattern STUDENT_EMAIL = Pattern.compile("^[A-Za-z0-9._%+-]+@dtu\\.edu\\.vn$");
    private static final Pattern ACCOUNT_EMAIL = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern CODE = Pattern.compile("^[A-Za-z0-9]{4,24}$");
    private static final Pattern LECTURER_CODE = Pattern.compile("^[A-Za-z0-9_-]{2,50}$");
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final JavaMailSender mail;
    private final String from;
    private final String publicUrl;
    private final byte[] otpSecret;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    @Value("${auth.require-https:false}")
    private boolean requireHttps;
    @Value("${auth.brevo-api-key:}")
    private String brevoApiKey = "";
    @Value("${auth.resend-api-key:}")
    private String resendApiKey = "";

    public RegistrationService(JdbcTemplate jdbc, JavaMailSender mail,
            @Value("${auth.mail-from:}") String from, @Value("${auth.public-url:}") String publicUrl,
            @Value("${chat.jwt-secret:}") String otpSecret) {
        this.jdbc = jdbc; this.mail = mail;
        this.from = from.isBlank() && mail instanceof JavaMailSenderImpl smtp
                ? trim(smtp.getUsername()) : trim(from);
        this.publicUrl = trim(publicUrl).replaceAll("/+$", "");
        this.otpSecret = otpSecret.getBytes(StandardCharsets.UTF_8);
    }

    public record RegisterRequest(String fullName, String studentId, String email, String faculty, String cohort) {}
    public record LecturerRequest(String fullName, String lecturerCode, String email,
                                  String faculty, String degree, String department) {}

    @Transactional
    public void register(RegisterRequest request) {
        if (request == null) throw bad("Thông tin đăng ký không hợp lệ.");
        String email = normalize(request.email());
        String name = trim(request.fullName());
        String code = trim(request.studentId());
        String faculty = trim(request.faculty());
        String cohort = trim(request.cohort());
        if (!STUDENT_EMAIL.matcher(email).matches()) throw bad("Chỉ chấp nhận email @dtu.edu.vn.");
        if (!CODE.matcher(code).matches() || name.isBlank() || name.length() > 255
                || faculty.isBlank() || faculty.length() > 255 || cohort.length() > 50) throw bad("Thông tin sinh viên không hợp lệ.");
        validateConfiguration();
        try {
            if (registerDeletedStudent(email, code, name, faculty, cohort)) return;
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc MSSV đã được sử dụng.");
        }
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_accounts WHERE LOWER(email) = ?", Integer.class, email) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM students WHERE LOWER(email) = ? OR student_id = ?", Integer.class, email, code) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc MSSV đã được sử dụng.");
        try {
            long id = createPendingAccount(email, "STUDENT");
            jdbc.update("INSERT INTO students(student_id, password, full_name, email, faculty, cohort, account_id, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)",
                    code, pendingPasswordHash(), name, email, faculty, cohort.isBlank() ? null : cohort, id);
            send(id, email, "STUDENT");
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc MSSV đã được sử dụng.");
        }
    }

    /** Re-enroll the same verified identity with a new account, keeping old sessions revoked. */
    private boolean registerDeletedStudent(String email, String code, String name, String faculty, String cohort) {
        var profiles = jdbc.queryForList("""
                SELECT s.id, a.id AS old_account_id, a.status AS account_status, a.role AS account_role
                FROM students s LEFT JOIN user_accounts a
                  ON a.id = s.account_id OR (s.account_id IS NULL AND LOWER(a.email) = LOWER(s.email))
                WHERE LOWER(s.email) = ? AND s.student_id = ? AND s.is_deleted = 1
                """, email, code);
        if (profiles.size() != 1) return false;
        var profile = profiles.get(0);
        long profileId = ((Number) profile.get("id")).longValue();
        Number oldAccount = (Number) profile.get("old_account_id");
        if (oldAccount != null && (!"DELETED".equals(profile.get("account_status"))
                || !"STUDENT".equals(profile.get("account_role")))) return false;
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_accounts WHERE LOWER(email)=? AND id<>?",
                Integer.class, email, oldAccount == null ? -1L : oldAccount.longValue()) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM students WHERE (LOWER(email)=? OR student_id=?) AND id<>?",
                Integer.class, email, code, profileId) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM lecturers WHERE LOWER(email)=?", Integer.class, email) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc MSSV đã được sử dụng.");
        if (oldAccount != null) {
            String archivedEmail = "deleted-" + java.util.UUID.randomUUID() + "@deleted.invalid";
            int archived = jdbc.update("""
                    UPDATE user_accounts SET email=?,password_hash=NULL,is_active=0
                    WHERE id=? AND status='DELETED'
                    """, archivedEmail, oldAccount.longValue());
            if (archived != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "Trạng thái tài khoản đã thay đổi. Vui lòng thử lại.");
            jdbc.update("DELETE FROM account_verification_tokens WHERE account_id=?", oldAccount.longValue());
        }
        long newAccount = createPendingAccount(email, "STUDENT");
        int restored = jdbc.update("""
                UPDATE students SET full_name=?,faculty=?,cohort=?,password=?,account_id=?,is_active=0,is_deleted=0
                WHERE id=? AND is_deleted=1
                """, name, faculty, cohort.isBlank() ? null : cohort, pendingPasswordHash(), newAccount, profileId);
        if (restored != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "Tài khoản đã được đăng ký lại. Vui lòng kiểm tra email OTP.");
        send(newAccount, email, "STUDENT");
        return true;
    }

    @Transactional
    public void createLecturer(LecturerRequest request) {
        if (request == null) throw bad("Thông tin giảng viên không hợp lệ.");
        String email = normalize(request.email());
        String name = trim(request.fullName());
        String code = trim(request.lecturerCode()).toUpperCase(Locale.ROOT);
        String faculty = trim(request.faculty());
        String degree = trim(request.degree());
        String department = trim(request.department());
        if (email.length() > 255 || !ACCOUNT_EMAIL.matcher(email).matches()
                || !LECTURER_CODE.matcher(code).matches() || name.isBlank() || name.length() > 255
                || faculty.isBlank() || faculty.length() > 255 || degree.length() > 255 || department.length() > 255)
            throw bad("Thông tin giảng viên không hợp lệ.");
        validateConfiguration();
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_accounts WHERE LOWER(email) = ?", Integer.class, email) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM students WHERE LOWER(email) = ?", Integer.class, email) > 0
                || jdbc.queryForObject("SELECT COUNT(*) FROM lecturers WHERE LOWER(email) = ? OR lecturer_code = ?", Integer.class, email, code) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc mã giảng viên đã được sử dụng.");
        try {
            long id = createPendingAccount(email, "LECTURER");
            jdbc.update("INSERT INTO lecturers(lecturer_code, password, full_name, email, faculty, degree, department, role, account_id, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'lecturer', ?, 0, CURRENT_TIMESTAMP)",
                    code, pendingPasswordHash(), name, email, faculty, degree.isBlank() ? null : degree,
                    department.isBlank() ? null : department, id);
            send(id, email, "LECTURER");
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email hoặc mã giảng viên đã được sử dụng.");
        }
    }

    private long createPendingAccount(String email, String role) {
        GeneratedKeyHolder key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement(
                    "INSERT INTO user_accounts(email, role, password_hash, is_active, status) VALUES (?, ?, NULL, 0, 'PENDING_VERIFICATION')",
                    new String[]{"id"});
            statement.setString(1, email);
            statement.setString(2, role);
            return statement;
        }, key);
        return key.getKey().longValue();
    }

    private String pendingPasswordHash() {
        // Legacy profile columns may be NOT NULL. Activation still requires email OTP.
        return encoder.encode(HexFormat.of().formatHex(RANDOM.generateSeed(32)));
    }

    @Transactional
    public void resend(String rawEmail) {
        String email = normalize(rawEmail);
        if (email.length() > 255 || !ACCOUNT_EMAIL.matcher(email).matches()) throw bad("Email không hợp lệ.");
        var rows = jdbc.queryForList("SELECT id, role FROM user_accounts WHERE LOWER(email) = ? AND role IN ('STUDENT', 'LECTURER') AND status = 'PENDING_VERIFICATION' AND is_active = ?", email, false);
        if (rows.isEmpty()) return;
        long id = ((Number) rows.get(0).get("id")).longValue();
        Integer inCooldown = jdbc.queryForObject(
                "SELECT COUNT(*) FROM account_verification_tokens WHERE account_id = ? AND sent_at > DATEADD(second, -60, CURRENT_TIMESTAMP)",
                Integer.class, id);
        if (inCooldown != null && inCooldown > 0)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Vui lòng đợi 60 giây trước khi gửi lại.");
        send(id, email, (String) rows.get(0).get("role"));
    }

    private void send(long id, String email, String role) {
        validateConfiguration();
        String previousHash = jdbc.query("SELECT token_hash FROM account_verification_tokens WHERE account_id = ?",
                (row, index) -> row.getString(1).trim(), id).stream().findFirst().orElse(null);
        String otp;
        do { otp = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000)); }
        while (previousHash != null && previousHash.equals(otpHash(id, otp)));
        jdbc.update("DELETE FROM account_verification_tokens WHERE account_id = ?", id);
        jdbc.update("INSERT INTO account_verification_tokens(account_id, token_hash, expires_at, sent_at) VALUES (?, ?, DATEADD(second, 90, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP)",
                id, otpHash(id, otp));
        String subject = "Smart Academic Forum - Mã xác thực tài khoản";
        String body = "Mã OTP của bạn: " + otp + "\nMã gồm 6 chữ số, có hiệu lực 1 phút 30 giây và chỉ dùng một lần.\n"
                + "Nhập mã tại: " + publicUrl.replaceAll("/+$", "") + "/verify-otp\n"
                + ("LECTURER".equals(role)
                    ? "Tài khoản giảng viên do quản trị viên tạo. Nếu bạn không nhận ra yêu cầu, hãy liên hệ quản trị viên."
                    : "Nếu bạn không đăng ký, hãy bỏ qua email này. Xác thực email không xác minh MSSV của bạn.");
        sendOtpEmail(email, subject, body);
    }

    void sendOtpEmail(String email, String subject, String body) {
        if (!trim(brevoApiKey).isBlank()) {
            sendViaBrevo(email, subject, body);
            return;
        }
        if (!trim(resendApiKey).isBlank()) {
            sendViaResend(email, subject, body);
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject(subject);
        message.setText(body);
        try { mail.send(message); }
        catch (org.springframework.mail.MailAuthenticationException ex) {
            throw new OtpServiceException("OTP_SMTP_AUTH_FAILED",
                    "Máy chủ SMTP từ chối đăng nhập. Kiểm tra SMTP_USERNAME và SMTP_PASSWORD (App Password nếu dùng Gmail).", java.util.List.of());
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("OTP mail delivery failed ({})", ex.getClass().getSimpleName());
            throw new OtpServiceException("OTP_SMTP_DELIVERY_FAILED",
                    "Không gửi được email OTP. Kiểm tra kết nối SMTP, cổng, TLS và địa chỉ gửi trên Backend.", java.util.List.of());
        }
    }

    private void sendViaBrevo(String toEmail, String subject, String textBody) {
        String payload = "{\"sender\":{\"name\":\"Smart Academic Forum\",\"email\":\"" + jsonEscape(from) + "\"},"
                + "\"to\":[{\"email\":\"" + jsonEscape(toEmail) + "\"}],"
                + "\"subject\":\"" + jsonEscape(subject) + "\","
                + "\"textContent\":\"" + jsonEscape(textBody) + "\"}";
        sendHttpMail("Brevo", "https://api.brevo.com/v3/smtp/email", "api-key", trim(brevoApiKey), payload);
    }

    private void sendViaResend(String toEmail, String subject, String textBody) {
        String sender = "Smart Academic Forum <" + from + ">";
        String payload = "{\"from\":\"" + jsonEscape(sender) + "\","
                + "\"to\":[\"" + jsonEscape(toEmail) + "\"],"
                + "\"subject\":\"" + jsonEscape(subject) + "\","
                + "\"text\":\"" + jsonEscape(textBody) + "\"}";
        sendHttpMail("Resend", "https://api.resend.com/emails", "Authorization", "Bearer " + trim(resendApiKey), payload);
    }

    private void sendHttpMail(String provider, String url, String authHeader, String authValue, String jsonPayload) {
        try {
            var client = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(java.time.Duration.ofSeconds(10))
                    .build();
            var request = java.net.http.HttpRequest.newBuilder(java.net.URI.create(url))
                    .timeout(java.time.Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .header(authHeader, authValue)
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonPayload, StandardCharsets.UTF_8))
                    .build();
            var response = client.send(request, java.net.http.HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                org.slf4j.LoggerFactory.getLogger(getClass()).warn("{} API returned HTTP {}", provider, response.statusCode());
                if (response.statusCode() == 401 || response.statusCode() == 403) {
                    throw new OtpServiceException("OTP_SMTP_AUTH_FAILED",
                            provider + " từ chối API key hoặc địa chỉ gửi (HTTP " + response.statusCode() + "). Kiểm tra lại API key và SMTP_FROM.", java.util.List.of());
                }
                throw new OtpServiceException("OTP_SMTP_DELIVERY_FAILED",
                        "Không gửi được email OTP qua " + provider + " (HTTP " + response.statusCode() + ").", java.util.List.of());
            }
        } catch (OtpServiceException ex) {
            throw ex;
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("{} OTP mail delivery failed ({})", provider, ex.getClass().getSimpleName());
            throw new OtpServiceException("OTP_SMTP_DELIVERY_FAILED",
                    "Không kết nối được dịch vụ gửi email " + provider + ".", java.util.List.of());
        }
    }

    private static String jsonEscape(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder(raw.length() + 16);
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        return sb.toString();
    }

    public void validateConfiguration() {
        var missing = new java.util.ArrayList<String>();
        boolean usesHttpProvider = !trim(brevoApiKey).isBlank() || !trim(resendApiKey).isBlank();
        if (!usesHttpProvider && mail instanceof JavaMailSenderImpl smtp) {
            if (trim(smtp.getHost()).isBlank()) missing.add("SMTP_HOST");
            if (trim(smtp.getUsername()).isBlank()) missing.add("SMTP_USERNAME");
            if (trim(smtp.getPassword()).isBlank()) missing.add("SMTP_PASSWORD");
        }
        if (!ACCOUNT_EMAIL.matcher(from).matches()) missing.add("SMTP_FROM");
        if (otpSecret.length < 32) missing.add("CHAT_JWT_SECRET (ít nhất 32 byte)");
        try {
            java.net.URI uri = java.net.URI.create(publicUrl);
            boolean allowedScheme = "https".equals(uri.getScheme()) || !requireHttps && "http".equals(uri.getScheme());
            if (!allowedScheme || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getQuery() != null || uri.getFragment() != null) missing.add("AUTH_PUBLIC_URL");
        } catch (IllegalArgumentException error) { missing.add("AUTH_PUBLIC_URL"); }
        if (!missing.isEmpty()) throw new OtpServiceException("OTP_CONFIGURATION_MISSING",
                "Backend chưa sẵn sàng gửi OTP. Kiểm tra cấu hình " + String.join(", ", missing) + ".", missing);
    }

    @jakarta.annotation.PostConstruct
    void reportConfiguration() {
        try { validateConfiguration(); }
        catch (OtpServiceException error) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("{}", error.getReason());
        }
    }

    public String verifyOtp(String rawEmail, String otp) {
        if (otpSecret.length < 32) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cấu hình xác thực chưa sẵn sàng.");
        String email = normalize(rawEmail);
        if (!ACCOUNT_EMAIL.matcher(email).matches() || otp == null || !otp.matches("[0-9]{6}"))
            throw bad("Email hoặc mã OTP không hợp lệ.");
        var accounts = jdbc.queryForList("SELECT id FROM user_accounts WHERE LOWER(email) = ? AND role IN ('STUDENT', 'LECTURER') AND status = 'PENDING_VERIFICATION' AND is_active = ?", email, false);
        if (accounts.isEmpty()) throw bad("Mã OTP sai, đã hết hạn hoặc tài khoản không còn chờ xác thực.");
        long id = ((Number) accounts.get(0).get("id")).longValue();
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String setupToken = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        int verified = jdbc.update("""
                UPDATE account_verification_tokens
                SET consumed_at = CURRENT_TIMESTAMP, setup_token_hash = ?, setup_expires_at = DATEADD(second, 900, CURRENT_TIMESTAMP)
                WHERE account_id = ? AND token_hash = ? AND consumed_at IS NULL
                  AND expires_at > CURRENT_TIMESTAMP AND failed_attempts < 5
                """, hash(setupToken), id, otpHash(id, otp));
        if (verified != 1) {
            jdbc.update("""
                    UPDATE account_verification_tokens SET failed_attempts = failed_attempts + 1
                    WHERE account_id = ? AND consumed_at IS NULL AND expires_at > CURRENT_TIMESTAMP AND failed_attempts < 5
                    """, id);
            throw bad("Mã OTP sai, đã hết hạn hoặc đã vượt quá số lần thử. Vui lòng gửi lại mã.");
        }
        return setupToken;
    }

    @Transactional
    public void setPassword(String setupToken, String password, String confirmation) {
        if (password == null || password.length() < 12 || password.length() > 72
                || !password.matches(".*[A-Za-z].*") || !password.matches(".*[0-9].*") || !password.equals(confirmation))
            throw bad("Mật khẩu cần 12-72 ký tự, gồm chữ và số; xác nhận phải trùng khớp.");
        if (setupToken == null || !setupToken.matches("^[A-Za-z0-9_-]{43}$"))
            throw bad("Bạn cần xác thực OTP trước khi thiết lập mật khẩu.");
        String setupHash = hash(setupToken);
        int consumed = jdbc.update("""
                UPDATE account_verification_tokens SET setup_consumed_at = CURRENT_TIMESTAMP
                WHERE setup_token_hash = ? AND consumed_at IS NOT NULL AND setup_consumed_at IS NULL
                  AND setup_expires_at > CURRENT_TIMESTAMP
                """, setupHash);
        if (consumed != 1) throw bad("Phiên thiết lập mật khẩu không hợp lệ, đã dùng hoặc đã hết hạn.");
        String encoded = encoder.encode(password);
        int updated = jdbc.update("""
                UPDATE user_accounts SET password_hash = ?, is_active = ?, status = 'ACTIVE', activated_at = CURRENT_TIMESTAMP
                WHERE id = (SELECT account_id FROM account_verification_tokens WHERE setup_token_hash = ?)
                  AND status = 'PENDING_VERIFICATION' AND is_active = ?
                """, encoded, true, setupHash, false);
        if (updated != 1) throw bad("Tài khoản không còn chờ xác thực.");
        String role = jdbc.queryForObject("SELECT role FROM user_accounts WHERE id = (SELECT account_id FROM account_verification_tokens WHERE setup_token_hash = ?)", String.class, setupHash);
        String table = "LECTURER".equals(role) ? "lecturers" : "students";
        jdbc.update("UPDATE " + table + " SET password = ?, is_active = ? WHERE account_id = (SELECT account_id FROM account_verification_tokens WHERE setup_token_hash = ?)", encoded, true, setupHash);
    }

    private String otpHash(long accountId, String otp) {
        return otpHash("saf-otp", accountId, otp);
    }

    String otpHash(String purpose, long accountId, String otp) {
        if (otpSecret.length < 32) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cấu hình xác thực chưa sẵn sàng.");
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(otpSecret, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal((purpose + ":" + accountId + ":" + otp).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) { throw new IllegalStateException(ex); }
    }
    private static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception ex) { throw new IllegalStateException(ex); }
    }
    private static String trim(String value) { return value == null ? "" : value.trim(); }
    private static String normalize(String value) { return trim(value).toLowerCase(Locale.ROOT); }
    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
