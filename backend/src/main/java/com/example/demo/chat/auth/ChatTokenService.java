package com.example.demo.chat.auth;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class ChatTokenService {
    private static final String HEADER = Base64.getUrlEncoder().withoutPadding()
            .encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
    private final ObjectMapper mapper;
    private final byte[] secret;

    public ChatTokenService(ObjectMapper mapper, @Value("${chat.jwt-secret:}") String secret) {
        this.mapper = mapper;
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
    }

    public String issue(Long studentId) {
        return issue(studentId, "student");
    }

    public String issue(Long studentId, String role) {
        return issue(studentId, role, false);
    }

    public String issueAccount(Long accountId, String role) {
        return issue(accountId, role, true);
    }

    private String issue(Long studentId, String role, boolean account) {
        if (secret.length < 32) return null;
        try {
            String payload = Base64.getUrlEncoder().withoutPadding().encodeToString(mapper.writeValueAsBytes(
                    Map.of("sub", studentId.toString(), "role", role, "account", account, "jti", java.util.UUID.randomUUID().toString(), "aud", "saf-chat", "exp", Instant.now().plusSeconds(28800).getEpochSecond())));
            String signed = HEADER + "." + payload;
            return signed + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(sign(signed));
        } catch (Exception e) {
            throw new IllegalStateException("Cannot issue chat token", e);
        }
    }

    public Long verify(String token) {
        JsonNode claims = claims(token);
        if (claims == null || claims.path("account").asBoolean(false) || !"student".equals(claims.path("role").asText("student"))) return null;
        return Long.valueOf(claims.path("sub").asText());
    }

    public JsonNode claims(String token) {
        if (secret.length < 32 || token == null || token.length() > 4096) return null;
        try {
            String[] parts = token.split("\\.", -1);
            if (parts.length != 3 || !HEADER.equals(parts[0])) return null;
            byte[] expected = sign(parts[0] + "." + parts[1]);
            if (!MessageDigest.isEqual(expected, Base64.getUrlDecoder().decode(parts[2]))) return null;
            JsonNode claims = mapper.readTree(Base64.getUrlDecoder().decode(parts[1]));
            if (!"saf-chat".equals(claims.path("aud").asText())
                    || claims.path("exp").asLong(0) <= Instant.now().getEpochSecond()) return null;
            Long.parseLong(claims.path("sub").asText());
            return claims;
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] sign(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.US_ASCII));
    }
}
