package com.example.demo.auth;

import com.example.demo.admin.auth.AdminAuthService;
import com.example.demo.chat.auth.ChatTokenService;
import com.example.demo.student.auth.repository.StudentRepository;
import com.example.demo.giangvien.repository.LecturerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService {
    private final ChatTokenService tokens;
    private final AdminAuthService admins;
    private final StudentRepository students;
    private final LecturerRepository lecturers;
    private final UserAccountService userAccounts;
    public AccountService(ChatTokenService tokens, AdminAuthService admins, StudentRepository students, LecturerRepository lecturers, UserAccountService userAccounts) {
        this.tokens = tokens; this.admins = admins; this.students = students; this.lecturers = lecturers; this.userAccounts = userAccounts;
    }
    public Account authenticate(String header) {
        if (admins.isAuthorized(header)) return new Account(0L, "admin", "admin", "Quản trị viên", "", "");
        var claims = header != null && header.startsWith("Bearer ") ? tokens.claims(header.substring(7)) : null;
        if (claims == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        if (claims.path("account").asBoolean(false)) return userAccounts.authenticate(header);
        long id = Long.parseLong(claims.path("sub").asText());
        if ("lecturer".equals(claims.path("role").asText())) {
            var user = lecturers.findById(id).filter(l -> Boolean.TRUE.equals(l.getIsActive()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
            return new Account(id, user.getLecturerCode(), "lecturer", user.getFullName(), user.getAvatarUrl(), user.getFaculty());
        }
        if (!"student".equals(claims.path("role").asText("student"))) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var user = students.findById(id).filter(s -> Boolean.TRUE.equals(s.getIsActive()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        return new Account(id, user.getStudentId(), "student", user.getFullName(), user.getAvatarUrl(), user.getFaculty());
    }
}
