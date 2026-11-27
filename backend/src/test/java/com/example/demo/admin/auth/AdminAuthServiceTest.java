package com.example.demo.admin.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class AdminAuthServiceTest {
    private final com.example.demo.chat.auth.ChatTokenService tokens = new com.example.demo.chat.auth.ChatTokenService(new tools.jackson.databind.ObjectMapper(), "test-signing-key-at-least-32-bytes-long");
    @Test
    void loginRequiresConfiguredPasswordAndValidCredentials() {
        AdminAuthService unconfigured = new AdminAuthService("admin@example.test", "", tokens);
        assertThrows(ResponseStatusException.class, () -> unconfigured.login("admin@example.test", "anything"));
        AdminAuthService invalidEmail = new AdminAuthService("admin", "private-secret", tokens);
        assertThrows(ResponseStatusException.class, () -> invalidEmail.login("admin", "private-secret"));

        AdminAuthService configured = new AdminAuthService("admin@example.test", "private-secret", tokens);
        assertThrows(ResponseStatusException.class, () -> configured.login("admin@example.test", "12345678"));
        String token = configured.login("admin@example.test", "private-secret");
        assertTrue(configured.isAuthorized("Bearer " + token));
        configured.logout("Bearer " + token);
        assertFalse(configured.isAuthorized("Bearer " + token));
    }
}
