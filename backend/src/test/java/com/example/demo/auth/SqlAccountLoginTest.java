package com.example.demo.auth;

import static org.junit.jupiter.api.Assertions.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.ObjectMapper;

@EnabledIfEnvironmentVariable(named = "SAF_LOGIN_SQL_TEST", matches = "true")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${SAF_SQL_TEST_URL}", "spring.datasource.username=${SAF_SQL_TEST_USERNAME}",
        "spring.datasource.password=${SAF_SQL_TEST_PASSWORD}", "spring.jpa.hibernate.ddl-auto=update",
        "spring.profiles.active=local", "saf.demo.enabled=true",
        "chat.jwt-secret=integration-test-secret-at-least-thirty-two-bytes"
})
class SqlAccountLoginTest {
    @LocalServerPort int port;
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    private HttpResponse<String> request(String method, String path, String token, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test void threeRolesWrongPasswordAdminGuardAndLogout() throws Exception {
        String studentToken = null;
        for (String role : new String[]{"student", "lecturer", "admin"}) {
            String json = mapper.writeValueAsString(java.util.Map.of("email", role + "@example.test", "password", "test-password"));
            var login = request("POST", "/api/auth/account/login", null, json);
            assertEquals(200, login.statusCode(), login.body());
            var data = mapper.readTree(login.body());
            assertEquals(role, data.path("role").asText());
            String token = data.path("token").asText();
            assertEquals(200, request("GET", "/api/auth/me", token, null).statusCode());
            if ("student".equals(role)) studentToken = token;
            if ("admin".equals(role)) assertEquals(200, request("GET", "/api/admin/bootstrap", token, null).statusCode());
        }
        assertEquals(401, request("POST", "/api/auth/account/login", null,
                "{\"email\":\"student@example.test\",\"password\":\"wrong\"}").statusCode());
        assertEquals(401, request("GET", "/api/admin/bootstrap", studentToken, null).statusCode());
        assertEquals(200, request("POST", "/api/auth/account/logout", studentToken, null).statusCode());
        assertEquals(401, request("GET", "/api/auth/me", studentToken, null).statusCode());
    }
}
