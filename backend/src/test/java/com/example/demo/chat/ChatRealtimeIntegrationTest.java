package com.example.demo.chat;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.admin.data.AdminStore;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;
import org.springframework.http.ContentDisposition;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:chat-integration;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.jpa.show-sql=false",
        "chat.jwt-secret=integration-test-signing-key-is-at-least-32-bytes",
        "chat.storage-path=./target/chat-integration-uploads"
})
class ChatRealtimeIntegrationTest {
    @LocalServerPort int port;
    @Autowired StudentRepository students;
    @Autowired ObjectMapper mapper;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @MockitoBean AdminStore adminStore;
    private final HttpClient http = HttpClient.newHttpClient();

    @org.junit.jupiter.api.BeforeEach void accountSchema() {
        jdbc.execute("CREATE TABLE IF NOT EXISTS user_accounts(id BIGINT PRIMARY KEY, email VARCHAR(255), role VARCHAR(20), password_hash VARCHAR(255), is_active BOOLEAN, status VARCHAR(32) DEFAULT 'ACTIVE', last_login_at TIMESTAMP)");
        jdbc.execute("CREATE TABLE IF NOT EXISTS admin_users(account_id BIGINT, email VARCHAR(255), name VARCHAR(100), code VARCHAR(100), unit VARCHAR(100))");
        jdbc.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS account_id BIGINT");
        jdbc.execute("ALTER TABLE lecturers ADD COLUMN IF NOT EXISTS account_id BIGINT");
    }

    private Student student(String code) {
        Student student = new Student(); student.setStudentId(code); student.setPassword("secret-" + code);
        student.setFullName("User " + code); student.setEmail(code + "@example.test"); student.setFaculty("CNTT");
        student = students.saveAndFlush(student);
        String passwordHash = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("secret-" + code);
        jdbc.update("INSERT INTO user_accounts(id,email,role,password_hash,is_active) VALUES (?,?,?,?,true)", student.getId(), student.getEmail(), "STUDENT", passwordHash);
        jdbc.update("INSERT INTO admin_users(account_id,name,code,unit) VALUES (?,?,?,?)", student.getId(), student.getFullName(), code, "CNTT");
        jdbc.update("UPDATE students SET account_id=? WHERE id=?", student.getId(), student.getId());
        return student;
    }

    private HttpResponse<String> call(String method, String path, String token, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json");
        if (token != null) builder.header("Authorization", "Bearer " + token);
        HttpRequest request = builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
        return http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private String login(String code) throws Exception {
        var response = call("POST", "/api/student/login", null, "{\"studentId\":\"" + code + "@example.test\",\"password\":\"secret-" + code + "\"}");
        assertEquals(200, response.statusCode(), response.body());
        return mapper.readTree(response.body()).path("chatToken").asText();
    }

    private static class StompListener implements WebSocket.Listener {
        final LinkedBlockingQueue<String> frames = new LinkedBlockingQueue<>();
        final StringBuilder buffer = new StringBuilder();
        @Override public void onOpen(WebSocket socket) { socket.request(1); }
        @Override public CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
            buffer.append(data);
            int boundary;
            while ((boundary = buffer.indexOf("\0")) >= 0) {
                frames.offer(buffer.substring(0, boundary)); buffer.delete(0, boundary + 1);
            }
            socket.request(1); return null;
        }
        String await(String prefix) throws Exception {
            long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
            StringBuilder observed = new StringBuilder();
            while (System.nanoTime() < end) {
                String frame = frames.poll(500, TimeUnit.MILLISECONDS);
                if (frame != null && frame.startsWith(prefix)) return frame;
                if (frame != null) observed.append(frame, 0, Math.min(frame.length(), 300));
            }
            fail("No STOMP " + prefix + " frame. Received: " + observed); return null;
        }
    }

    @Test void privateGroupDeliversOnlyToMembersAndPersistsHistory() throws Exception {
        student("CHAT_A"); student("CHAT_B"); student("CHAT_C");
        String a = login("CHAT_A"), b = login("CHAT_B"), c = login("CHAT_C");
        var created = call("POST", "/api/groups", a,
                "{\"name\":\"Đồ án\",\"code\":\"CHATIT\",\"description\":\"Trao đổi\",\"faculty\":\"CNTT\",\"isPublic\":false}");
        assertEquals(201, created.statusCode(), created.body());
        long id = mapper.readTree(created.body()).path("id").asLong();
        assertEquals(401, call("GET", "/api/groups/" + id + "/messages", null, null).statusCode());
        assertEquals(401, call("GET", "/api/groups/" + id + "/messages", a + "x", null).statusCode());
        assertEquals(200, call("POST", "/api/groups/" + id + "/members/CHAT_B", a, null).statusCode());
        assertEquals(403, call("GET", "/api/groups/" + id + "/messages", b, null).statusCode());
        assertEquals(id, mapper.readTree(call("GET", "/api/groups/invitations", b, null).body()).get(0).path("groupId").asLong());
        assertEquals(0, mapper.readTree(call("GET", "/api/groups/invitations", c, null).body()).size());
        assertEquals(404, call("POST", "/api/groups/" + id + "/invitations/accept", c, null).statusCode());
        assertEquals(200, call("POST", "/api/groups/" + id + "/invitations/accept", b, null).statusCode());
        assertEquals(0, mapper.readTree(call("GET", "/api/groups/invitations", b, null).body()).size());
        assertEquals(403, call("POST", "/api/groups/" + id + "/join", c, null).statusCode());
        assertEquals(403, call("GET", "/api/groups/" + id + "/messages", c, null).statusCode());
        assertEquals(200, call("POST", "/api/groups/" + id + "/members/CHAT_C", a, null).statusCode());
        assertEquals(204, call("DELETE", "/api/groups/" + id + "/invitations", c, null).statusCode());
        assertEquals(404, call("POST", "/api/groups/" + id + "/invitations/accept", c, null).statusCode());
        assertEquals(403, call("GET", "/api/groups/" + id + "/messages", c, null).statusCode());

        StompListener listener = new StompListener();
        WebSocket socket = http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/ws-chat"), listener).get(5, TimeUnit.SECONDS);
        try {
            socket.sendText("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer " + b + "\n\n\0", true).join();
            listener.await("CONNECTED");
            socket.sendText("SUBSCRIBE\nid:sub-1\ndestination:/user/queue/groups/" + id + "\n\n\0", true).join();
            socket.sendText("SUBSCRIBE\nid:sub-2\ndestination:/user/queue/groups/" + id + "/typing\n\n\0", true).join();
            socket.sendText("SUBSCRIBE\nid:sub-3\ndestination:/user/queue/groups/" + id + "/revoked\n\n\0", true).join();
            Thread.sleep(200);
            StompListener senderListener = new StompListener();
            WebSocket senderSocket = http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/ws-chat"), senderListener).get(5, TimeUnit.SECONDS);
            try {
                senderSocket.sendText("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer " + a + "\n\n\0", true).join();
                senderListener.await("CONNECTED");
                senderSocket.sendText("SEND\ndestination:/app/groups/" + id + "/typing\ncontent-type:application/json\n\n{\"typing\":true}\0", true).join();
                assertTrue(listener.await("MESSAGE").contains("\"typing\":true"));
            } finally { senderSocket.sendClose(WebSocket.NORMAL_CLOSURE, "done").join(); }
            var sent = call("POST", "/api/groups/" + id + "/messages", a,
                    "{\"content\":\"Xin chào nhóm\",\"clientMessageId\":\"integration-123\"}");
            assertEquals(201, sent.statusCode(), sent.body());
            String frame = listener.await("MESSAGE");
            JsonNode live = mapper.readTree(frame.substring(frame.indexOf("\n\n") + 2));
            assertEquals("Xin chào nhóm", live.path("content").asText());
            assertEquals(id, live.path("groupId").asLong());
            var history = call("GET", "/api/groups/" + id + "/messages", b, null);
            assertEquals(200, history.statusCode());
            assertEquals(1, mapper.readTree(history.body()).size());
            var retry = call("POST", "/api/groups/" + id + "/messages", a,
                    "{\"content\":\"Xin chào nhóm\",\"clientMessageId\":\"integration-123\"}");
            assertEquals(201, retry.statusCode());
            assertEquals(mapper.readTree(sent.body()).path("id").asLong(), mapper.readTree(retry.body()).path("id").asLong());
            assertEquals(1, mapper.readTree(call("GET", "/api/groups/" + id + "/messages", b, null).body()).size());
            assertEquals(204, call("DELETE", "/api/groups/" + id + "/members/CHAT_B", a, null).statusCode());
            assertEquals(403, call("GET", "/api/groups/" + id + "/messages", b, null).statusCode());
            assertTrue(listener.await("MESSAGE").contains("\"revoked\":true"));
            Thread.sleep(550);
            assertEquals(201, call("POST", "/api/groups/" + id + "/messages", a,
                    "{\"content\":\"Tin riêng mới\",\"clientMessageId\":\"integration-456\"}").statusCode());
            assertNull(listener.frames.poll(700, TimeUnit.MILLISECONDS));
        } finally { socket.sendClose(WebSocket.NORMAL_CLOSURE, "done").join(); }
    }

    @Test void attachmentIsValidatedAndPrivateDownloadRequiresMembership() throws Exception {
        student("FILE_A"); student("FILE_C");
        String a = login("FILE_A"), c = login("FILE_C");
        var created = call("POST", "/api/groups", a,
                "{\"name\":\"Tài liệu\",\"code\":\"FILESIT\",\"description\":\"Chia sẻ\",\"faculty\":\"CNTT\",\"isPublic\":true}");
        long id = mapper.readTree(created.body()).path("id").asLong();
        assertEquals(200, call("POST", "/api/groups/" + id + "/join", c, null).statusCode());
        byte[] pdf;
        try (var document = new PDDocument(); var bytes = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.save(bytes);
            pdf = bytes.toByteArray();
        }
        String filename = "Bài tập đại số – nhóm.pdf";
        var uploaded = upload(id, a, filename, pdf);
        assertEquals(200, uploaded.statusCode(), uploaded.body());
        var attachment = mapper.readTree(uploaded.body());
        assertEquals(filename, attachment.path("name").asText());
        long fileId = attachment.path("id").asLong();
        assertEquals(400, upload(id, a, "fake.pdf", "not a pdf".getBytes(StandardCharsets.US_ASCII)).statusCode());
        assertEquals(201, call("POST", "/api/groups/" + id + "/messages", a,
                "{\"content\":\"\",\"clientMessageId\":\"file-message-123\",\"attachmentIds\":[" + fileId + "]}").statusCode());
        String url = "http://localhost:" + port + "/api/groups/" + id + "/attachments/" + fileId;
        var download = http.send(HttpRequest.newBuilder(URI.create(url)).header("Authorization", "Bearer " + c).GET().build(),
                HttpResponse.BodyHandlers.ofByteArray());
        assertEquals(200, download.statusCode());
        assertArrayEquals(pdf, download.body());
        String disposition = download.headers().firstValue("Content-Disposition").orElseThrow();
        assertEquals(filename, ContentDisposition.parse(disposition).getFilename());
        assertEquals(204, call("POST", "/api/groups/" + id + "/leave", c, null).statusCode());
        assertEquals(403, call("GET", "/api/groups/" + id + "/attachments/" + fileId, c, null).statusCode());
    }

    @Test void studentAndLecturerExchangeDirectAndInvitedGroupMessages() throws Exception {
        student("PAIR_STUDENT"); student("PAIR_OTHER");
        long lecturerAccountId = 90001L;
        String email = "teacher-pair@example.test";
        String hash = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("pair-secret");
        jdbc.update("INSERT INTO user_accounts(id,email,role,password_hash,is_active,status) VALUES (?,?,?,?,?,?)",
                lecturerAccountId, email, "LECTURER", hash, true, "ACTIVE");
        jdbc.update("INSERT INTO lecturers(lecturer_code,email,full_name,faculty,is_active,role,account_id) VALUES (?,?,?,?,?,?,?)",
                "PAIR_TEACHER", email, "Giảng viên kiểm thử", "CNTT", true, "lecturer", lecturerAccountId);
        String studentToken = login("PAIR_STUDENT");
        var lecturerLogin = call("POST", "/api/auth/account/login", null,
                "{\"email\":\"" + email + "\",\"password\":\"pair-secret\"}");
        assertEquals(200, lecturerLogin.statusCode(), lecturerLogin.body());
        String lecturerToken = mapper.readTree(lecturerLogin.body()).path("token").asText();
        var started = call("POST", "/api/chat/direct", studentToken,
                "{\"lecturerAccountId\":" + lecturerAccountId + "}");
        assertEquals(201, started.statusCode(), started.body());
        long directId = mapper.readTree(started.body()).path("id").asLong();
        assertEquals(directId, mapper.readTree(call("GET", "/api/chat/direct", lecturerToken, null).body()).get(0).path("id").asLong());
        assertEquals(403, call("GET", "/api/chat/direct/" + directId + "/messages", login("PAIR_OTHER"), null).statusCode());
        assertEquals(403, call("PUT", "/api/chat/direct/" + directId + "/read", login("PAIR_OTHER"), null).statusCode());

        StompListener studentListener = new StompListener();
        StompListener lecturerListener = new StompListener();
        WebSocket studentSocket = http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/ws-chat"), studentListener).get(5, TimeUnit.SECONDS);
        WebSocket lecturerSocket = http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/ws-chat"), lecturerListener).get(5, TimeUnit.SECONDS);
        try {
            studentSocket.sendText("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer " + studentToken + "\n\n\0", true).join();
            lecturerSocket.sendText("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer " + lecturerToken + "\n\n\0", true).join();
            studentListener.await("CONNECTED"); lecturerListener.await("CONNECTED");
            studentSocket.sendText("SUBSCRIBE\nid:student-direct\ndestination:/user/queue/direct/" + directId + "\n\n\0", true).join();
            lecturerSocket.sendText("SUBSCRIBE\nid:teacher-direct\ndestination:/user/queue/direct/" + directId + "\n\n\0", true).join();
            Thread.sleep(200);
            var first = call("POST", "/api/chat/direct/" + directId + "/messages", studentToken,
                    "{\"content\":\"Hỏi bài 1-1\",\"clientMessageId\":\"pair-student-1\"}");
            assertEquals(201, first.statusCode(), first.body());
            assertTrue(lecturerListener.await("MESSAGE").contains("Hỏi bài 1-1"));
            assertTrue(studentListener.await("MESSAGE").contains("Hỏi bài 1-1"));
            assertEquals(1, mapper.readTree(call("GET", "/api/chat/direct", lecturerToken, null).body()).get(0).path("unreadCount").asLong());
            assertEquals(204, call("PUT", "/api/chat/direct/" + directId + "/read", lecturerToken, null).statusCode());
            assertEquals(0, mapper.readTree(call("GET", "/api/chat/direct", lecturerToken, null).body()).get(0).path("unreadCount").asLong());
            var answer = call("POST", "/api/chat/direct/" + directId + "/messages", lecturerToken,
                    "{\"content\":\"Giảng viên trả lời\",\"clientMessageId\":\"pair-lecturer-1\"}");
            assertEquals(201, answer.statusCode(), answer.body());
            assertTrue(studentListener.await("MESSAGE").contains("Giảng viên trả lời"));
            assertTrue(lecturerListener.await("MESSAGE").contains("Giảng viên trả lời"));
            assertEquals(1, mapper.readTree(call("GET", "/api/chat/direct", studentToken, null).body()).get(0).path("unreadCount").asLong());
            assertEquals(204, call("PUT", "/api/chat/direct/" + directId + "/read", studentToken, null).statusCode());
            assertEquals(0, mapper.readTree(call("GET", "/api/chat/direct", studentToken, null).body()).get(0).path("unreadCount").asLong());
            assertEquals(2, mapper.readTree(call("GET", "/api/chat/direct/" + directId + "/messages", studentToken, null).body()).size());
            assertEquals(mapper.readTree(first.body()).path("id").asLong(), mapper.readTree(call("POST", "/api/chat/direct/" + directId + "/messages", studentToken,
                    "{\"content\":\"Hỏi bài 1-1\",\"clientMessageId\":\"pair-student-1\"}").body()).path("id").asLong());

            var created = call("POST", "/api/groups", studentToken,
                    "{\"name\":\"Nhóm với giảng viên\",\"code\":\"PAIRGROUP\",\"description\":\"Kiểm thử\",\"faculty\":\"CNTT\",\"isPublic\":false}");
            assertEquals(201, created.statusCode(), created.body());
            long groupId = mapper.readTree(created.body()).path("id").asLong();
            assertEquals(403, call("GET", "/api/chat/lecturer-groups/" + groupId + "/messages", lecturerToken, null).statusCode());
            assertEquals(200, call("POST", "/api/groups/" + groupId + "/lecturers/" + lecturerAccountId, studentToken, null).statusCode());
            assertEquals(403, call("GET", "/api/chat/lecturer-groups/" + groupId + "/messages", lecturerToken, null).statusCode());
            assertEquals(groupId, mapper.readTree(call("GET", "/api/chat/lecturer-groups/invitations", lecturerToken, null).body()).get(0).path("groupId").asLong());
            assertEquals(204, call("POST", "/api/chat/lecturer-groups/" + groupId + "/invitations/accept", lecturerToken, null).statusCode());
            assertEquals(groupId, mapper.readTree(call("GET", "/api/chat/lecturer-groups", lecturerToken, null).body()).get(0).path("id").asLong());
            lecturerSocket.sendText("SUBSCRIBE\nid:teacher-group\ndestination:/user/queue/groups/" + groupId + "\n\n\0", true).join();
            lecturerSocket.sendText("SUBSCRIBE\nid:teacher-revoked\ndestination:/user/queue/groups/" + groupId + "/revoked\n\n\0", true).join();
            studentSocket.sendText("SUBSCRIBE\nid:student-group\ndestination:/user/queue/groups/" + groupId + "\n\n\0", true).join();
            Thread.sleep(200);
            assertEquals(201, call("POST", "/api/groups/" + groupId + "/messages", studentToken,
                    "{\"content\":\"Xin chào nhóm\",\"clientMessageId\":\"pair-group-s-1\"}").statusCode());
            assertTrue(lecturerListener.await("MESSAGE").contains("Xin chào nhóm"));
            assertTrue(studentListener.await("MESSAGE").contains("Xin chào nhóm"));
            assertEquals(201, call("POST", "/api/chat/lecturer-groups/" + groupId + "/messages", lecturerToken,
                    "{\"content\":\"Trả lời nhóm\",\"clientMessageId\":\"pair-group-l-1\"}").statusCode());
            assertTrue(studentListener.await("MESSAGE").contains("Trả lời nhóm"));
            assertTrue(lecturerListener.await("MESSAGE").contains("Trả lời nhóm"));
            assertEquals(2, mapper.readTree(call("GET", "/api/groups/" + groupId + "/messages", studentToken, null).body()).size());
            assertEquals(204, call("DELETE", "/api/groups/" + groupId + "/lecturers/" + lecturerAccountId, studentToken, null).statusCode());
            assertTrue(lecturerListener.await("MESSAGE").contains("revoked"));
            assertEquals(403, call("GET", "/api/chat/lecturer-groups/" + groupId + "/messages", lecturerToken, null).statusCode());

            var qrCreated = call("POST", "/api/chat/lecturer-groups", lecturerToken,
                    "{\"name\":\"Nhóm QR\",\"code\":\"PAIRQR\",\"description\":\"Kiểm thử\",\"faculty\":\"CNTT\",\"isPublic\":false}");
            assertEquals(201, qrCreated.statusCode(), qrCreated.body());
            var qrPayload = mapper.readTree(qrCreated.body());
            String qrToken = qrPayload.path("inviteToken").asText();
            long qrGroupId = qrPayload.path("group").path("id").asLong();
            String qrBody = "{\"inviteToken\":\"" + qrToken + "\"}";
            var qrPreview = call("POST", "/api/groups/join-invite/preview", studentToken, qrBody);
            assertEquals(200, qrPreview.statusCode(), qrPreview.body());
            assertEquals(qrGroupId, mapper.readTree(qrPreview.body()).path("groupId").asLong());
            assertEquals(400, call("POST", "/api/groups/join-invite", studentToken, qrBody).statusCode());
            assertEquals(403, call("GET", "/api/groups/" + qrGroupId + "/messages", studentToken, null).statusCode());
            assertEquals(200, call("POST", "/api/groups/join-invite", studentToken,
                    "{\"inviteToken\":\"" + qrToken + "\",\"accepted\":true}").statusCode());
            assertEquals(200, call("GET", "/api/groups/" + qrGroupId + "/messages", studentToken, null).statusCode());
        } finally {
            studentSocket.sendClose(WebSocket.NORMAL_CLOSURE, "done").join();
            lecturerSocket.sendClose(WebSocket.NORMAL_CLOSURE, "done").join();
        }
    }

    private HttpResponse<String> upload(long groupId, String token, String name, byte[] data) throws Exception {
        String boundary = "chat-test-boundary";
        byte[] prefix = ("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name
                + "\"\r\nContent-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.UTF_8);
        byte[] suffix = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
        byte[] body = new byte[prefix.length + data.length + suffix.length];
        System.arraycopy(prefix, 0, body, 0, prefix.length);
        System.arraycopy(data, 0, body, prefix.length, data.length);
        System.arraycopy(suffix, 0, body, prefix.length + data.length, suffix.length);
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/groups/" + groupId + "/attachments"))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body)).build();
        return http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }
}
