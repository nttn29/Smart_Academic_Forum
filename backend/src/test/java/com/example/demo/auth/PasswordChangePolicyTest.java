package com.example.demo.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.example.demo.giangvien.api.LecturerAuthController;
import com.example.demo.giangvien.repository.LecturerRepository;
import com.example.demo.student.auth.api.StudentAuthController;
import com.example.demo.student.auth.repository.StudentRepository;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

class PasswordChangePolicyTest {
    private static final String MINIMUM_VALID = "StudyAb!";
    private final UserAccountService accounts = mock(UserAccountService.class);
    private final StudentRepository students = mock(StudentRepository.class);
    private final LecturerRepository lecturers = mock(LecturerRepository.class);

    @AfterEach void clearRequest() { RequestContextHolder.resetRequestAttributes(); }

    @Test void verifiesLengthByteLimitAndRequiredCharacters() {
        assertTrue(PasswordPolicy.isValid(MINIMUM_VALID));
        assertFalse(PasswordPolicy.isValid("StudyA!"));
        assertFalse(PasswordPolicy.isValid("studyab!"));
        assertFalse(PasswordPolicy.isValid("Studyabc"));
        assertFalse(PasswordPolicy.isValid("Study ab"));
        assertTrue(PasswordPolicy.isValid("Đabcdef!"));
        assertFalse(PasswordPolicy.isValid(" " + MINIMUM_VALID));
        assertTrue(PasswordPolicy.isValid("A!" + "ế".repeat(23) + "x"));
        assertFalse(PasswordPolicy.isValid("A!" + "ế".repeat(24)));
    }

    @Test void studentChangeRejectsShortPasswordBeforeAnyWrites() {
        var controller = new StudentAuthController(students, lecturers, null, accounts);
        assertEquals(HttpStatus.BAD_REQUEST, controller.changePassword(request("StudyA!")).getStatusCode());
        verifyNoInteractions(students, accounts);
        assertEquals(HttpStatus.OK, controller.changePassword(request(MINIMUM_VALID)).getStatusCode());
        verify(accounts).login("STUDENT01", "Old123");
        verify(accounts).updatePassword("STUDENT01", MINIMUM_VALID);
    }

    @Test void lecturerChangeRejectsShortPasswordBeforeAnyWrites() {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, "LECTURER01", "lecturer", "Test", null, null));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        var controller = new LecturerAuthController(lecturers, null, accounts);
        assertEquals(HttpStatus.BAD_REQUEST, controller.changeLecturerPassword(request("StudyA!")).getStatusCode());
        verifyNoInteractions(lecturers, accounts);
        assertEquals(HttpStatus.OK, controller.changeLecturerPassword(request(MINIMUM_VALID)).getStatusCode());
        verify(accounts).login("LECTURER01", "Old123");
        verify(accounts).updatePassword("LECTURER01", MINIMUM_VALID);
    }

    private static Map<String, String> request(String password) {
        return Map.of("studentId", "STUDENT01", "currentPassword", "Old123",
                "newPassword", password, "confirmPassword", password);
    }
}
