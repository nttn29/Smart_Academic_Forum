package com.example.demo.student.auth.api;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.example.demo.auth.UserAccountService;
import com.example.demo.student.auth.dto.LoginDto;
import com.example.demo.student.auth.repository.StudentRepository;
import com.example.demo.giangvien.repository.LecturerRepository;
import com.example.demo.chat.auth.ChatTokenService;
import org.junit.jupiter.api.Test;

class StudentAuthControllerTest {
    @Test void existingLoginEndpointDelegatesToUnifiedAccounts() {
        var accounts = mock(UserAccountService.class);
        when(accounts.login("student@example.test", "password")).thenReturn(
            new UserAccountService.Login("token", "student", "student@example.test", "Student", "S1", "", 1L));
        var controller = new StudentAuthController(mock(StudentRepository.class), mock(LecturerRepository.class), mock(ChatTokenService.class), accounts);
        var request = new LoginDto.Request();
        request.setStudentId("student@example.test"); request.setPassword("password");
        var response = controller.login(request);
        assertEquals("student", response.getBody().getRole());
        assertEquals("token", response.getBody().getChatToken());
    }
}
