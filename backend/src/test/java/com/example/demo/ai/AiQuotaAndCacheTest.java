package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.ai.api.AiResourceErrorHandler;
import com.example.demo.ai.client.GeminiQuotaException;
import com.example.demo.ai.service.AiCopilotService;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

class AiQuotaAndCacheTest {
    @TempDir Path cache;
    HttpServer server;
    AtomicInteger calls = new AtomicInteger();
    AtomicInteger generationCalls = new AtomicInteger();
    volatile int status = 200;
    volatile String body;
    volatile String requestBody;
    volatile String requestPath;
    volatile String authHeader;

    @BeforeEach void start() throws Exception {
        var mapper = new ObjectMapper();
        String summary = mapper.writeValueAsString(java.util.Map.of("summary", "Summary from upstream", "keyPoints", List.of("Point"), "keywords", List.of("Term")));
        body = mapper.writeValueAsString(java.util.Map.of("candidates", List.of(java.util.Map.of("content",
                java.util.Map.of("parts", List.of(java.util.Map.of("text", summary)))))));
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            calls.incrementAndGet();
            requestPath = exchange.getRequestURI().getPath();
            authHeader = exchange.getRequestHeaders().getFirst("Authorization");
            String payload = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            boolean review = status == 200 && payload.contains("SAF moderation");
            if (!review) {
                requestBody = payload;
                if (status == 200) generationCalls.incrementAndGet();
            }
            String response = review
                    ? (requestPath.equals("/chat/completions")
                            ? "{\"choices\":[{\"message\":{\"content\":\"ALLOW\"}}]}"
                            : "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"ALLOW\"}]}}]}")
                    : body;
            byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
    }

    @AfterEach void stop() { server.stop(0); }

    AiCopilotService service(String model) {
        var ai = new AiCopilotService(RestClient.builder().baseUrl("http://127.0.0.1:" + server.getAddress().getPort()).build(), new ObjectMapper());
        ReflectionTestUtils.setField(ai, "apiKey", "test-key");
        ReflectionTestUtils.setField(ai, "model", model);
        ReflectionTestUtils.setField(ai, "summaryCachePath", cache.toString());
        return ai;
    }

    @Test void concurrentRequestsAndRestartUseContentVersionCache() throws Exception {
        var ai = service("test-model");
        try (var executor = Executors.newFixedThreadPool(4)) {
            var tasks = new java.util.ArrayList<Future<?>>();
            for (int i = 0; i < 4; i++) tasks.add(executor.submit(() -> ai.summarizePages(List.of("Same document"))));
            for (var task : tasks) task.get(5, TimeUnit.SECONDS);
        }
        assertEquals(3, calls.get());
        service("test-model").summarizePages(List.of("Same document"));
        assertEquals(3, calls.get());
        ai.summarizePages(List.of("Updated document"));
        assertEquals(6, calls.get());
        service("other-model").summarizePages(List.of("Same document"));
        assertEquals(9, calls.get());
        assertEquals(3, generationCalls.get());
        assertTrue(requestBody.contains("4096"));
    }

    @Test void dailyQuotaBlocksFurtherCallsAndPreservesRetryInfo() {
        status = 429;
        body = """
                {"error":{"message":"Quota exceeded", "details":[
                {"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier","quotaValue":"20"}]},
                {"retryDelay":"42.5s"}]}}
                """;
        var ai = service("test-model");
        var error = assertThrows(GeminiQuotaException.class, () -> ai.summarizePages(List.of("Document")));
        assertTrue(error.daily());
        assertEquals(43L, error.apiRetryDelaySeconds());
        assertTrue(error.retryAt().isAfter(java.time.Instant.now()));
        assertThrows(GeminiQuotaException.class, () -> ai.chat("Question"));
        assertEquals(1, calls.get());
        var problem = new AiResourceErrorHandler().handle(error);
        assertEquals(429, problem.getStatus());
        assertEquals("GEMINI_DAILY_QUOTA_EXHAUSTED", problem.getProperties().get("code"));
        assertNotNull(problem.getProperties().get("retryAt"));
    }

    @Test void temporaryLimitIsDistinctAndFailureIsNotCached() {
        status = 429;
        body = """
                {"error":{"details":[{"violations":[{"quotaId":"GenerateRequestsPerMinute"}]},{"retryDelay":"0s"}]}}
                """;
        var ai = service("test-model");
        var error = assertThrows(GeminiQuotaException.class, () -> ai.summarizePages(List.of("Document")));
        assertFalse(error.daily());
        assertThrows(GeminiQuotaException.class, () -> ai.summarizePages(List.of("Document")));
        assertEquals(2, calls.get());
    }

    @Test void moderateDocumentNeedsOnlyOneGenerationAndTwoPolicyChecks() {
        service("test-model").summarizePages(List.of("Word ".repeat(5000)));
        assertEquals(1, generationCalls.get());
        assertEquals(3, calls.get());
    }

    @Test void longDocumentSkipsUnnecessaryIntermediateReduction() {
        service("test-model").summarizePages(List.of("Word ".repeat(20000)));
        // Identical chunks share a result, followed by one final summary request.
        assertEquals(3, generationCalls.get());
        assertEquals(9, calls.get());
        service("test-model").summarizePages(List.of("Word ".repeat(20000)));
        assertEquals(9, calls.get());
    }

    @Test void openAiCompatibleGatewayUsesChatCompletionsAndBearerAuth() throws Exception {
        var mapper = new ObjectMapper();
        body = mapper.writeValueAsString(java.util.Map.of(
                "choices", List.of(java.util.Map.of(
                        "message", java.util.Map.of("role", "assistant", "content", "Xin chào từ xkiro!")
                ))
        ));
        var ai = service("cohere/command-a-plus");
        ReflectionTestUtils.setField(ai, "apiUrl", "https://api.xkiro.com/v1");
        ReflectionTestUtils.setField(ai, "apiFormat", "openai");

        var reply = ai.chat("Giải thích SQL JOIN");
        assertTrue(reply.aiGenerated());
        assertEquals("Xin chào từ xkiro!", reply.reply());
        assertEquals("/chat/completions", requestPath);
        assertEquals("Bearer test-key", authHeader);
        assertTrue(requestBody.contains("\"model\":\"cohere/command-a-plus\""));
        assertTrue(requestBody.contains("\"role\":\"system\""));
        assertEquals(3, calls.get());
    }
}
