package com.example.demo.auth;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ExceptionHandler;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
@RestController
public class AccountController {
    private final UserAccountService accounts;
    private final RegistrationService registration;
    private final AuthRateLimiter limits;
    private final StudentPasswordResetService passwordReset;
    private final TaskExecutor passwordResetExecutor;
    public AccountController(UserAccountService accounts, RegistrationService registration, AuthRateLimiter limits,
                             StudentPasswordResetService passwordReset,
                             @Qualifier("passwordResetExecutor") TaskExecutor passwordResetExecutor) {
        this.accounts = accounts; this.registration = registration; this.limits = limits; this.passwordReset = passwordReset;
        this.passwordResetExecutor = passwordResetExecutor;
    }
    @GetMapping("/api/auth/me") public Account me() { return Account.current(); }
    public record LoginRequest(String email, String identifier, String username, String password) {
        public String effectiveIdentifier() {
            if (email != null && !email.isBlank()) return email;
            if (identifier != null && !identifier.isBlank()) return identifier;
            return username;
        }
    }
    @PostMapping("/api/auth/account/login")
    public UserAccountService.Login login(@RequestBody LoginRequest request, HttpServletRequest http) {
        limits.check("login", http.getRemoteAddr(), 10, 60);
        return accounts.login(request.effectiveIdentifier(), request.password());
    }
    @PostMapping("/api/auth/account/register")
    public org.springframework.http.ResponseEntity<Map<String, String>> register(
            @RequestBody RegistrationService.RegisterRequest request, HttpServletRequest http) {
        limits.check("register", http.getRemoteAddr(), 5, 3600);
        registration.register(request);
        return org.springframework.http.ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("message", "Đã gửi mã OTP đến email trường."));
    }
    public record EmailRequest(String email) {}
    @PostMapping("/api/auth/account/resend-verification")
    public Map<String, String> resend(@RequestBody EmailRequest request, HttpServletRequest http) {
        limits.check("resend", http.getRemoteAddr(), 5, 3600);
        registration.resend(request.email());
        return Map.of("message", "Nếu tài khoản đang chờ xác thực, mã OTP mới sẽ được gửi.");
    }
    public record VerifyOtpRequest(String email, String otp) {}
    @PostMapping("/api/auth/account/verify-otp")
    public org.springframework.http.ResponseEntity<Map<String, String>> verifyOtp(
            @RequestBody VerifyOtpRequest request, HttpServletRequest http) {
        limits.check("verify-otp-ip", http.getRemoteAddr(), 20, 900);
        limits.check("verify-otp-email", request.email() == null ? "missing" : request.email().trim().toLowerCase(java.util.Locale.ROOT), 6, 90);
        return org.springframework.http.ResponseEntity.ok().header("Cache-Control", "no-store")
                .body(Map.of("setupToken", registration.verifyOtp(request.email(), request.otp())));
    }
    public record SetPasswordRequest(String setupToken, String password, String confirmPassword) {}
    @PostMapping("/api/auth/account/set-password")
    public Map<String, String> setPassword(@RequestBody SetPasswordRequest request) {
        registration.setPassword(request.setupToken(), request.password(), request.confirmPassword());
        return Map.of("message", "Tài khoản đã được kích hoạt. Vui lòng đăng nhập.");
    }
    public record PasswordResetCodeRequest(String identifier) {}
    @PostMapping("/api/auth/account/request-password-reset")
    public org.springframework.http.ResponseEntity<Map<String, String>> requestPasswordReset(
            @RequestBody PasswordResetCodeRequest request, HttpServletRequest http) {
        limits.check("password-reset-send-ip", http.getRemoteAddr(), 15, 900);
        String identifier = StudentPasswordResetService.normalizeIdentifier(request.identifier());
        limits.check("password-reset-send-identifier", identifier, 6, 3600);
        registration.validateConfiguration();
        try {
            passwordResetExecutor.execute(() -> sendPasswordResetCode(identifier));
        } catch (TaskRejectedException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ OTP đang bận. Vui lòng thử lại sau.");
        }
        return org.springframework.http.ResponseEntity.accepted().header("Cache-Control", "no-store")
                .body(Map.of("message", "Nếu tìm thấy tài khoản sinh viên đang hoạt động, mã OTP sẽ được gửi đến email đã đăng ký."));
    }
    private void sendPasswordResetCode(String identifier) {
        try {
            passwordReset.requestCode(identifier);
        } catch (DuplicateKeyException ignored) {
            // A concurrent request already reserved an OTP for this account.
        } catch (RuntimeException error) {
            String reason = error instanceof OtpServiceException otp ? otp.code() : error.getClass().getSimpleName();
            LoggerFactory.getLogger(AccountController.class).warn("Password reset mail failed: {}", reason);
        }
    }
    public record ResetPasswordRequest(String identifier, String otp, String password, String confirmPassword) {}
    @PostMapping("/api/auth/account/reset-password")
    public Map<String, String> resetPassword(@RequestBody ResetPasswordRequest request, HttpServletRequest http) {
        limits.check("password-reset-confirm-ip", http.getRemoteAddr(), 25, 900);
        String identifier = StudentPasswordResetService.normalizeIdentifier(request.identifier());
        if (!passwordReset.reset(identifier, request.otp(), request.password(), request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Mã OTP sai, đã hết hạn hoặc đã vượt quá số lần thử. Vui lòng gửi lại mã.");
        }
        return Map.of("message", "Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.");
    }
    @PostMapping("/api/auth/account/logout")
    public void logout(@RequestHeader("Authorization") String authorization) {
        accounts.authenticate(authorization);
        accounts.logout(authorization);
    }
    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<Map<String, Object>> authError(ResponseStatusException error) {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("message", error.getReason() == null ? "Yêu cầu không thành công." : error.getReason());
        if (error instanceof OtpServiceException otp) {
            body.put("code", otp.code());
            body.put("configuration", otp.configuration());
        }
        return org.springframework.http.ResponseEntity.status(error.getStatusCode())
                .body(body);
    }
}
