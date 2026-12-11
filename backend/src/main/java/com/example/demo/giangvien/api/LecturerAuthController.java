package com.example.demo.giangvien.api;

import com.example.demo.auth.PasswordPolicy;
import com.example.demo.giangvien.model.Lecturer;
import com.example.demo.giangvien.repository.LecturerRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping({"/api/lecturer", "/api/giangvien", "/api/lecturers"})
public class LecturerAuthController {
    private final LecturerRepository lecturerRepository;
    private final com.example.demo.chat.auth.ChatTokenService tokens;
    private final com.example.demo.auth.UserAccountService accounts;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @org.springframework.beans.factory.annotation.Autowired
    public LecturerAuthController(LecturerRepository lecturerRepository, com.example.demo.chat.auth.ChatTokenService tokens, com.example.demo.auth.UserAccountService accounts, org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.lecturerRepository = lecturerRepository;
        this.tokens = tokens;
        this.accounts = accounts;
        this.jdbc = jdbc;
    }

    public LecturerAuthController(LecturerRepository lecturerRepository, com.example.demo.chat.auth.ChatTokenService tokens, com.example.demo.auth.UserAccountService accounts) {
        this(lecturerRepository, tokens, accounts, null);
    }

    @GetMapping
    public java.util.List<Map<String, Object>> directory() {
        var lecturers = jdbc.query("""
                SELECT l.id, a.id, l.full_name, l.faculty, l.avatar_url, l.lecturer_code, l.degree, l.department FROM lecturers l
                JOIN user_accounts a ON a.role = 'LECTURER'
                  AND (l.account_id = a.id OR (l.account_id IS NULL AND l.email = a.email))
                WHERE l.is_active = ? AND a.is_active = ? AND a.status = 'ACTIVE'
                """, (row, index) -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.getLong(1)); item.put("accountId", row.getLong(2));
            item.put("name", row.getString(3)); item.put("faculty", row.getString(4));
            item.put("avatar", row.getString(5));
            item.put("code", row.getString(6));
            item.put("degree", row.getString(7));
            item.put("department", row.getString(8));
            return item;
        }, true, true);
        for (var lecturer : lecturers) {
            lecturer.put("subjects", jdbc.queryForList("""
                    SELECT code, title FROM admin_subjects
                    WHERE LOWER(LTRIM(RTRIM(teacher))) IN (LOWER(?), LOWER(?))
                    ORDER BY title
                    """, lecturer.get("code"), lecturer.get("name")));
        }
        return lecturers;
    }

    // API ĐĂNG NHẬP GIẢNG VIÊN (Hỗ trợ: /api/lecturer/login, /api/giangvien/login)
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, Object> body) {
        String email = String.valueOf(body.getOrDefault("email", body.getOrDefault("username", "")));
        String password = String.valueOf(body.getOrDefault("password", ""));
        var account = accounts.login(email, password);
        if (!"lecturer".equals(account.role())) {
            accounts.logout("Bearer " + account.token());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("success", false));
        }
        return ResponseEntity.ok(Map.of("success", true, "role", account.role(), "chatToken", account.token(),
                "studentId", account.studentId(), "fullName", account.fullName(), "faculty", account.faculty()));
    }

    // Lấy thông tin hồ sơ giảng viên
    @GetMapping({"/profile", "/me"})
    public ResponseEntity<?> getLecturerProfile(@RequestParam(required = false) String lecturerCode) {
        String code = lecturerCode != null ? lecturerCode.trim() : "";
        if (code.isEmpty()) {
            var current = com.example.demo.auth.Account.optional();
            if (current == null || !"lecturer".equals(current.role())) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
            }
            code = current.code();
        }
        Optional<Lecturer> lecturerOpt = lecturerRepository.findByLecturerCode(code);
        if (lecturerOpt.isEmpty()) {
            lecturerOpt = lecturerRepository.findByEmail(code);
        }
        if (lecturerOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Lecturer lecturer = lecturerOpt.get();
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", lecturer.getId());
        profile.put("lecturerCode", lecturer.getLecturerCode());
        profile.put("email", lecturer.getEmail());
        profile.put("fullName", lecturer.getFullName());
        profile.put("degree", lecturer.getDegree());
        profile.put("faculty", lecturer.getFaculty());
        profile.put("department", lecturer.getDepartment());
        profile.put("avatarUrl", lecturer.getAvatarUrl());
        profile.put("role", lecturer.getRole());
        profile.put("isActive", lecturer.getIsActive());
        profile.put("lastLoginAt", lecturer.getLastLoginAt());
        profile.put("createdAt", lecturer.getCreatedAt());
        return ResponseEntity.ok(profile);
    }

    @RequestMapping(path = {"/profile", "/update-profile"}, method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<?> updateLecturerProfile(@RequestBody Map<String, Object> request) {
        var account = com.example.demo.auth.Account.current();
        if (!"lecturer".equals(account.role())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Optional<Lecturer> lecturerOpt = lecturerRepository.findByLecturerCode(account.code());
        if (lecturerOpt.isEmpty()) {
            lecturerOpt = lecturerRepository.findByEmail(account.code());
        }
        if (lecturerOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Không tìm thấy hồ sơ giảng viên."));
        }

        Lecturer lecturer = lecturerOpt.get();
        String fullName = request.get("fullName") != null ? request.get("fullName").toString().trim() : "";
        String faculty = request.get("faculty") != null ? request.get("faculty").toString().trim() : "";
        String degree = request.get("degree") != null ? request.get("degree").toString().trim() : null;
        String department = request.get("department") != null ? request.get("department").toString().trim() : null;
        String avatarUrl = request.get("avatarUrl") != null ? request.get("avatarUrl").toString().trim() : null;

        if (!fullName.isEmpty()) lecturer.setFullName(fullName);
        if (!faculty.isEmpty()) lecturer.setFaculty(faculty);
        if (degree != null) lecturer.setDegree(degree);
        if (department != null) lecturer.setDepartment(department);
        if (avatarUrl != null && !avatarUrl.isEmpty()) lecturer.setAvatarUrl(avatarUrl);
        lecturerRepository.save(lecturer);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("message", "Cập nhật thông tin giảng viên thành công!");
        body.put("lecturerCode", lecturer.getLecturerCode());
        body.put("email", lecturer.getEmail() == null ? "" : lecturer.getEmail());
        body.put("fullName", lecturer.getFullName());
        body.put("faculty", lecturer.getFaculty() == null ? "" : lecturer.getFaculty());
        body.put("degree", lecturer.getDegree() == null ? "" : lecturer.getDegree());
        body.put("department", lecturer.getDepartment() == null ? "" : lecturer.getDepartment());
        body.put("avatarUrl", lecturer.getAvatarUrl() == null ? "" : lecturer.getAvatarUrl());
        return ResponseEntity.ok(body);
    }

    @PostMapping({"/change-password", "/password"})
    public ResponseEntity<?> changeLecturerPassword(@RequestBody Map<String, String> request) {
        var account = com.example.demo.auth.Account.current();
        if (!"lecturer".equals(account.role())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        String currentPassword = request.get("currentPassword");
        String newPassword = request.get("newPassword");
        String confirmPassword = request.get("confirmPassword");

        if (currentPassword == null || currentPassword.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập mật khẩu hiện tại!"));
        }
        if (!PasswordPolicy.isValid(newPassword)) {
            return ResponseEntity.badRequest().body(Map.of("message", PasswordPolicy.REQUIREMENTS));
        }
        if (!newPassword.equals(confirmPassword)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Mật khẩu xác nhận không khớp!"));
        }

        try {
            accounts.login(account.code(), currentPassword);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Mật khẩu hiện tại không chính xác!"));
        }

        Optional<Lecturer> lecturerOpt = lecturerRepository.findByLecturerCode(account.code());
        if (lecturerOpt.isEmpty()) lecturerOpt = lecturerRepository.findByEmail(account.code());
        if (lecturerOpt.isPresent()) {
            Lecturer lecturer = lecturerOpt.get();
            lecturer.setPassword(passwordEncoder.encode(newPassword));
            lecturerRepository.save(lecturer);
        }
        accounts.updatePassword(account.code(), newPassword);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đổi mật khẩu thành công!"));
    }
}
