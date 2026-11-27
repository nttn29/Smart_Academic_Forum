package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.ai.service.AiCopilotService;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

class AiCopilotServiceTest {
    private AiCopilotService ai;

    @BeforeEach void setUp() {
        ai = new AiCopilotService(RestClient.create(), new ObjectMapper());
        ReflectionTestUtils.setField(ai, "apiKey", "");
        ReflectionTestUtils.setField(ai, "model", "gemini-2.5-flash");
    }

    @Test void missingKeyNeverReturnsFakeSuccess() {
        assertEquals(503, assertThrows(ResponseStatusException.class,
                () -> ai.summarizeDocument("Nội dung có thật")).getStatusCode().value());
        assertEquals(503, assertThrows(ResponseStatusException.class,
                () -> ai.chatWithContext("Giải thích", List.of("Tài liệu có chữ"), List.of())).getStatusCode().value());
        assertEquals(503, assertThrows(ResponseStatusException.class,
                () -> ai.classifyContent("Cơ sở dữ liệu")).getStatusCode().value());
        assertEquals(503, assertThrows(ResponseStatusException.class,
                () -> ai.extractSearchKeywords("Java Spring")).getStatusCode().value());
    }

    @Test void emptyInputIsRejected() {
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> ai.summarizeDocument(" ")).getStatusCode().value());
    }
}
