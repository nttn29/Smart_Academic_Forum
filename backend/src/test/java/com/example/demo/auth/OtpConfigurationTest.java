package com.example.demo.auth;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.util.ReflectionTestUtils;

class OtpConfigurationTest {
    private RegistrationService service(JavaMailSenderImpl sender, String from, String url, String secret) {
        return new RegistrationService(null, sender, from, url, secret);
    }

    private JavaMailSenderImpl configuredSender() {
        var sender = new JavaMailSenderImpl();
        sender.setHost("smtp.example.test");
        sender.setUsername("sender@example.test");
        sender.setPassword("configuration-validation-only");
        return sender;
    }

    @Test void missingSettingsNameTheVariablesWithoutRevealingValues() {
        var error = assertThrows(OtpServiceException.class, () -> service(new JavaMailSenderImpl(), "", "", "").validateConfiguration());
        assertEquals("OTP_CONFIGURATION_MISSING", error.code());
        assertTrue(error.configuration().containsAll(java.util.List.of("SMTP_HOST", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM", "AUTH_PUBLIC_URL")));
        var body = new AccountController(null, null, null, null, null).authError(error);
        assertEquals(503, body.getStatusCode().value());
        assertEquals(error.code(), body.getBody().get("code"));
    }

    @Test void blankFromUsesSmtpUsernameAndLanHttpWorksInDevelopment() {
        service(configuredSender(), "", "http://192.168.1.20:5173/", "a".repeat(32)).validateConfiguration();
    }

    @Test void httpsPolicyAndUrlSyntaxAreEnforced() {
        var registration = service(configuredSender(), "sender@example.test", "http://192.168.1.20:5173", "a".repeat(32));
        ReflectionTestUtils.setField(registration, "requireHttps", true);
        assertTrue(assertThrows(OtpServiceException.class, registration::validateConfiguration).configuration().contains("AUTH_PUBLIC_URL"));
        for (String url : java.util.List.of("https://", "https://user:password@example.test", "https://example.test/#fragment", "not-a-url")) {
            assertThrows(OtpServiceException.class, () -> service(configuredSender(), "", url, "a".repeat(32)).validateConfiguration());
        }
        service(configuredSender(), "", "https://forum.example.test", "a".repeat(32)).validateConfiguration();
    }

    @Test void brevoApiKeyBypassesSmtpHostRequirements() {
        var registration = service(new JavaMailSenderImpl(), "sender@example.test", "https://safcs173.me", "a".repeat(32));
        ReflectionTestUtils.setField(registration, "brevoApiKey", "xkeysib-test-key");
        assertDoesNotThrow(registration::validateConfiguration);
    }
}
