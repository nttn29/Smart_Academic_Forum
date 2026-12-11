package com.example.demo.student.auth.api;

import com.example.demo.auth.PasswordPolicy;
import com.example.demo.student.auth.dto.LoginDto;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import com.example.demo.chat.auth.ChatTokenService;

import java.util.Map;
import java.util.Optional;

import com.example.demo.giangvien.repository.LecturerRepository;
import com.example.demo.student.dto.UpdateProfileRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/api/student", "/api/auth"})
public class StudentAuthController {

    private final StudentRepository studentRepository;
    private final LecturerRepository lecturerRepository;
    private final ChatTokenService chatTokenService;
    private final com.example.demo.auth.UserAccountService accounts;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public StudentAuthController(StudentRepository studentRepository, LecturerRepository lecturerRepository,
                                 ChatTokenService chatTokenService, com.example.demo.auth.UserAccountService accounts) {
        this.studentRepository = studentRepository;
        this.lecturerRepository = lecturerRepository;
        this.chatTokenService = chatTokenService;
        this.accounts = accounts;
    }

    @PostMapping({"/login", "/lecturer/login"})
    public ResponseEntity<LoginDto.Response> login(@RequestBody LoginDto.Request request) {
        var account = accounts.login(request.getStudentId(), request.getPassword());
        if ("admin".equals(account.role())) {
            accounts.logout("Bearer " + account.token());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new LoginDto.Response(false, "Chọn đăng nhập quản trị."));
        }
        return ResponseEntity.ok(new LoginDto.Response(account));
    }

    @RequestMapping(path = {"/profile", "/update-profile"}, method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<?> updateStudentProfile(@RequestBody UpdateProfileRequest request) {
        if (request.getStudentId() == null || request.getStudentId().trim().isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "studentId không được để trống!"));
        }

        var account = com.example.demo.auth.Account.current();
        if (!account.code().equals(request.getStudentId().trim()) || !"student".equals(account.role())) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        Optional<Student> studentOpt = studentRepository.findByStudentId(request.getStudentId().trim());
        if (studentOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Không tìm thấy sinh viên với MSSV: " + request.getStudentId()));
        }

        Student student = studentOpt.get();
        if (request.getFullName() != null && !request.getFullName().trim().isEmpty()) {
            student.setFullName(request.getFullName().trim());
        }
        if (request.getFaculty() != null && !request.getFaculty().trim().isEmpty()) {
            student.setFaculty(request.getFaculty().trim());
        }
        if (request.getCohort() != null && !request.getCohort().trim().isEmpty()) {
            student.setCohort(request.getCohort().trim());
        }
        if (request.getAvatarUrl() != null && !request.getAvatarUrl().trim().isEmpty()) {
            student.setAvatarUrl(request.getAvatarUrl().trim());
        }
        studentRepository.save(student);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Cập nhật hồ sơ sinh viên vào Database thành công!",
                "studentId", student.getStudentId(),
                "fullName", student.getFullName(),
                "faculty", student.getFaculty(),
                "cohort", student.getCohort() == null ? "" : student.getCohort(),
                "avatarUrl", student.getAvatarUrl() == null ? "" : student.getAvatarUrl()));
    }

    @PostMapping({"/change-password", "/password"})
    public ResponseEntity<?> changePassword(@RequestBody Map<String, String> request) {
        String studentId = request.get("studentId");
        String currentPassword = request.get("currentPassword");
        String newPassword = request.get("newPassword");
        String confirmPassword = request.get("confirmPassword");

        if (studentId == null || studentId.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "MSSV không được để trống!"));
        }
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
            accounts.login(studentId.trim(), currentPassword);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Mật khẩu hiện tại không chính xác!"));
        }

        Optional<Student> studentOpt = studentRepository.findByStudentId(studentId.trim());
        if (studentOpt.isPresent()) {
            Student student = studentOpt.get();
            student.setPassword(passwordEncoder.encode(newPassword));
            studentRepository.save(student);
        }
        accounts.updatePassword(studentId.trim(), newPassword);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đổi mật khẩu thành công!"));
    }
}
