package com.example.demo.admin.api;

import com.example.demo.admin.auth.AdminAuthService;
import com.example.demo.admin.data.AdminStore;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminAuthService auth;
    private final AdminStore store;
    private final com.example.demo.auth.UserAccountService accounts;
    private final com.example.demo.auth.RegistrationService registration;

    public AdminController(AdminAuthService auth, AdminStore store, com.example.demo.auth.UserAccountService accounts,
                           com.example.demo.auth.RegistrationService registration) {
        this.auth = auth;
        this.store = store;
        this.accounts = accounts;
        this.registration = registration;
    }

    @PostMapping("/auth/login")
    public Map<String, String> login(@RequestBody LoginRequest request) {
        var login = accounts.login(request.username(), request.password());
        if (!"admin".equals(login.role())) {
            accounts.logout("Bearer " + login.token());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return Map.of("token", login.token(), "role", login.role());
    }

    @GetMapping("/auth/me")
    public Map<String, String> me() {
        return Map.of("role", "admin");
    }

    @PostMapping("/auth/logout")
    public void logout(@RequestHeader("Authorization") String authorization) {
        auth.logout(authorization);
        accounts.logout(authorization);
    }

    @GetMapping("/bootstrap")
    public Map<String, Object> bootstrap() {
        return store.snapshot();
    }

    @PatchMapping("/users/{id}/active")
    public Map<String, Object> setUserActive(@PathVariable long id, @RequestBody BooleanRequest body) {
        store.setUserActive(id, require(body.active()));
        return store.snapshot();
    }

    @PutMapping("/users/{id}")
    public Map<String, Object> updateUser(@PathVariable long id, @RequestBody AdminStore.UserRequest body) {
        store.updateUser(id, body);
        return store.snapshot();
    }

    @DeleteMapping("/users/{id}")
    public Map<String, Object> deleteUser(@PathVariable long id) {
        store.deleteUser(id);
        return store.snapshot();
    }

    @PostMapping("/lecturers")
    public org.springframework.http.ResponseEntity<Map<String, Object>> createLecturer(
            @RequestBody com.example.demo.auth.RegistrationService.LecturerRequest request) {
        registration.createLecturer(request);
        return org.springframework.http.ResponseEntity.status(HttpStatus.CREATED).body(store.snapshot());
    }

    @PatchMapping("/posts/{id}/moderation")
    public Map<String, Object> moderatePost(@PathVariable long id, @RequestBody ModerationRequest body) {
        store.moderatePost(id, body.status(), body.note());
        return store.snapshot();
    }

    @PatchMapping("/documents/{id}/hidden")
    public Map<String, Object> setDocumentHidden(@PathVariable long id, @RequestBody HiddenRequest body) {
        store.setDocumentHidden(id, require(body.hidden()));
        return store.snapshot();
    }

    @PostMapping("/reports/{id}/resolve")
    public Map<String, Object> resolveReport(@PathVariable long id, @RequestBody ResolveRequest body) {
        store.resolveReport(id, body.action());
        return store.snapshot();
    }

    @PatchMapping("/notifications/{id}/read")
    public Map<String, Object> setNotificationRead(@PathVariable long id, @RequestBody ReadRequest body) {
        store.setNotificationRead(id, require(body.read()));
        return store.snapshot();
    }

    @PostMapping("/notifications/read-all")
    public Map<String, Object> readAllNotifications() {
        store.markAllNotificationsRead();
        return store.snapshot();
    }

    @DeleteMapping("/notifications/read")
    public Map<String, Object> deleteReadNotifications() {
        store.deleteReadNotifications();
        return store.snapshot();
    }

    @DeleteMapping("/notifications/{id}")
    public Map<String, Object> deleteNotification(@PathVariable long id) {
        store.deleteNotification(id);
        return store.snapshot();
    }

    @PutMapping("/profile")
    public Map<String, Object> saveProfile(@RequestBody ProfileRequest profile) {
        store.saveProfile(profile.name(), profile.phone(), profile.unit());
        return store.snapshot();
    }

    @PutMapping("/settings")
    public Map<String, Object> saveSettings(@RequestBody Map<String, Object> settings) {
        store.saveSettings(settings);
        return store.snapshot();
    }

    private static boolean require(Boolean value) {
        if (value == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing boolean value");
        return value;
    }

    public record LoginRequest(String username, String password) {}
    public record BooleanRequest(Boolean active) {}
    public record HiddenRequest(Boolean hidden) {}
    public record ReadRequest(Boolean read) {}
    public record ModerationRequest(String status, String note) {}
    public record ResolveRequest(String action) {}
    public record ProfileRequest(String name, String phone, String unit) {}

    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<Map<String, String>> error(ResponseStatusException exception) {
        return org.springframework.http.ResponseEntity.status(exception.getStatusCode())
                .body(Map.of("message", exception.getReason() == null ? "Yêu cầu không thành công." : exception.getReason()));
    }
}
