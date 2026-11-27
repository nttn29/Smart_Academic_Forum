package com.example.demo.admin.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminAuthService {
    private final String username;
    private final String password;
    private final com.example.demo.chat.auth.ChatTokenService tokens;
    private final Map<String, Instant> sessions = new ConcurrentHashMap<>();

    public AdminAuthService(@Value("${admin.username:}") String username,
                            @Value("${admin.password:}") String password, com.example.demo.chat.auth.ChatTokenService tokens) {
        this.username = username;
        this.password = password;
        this.tokens = tokens;
    }

    public String login(String submittedUsername, String submittedPassword) {
        if (password.isBlank() || !username.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "ADMIN_USERNAME must be an email and ADMIN_PASSWORD must be configured");
        }
        if (submittedUsername == null || submittedPassword == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid admin credentials");
        }
        boolean validUsername = constantTimeEquals(username, submittedUsername);
        boolean validPassword = constantTimeEquals(password, submittedPassword);
        if (!(validUsername & validPassword)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid admin credentials");
        }
        String token = tokens.issue(0L, "admin");
        if (token == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_JWT_SECRET must be configured");
        Instant now = Instant.now();
        sessions.entrySet().removeIf(entry -> !now.isBefore(entry.getValue()));
        sessions.put(token, now.plus(8, ChronoUnit.HOURS));
        return token;
    }

    public boolean isAuthorized(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) return false;
        String token = authorization.substring(7);
        Instant expiresAt = sessions.get(token);
        if (expiresAt == null) return false;
        if (!Instant.now().isBefore(expiresAt)) {
            sessions.remove(token);
            return false;
        }
        return true;
    }

    public void logout(String authorization) {
        if (authorization != null && authorization.startsWith("Bearer ")) {
            sessions.remove(authorization.substring(7));
        }
    }

    private static boolean constantTimeEquals(String expected, String actual) {
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                actual.getBytes(StandardCharsets.UTF_8));
    }
}
