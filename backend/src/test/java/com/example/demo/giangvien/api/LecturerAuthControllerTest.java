package com.example.demo.giangvien.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.example.demo.giangvien.model.Lecturer;
import com.example.demo.giangvien.repository.LecturerRepository;

class LecturerAuthControllerTest {
    private final LecturerRepository lecturers = mock(LecturerRepository.class);
    private final com.example.demo.auth.UserAccountService accounts = mock(com.example.demo.auth.UserAccountService.class);
    private final LecturerAuthController controller = new LecturerAuthController(lecturers, mock(com.example.demo.chat.auth.ChatTokenService.class), accounts);

    @Test
    void loginRejectsInvalidPassword() {
        when(accounts.login("lecturer@example.test", "wrong")).thenThrow(new org.springframework.web.server.ResponseStatusException(HttpStatus.UNAUTHORIZED));
        org.junit.jupiter.api.Assertions.assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> controller.login(Map.of("username", "lecturer@example.test", "password", "wrong")));
    }

    @Test
    void profileDoesNotReturnPassword() {
        Lecturer lecturer = new Lecturer();
        lecturer.setLecturerCode("L1");
        lecturer.setPassword("private-secret");
        when(lecturers.findByLecturerCode("L1")).thenReturn(Optional.of(lecturer));

        var response = controller.getLecturerProfile("L1");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        Map<?, ?> profile = (Map<?, ?>) response.getBody();
        assertFalse(profile.containsKey("password"));
        assertEquals("L1", profile.get("lecturerCode"));
    }

    @Test
    void correctLecturerPasswordStillLogsIn() {
        Lecturer lecturer = new Lecturer();
        lecturer.setLecturerCode("L1");
        lecturer.setPassword("private-secret");
        lecturer.setFullName("Nguyễn An");
        when(accounts.login("lecturer@example.test", "private-secret")).thenReturn(
            new com.example.demo.auth.UserAccountService.Login("token", "lecturer", "lecturer@example.test", "Nguyễn An", "L1", "", 1L));

        var response = controller.login(Map.of("username", "lecturer@example.test", "password", "private-secret"));
        assertEquals(HttpStatus.OK, response.getStatusCode());
        Map<?, ?> body = (Map<?, ?>) response.getBody();
        assertEquals("lecturer", body.get("role"));
    }
}
