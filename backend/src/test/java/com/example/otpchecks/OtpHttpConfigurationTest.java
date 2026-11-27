package com.example.otpchecks;

import static org.junit.jupiter.api.Assertions.*;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(classes = OtpSmtpLiveTest.LiveConfiguration.class,
        webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT, properties = {
        "server.port=${SAF_HTTP_PORT:0}",
        "spring.datasource.url=jdbc:h2:mem:otp-config-http;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=none", "spring.mail.host=smtp.example.test",
        "spring.mail.username=", "spring.mail.password=", "auth.mail-from=",
        "auth.public-url=", "chat.jwt-secret=short"
})
class OtpHttpConfigurationTest {
    @LocalServerPort int port;

    @Test void realHttpRequestReportsMissingConfigurationBeforeDatabaseWrites() throws Exception {
        // No account tables exist here. Configuration validation must happen before any insert.
        String baseUrl = System.getenv().getOrDefault("SAF_HTTP_BASE_URL", "http://127.0.0.1:" + port);
        var response = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build().send(HttpRequest.newBuilder(
                        URI.create(baseUrl + "/api/auth/account/register"))
                .timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("""
                        {"fullName":"Configuration check","studentId":"OTP10001","email":"config@dtu.edu.vn","faculty":"CNTT","cohort":"K29"}
                        """)).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(503, response.statusCode());
        var body = new ObjectMapper().readTree(response.body());
        assertEquals("OTP_CONFIGURATION_MISSING", body.path("code").asText());
        assertTrue(body.path("message").asText().contains("SMTP_PASSWORD"));
        assertTrue(body.path("message").asText().contains("AUTH_PUBLIC_URL"));
        assertFalse(body.path("message").asText().contains("short"));
    }
}
