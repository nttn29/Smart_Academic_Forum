package com.example.demo;

import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import com.example.demo.giangvien.model.Lecturer;
import com.example.demo.giangvien.repository.LecturerRepository;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.*;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "SAF_SQL_TEST", matches = "true")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=${SAF_SQL_TEST_URL}",
    "spring.datasource.username=${SAF_SQL_TEST_USERNAME}",
    "spring.datasource.password=${SAF_SQL_TEST_PASSWORD}",
    "spring.jpa.hibernate.ddl-auto=update",
    "chat.jwt-secret=sql-integration-signing-key-at-least-32-bytes",
    "admin.username=admin@example.test", "admin.password=integration-only-password", "chat.storage-path=./target/sql-chat-files",
    "resource.storage-path=./target/sql-resource-files"
})
class SqlServerRoleIntegrationTest {
    @LocalServerPort int port;
    @Autowired StudentRepository students;
    @Autowired LecturerRepository lecturers;
    @Autowired ResourceDocumentRepository documents;
    @Autowired ObjectMapper mapper;
    final HttpClient http = HttpClient.newHttpClient();
    HttpResponse<String> call(String method, String path, String token, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json");
        if (token != null) request.header("Authorization", "Bearer " + token);
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
    JsonNode json(HttpResponse<String> response, int expected) throws Exception {
        assertEquals(expected, response.statusCode(), response.body());
        return mapper.readTree(response.body());
    }
    String login(String code) throws Exception {
        String login = "SQL_L1".equals(code) ? "sql-lecturer@example.test" : code;
        return json(call("POST", "/api/student/login", null, Map.of("studentId", login, "password", "test-password")), 200).path("chatToken").asText();
    }
    String admin() throws Exception {
        return json(call("POST", "/api/admin/auth/login", null, Map.of("username", "admin@example.test", "password", "integration-only-password")), 200).path("token").asText();
    }
    @Test @EnabledIfEnvironmentVariable(named = "SAF_SQL_PHASE", matches = "initial")
    void crossRoleDatabaseWorkflows() throws Exception {
        Student student = new Student(); student.setStudentId("SQL_S1"); student.setPassword("test-password"); student.setFullName("SQL Student"); student.setFaculty("CNTT"); student.setEmail("sql-student@example.test"); student = students.saveAndFlush(student);
        Student second = new Student(); second.setStudentId("SQL_S2"); second.setPassword("test-password"); second.setFullName("SQL Second"); second.setFaculty("CNTT"); second.setEmail("sql-second@example.test"); students.saveAndFlush(second);
        Lecturer lecturer = new Lecturer(); lecturer.setLecturerCode("SQL_L1"); lecturer.setPassword("test-password"); lecturer.setFullName("SQL Lecturer"); lecturer.setFaculty("CNTT"); lecturer.setEmail("sql-lecturer@example.test"); lecturers.saveAndFlush(lecturer);
        String s = login("SQL_S1"), b = login("SQL_S2"), l = login("SQL_L1"), a = admin();
        json(call("POST", "/api/subjects", a, Map.of("code", "SQL101", "title", "SQL Subject", "teacher", "SQL Lecturer")), 200);
        assertEquals(403, call("POST", "/api/subjects", s, Map.of("code", "BAD", "title", "Forged")).statusCode());
        long post = json(call("POST", "/api/posts", s, Map.of("title", "SQL question", "content", "Nội dung thật", "subjectCode", "SQL101", "authorName", "Forged", "authorRole", "admin")), 201).path("id").asLong();
        var detail = json(call("GET", "/api/posts/" + post, l, null), 200);
        assertEquals("SQL Student", detail.path("author").path("name").asText());
        long comment = json(call("POST", "/api/posts/" + post + "/comments", l, Map.of("content", "Giải đáp thực tế", "authorRole", "student")), 201).path("id").asLong();
        assertEquals(403, call("POST", "/api/posts/" + post + "/verify", s, Map.of("commentId", comment)).statusCode());
        json(call("POST", "/api/posts/" + post + "/verify", l, Map.of("commentId", comment)), 200);
        assertTrue(json(call("GET", "/api/posts/" + post, s, null), 200).path("verifiedAnswer").path("isVerified").asBoolean());
        var uploaded = upload(l); long documentId = uploaded.path("id").asLong();
        assertTrue(documents.existsById(documentId));
        assertEquals(200, call("GET", "/api/v1/resources/" + documentId + "/file", s, null).statusCode());
        assertEquals(403, call("DELETE", "/api/v1/resources/" + documentId, s, null).statusCode());
        var snapshot = json(call("GET", "/api/admin/bootstrap", a, null), 200);
        assertEquals(1, snapshot.path("metrics").path("posts").asInt());
        assertEquals(1, snapshot.path("documents").size());
        json(call("PATCH", "/api/admin/documents/" + documentId + "/hidden", a, Map.of("hidden", true)), 200);
        assertEquals(404, call("GET", "/api/v1/resources/" + documentId + "/file", s, null).statusCode());
        json(call("PATCH", "/api/admin/documents/" + documentId + "/hidden", a, Map.of("hidden", false)), 200);
        json(call("POST", "/api/posts/" + post + "/report", s, Map.of("reason", "SQL integration report")), 201);
        var reports = json(call("GET", "/api/admin/bootstrap", a, null), 200).path("reports");
        json(call("POST", "/api/admin/reports/" + reports.get(0).path("id").asLong() + "/resolve", a, Map.of("action", "remove")), 200);
        assertEquals(404, call("GET", "/api/posts/" + post, s, null).statusCode());
        long group = json(call("POST", "/api/groups", s, Map.of("name", "SQL group", "code", "SQLGROUP", "description", "SQL persistent chat", "faculty", "CNTT", "isPublic", true)), 201).path("id").asLong();
        json(call("POST", "/api/groups/" + group + "/join", b, null), 200);
        json(call("POST", "/api/groups/" + group + "/messages", s, Map.of("content", "SQL chat message", "clientMessageId", "sql-client-message")), 201);
        assertEquals(1, json(call("GET", "/api/groups/" + group + "/messages", b, null), 200).size());
        json(call("PATCH", "/api/admin/users/" + student.getId() + "/active", a, Map.of("active", false)), 200);
        assertEquals(403, call("GET", "/api/v1/resources", s, null).statusCode());
        assertEquals(403, call("POST", "/api/student/login", null, Map.of("studentId", "SQL_S1", "password", "test-password")).statusCode());
    }
    JsonNode upload(String token) throws Exception {
        String boundary = "sql-resource-boundary";
        String body = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"title\"\r\n\r\nSQL persistent resource\r\n--" + boundary
            + "\r\nContent-Disposition: form-data; name=\"subjectCode\"\r\n\r\nSQL101\r\n--" + boundary
            + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"sql.pdf\"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4\nSQL persistent bytes\r\n--" + boundary + "--\r\n";
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/resources/upload"))
            .header("Authorization", "Bearer " + token).header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
        return json(http.send(request, HttpResponse.BodyHandlers.ofString()), 201);
    }
    @Test @EnabledIfEnvironmentVariable(named = "SAF_SQL_PHASE", matches = "restart")
    void resourceAndChatSurviveNewJvm() throws Exception {
        String a = admin();
        var rows = json(call("GET", "/api/v1/resources", a, null), 200);
        JsonNode persisted = find(rows, "title", "SQL persistent resource");
        long id = persisted.path("id").asLong();
        var file = call("GET", "/api/v1/resources/" + id + "/file", a, null);
        assertEquals(200, file.statusCode()); assertTrue(file.body().contains("SQL persistent bytes"));
        String b = login("SQL_S2");
        var groups = json(call("GET", "/api/groups", b, null), 200);
        long group = find(groups, "name", "SQL group").path("id").asLong();
        assertEquals(1, json(call("GET", "/api/groups/" + group + "/messages", b, null), 200).size());
    }
    private JsonNode find(JsonNode rows, String field, String value) {
        for (JsonNode row : rows) if (value.equals(row.path(field).asText())) return row;
        fail("Persisted record was not found");
        return null;
    }
    @Test @EnabledIfEnvironmentVariable(named = "SAF_SQL_PHASE", matches = "additional")
    void votesAndDocumentReportsUseSharedSqlData() throws Exception {
        String s = login("SQL_S2"), l = login("SQL_L1"), a = admin();
        long post = json(call("POST", "/api/posts", s, Map.of("title", "SQL vote regression", "content", "Nội dung", "subjectCode", "SQL101")), 201).path("id").asLong();
        assertEquals(1, json(call("POST", "/api/posts/" + post + "/upvote", s, null), 200).path("upvotes").asInt());
        assertEquals(1, json(call("POST", "/api/posts/" + post + "/upvote", s, null), 200).path("upvotes").asInt());
        assertTrue(json(call("GET", "/api/posts/" + post, s, null), 200).path("stats").path("isUpvoted").asBoolean());
        assertEquals(0, json(call("POST", "/api/posts/" + post + "/unlike", s, null), 200).path("upvotes").asInt());
        assertEquals(0, json(call("POST", "/api/posts/" + post + "/unlike", s, null), 200).path("upvotes").asInt());
        long id = upload(l).path("id").asLong();
        var downloaded = call("GET", "/api/v1/resources/" + id + "/file?download=true", s, null);
        assertEquals(200, downloaded.statusCode());
        assertTrue(downloaded.headers().firstValue("content-disposition").orElse("").contains("attachment"));
        assertTrue(downloaded.body().contains("SQL persistent bytes"));
        assertEquals(1, json(call("GET", "/api/v1/resources/" + id, s, null), 200).path("downloads").asInt());
        assertTrue(json(call("GET", "/api/v1/resources?keyword=SQL101&subjectCode=SQL101", s, null), 200).size() > 0);
        assertEquals(201, call("POST", "/api/v1/resources/" + id + "/report", s, Map.of("reason", "SQL document report")).statusCode());
        JsonNode reports = json(call("GET", "/api/admin/bootstrap", a, null), 200).path("reports");
        JsonNode report = find(reports, "targetId", Long.toString(id));
        assertEquals("document", report.path("targetType").asText());
        json(call("POST", "/api/admin/reports/" + report.path("id").asLong() + "/resolve", a, Map.of("action", "remove")), 200);
        assertEquals(404, call("GET", "/api/v1/resources/" + id + "/file", s, null).statusCode());
    }
}
