package com.example.demo.chat;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.chat.auth.ChatTokenService;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class ChatTokenServiceTest {
    private static final String SECRET = "a-long-private-chat-signing-key-for-tests-only";
    private final ChatTokenService tokens = new ChatTokenService(new ObjectMapper(), SECRET);

    @Test void validAndForgedTokens() {
        String token = tokens.issue(42L);
        assertEquals(42L, tokens.verify(token));
        String[] parts = token.split("\\.");
        parts[2] = (parts[2].startsWith("A") ? "B" : "A") + parts[2].substring(1);
        assertNull(tokens.verify(String.join(".", parts)));
        assertNull(new ChatTokenService(new ObjectMapper(), "different-long-private-chat-key-for-tests").verify(token));
        assertNull(tokens.verify(null));
    }

    @Test void expiredTokenIsRejected() throws Exception {
        String valid = tokens.issue(42L);
        String[] parts = valid.split("\\.");
        String payload = Base64.getUrlEncoder().withoutPadding().encodeToString(
                ("{\"sub\":\"42\",\"aud\":\"saf-chat\",\"exp\":" + Instant.now().minusSeconds(1).getEpochSecond() + "}")
                        .getBytes(StandardCharsets.UTF_8));
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signed = parts[0] + "." + payload;
        String expired = signed + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(signed.getBytes(StandardCharsets.US_ASCII)));
        assertNull(tokens.verify(expired));
    }

    @Test void missingServerSecretNeverIssuesToken() {
        assertNull(new ChatTokenService(new ObjectMapper(), "").issue(42L));
    }
}
