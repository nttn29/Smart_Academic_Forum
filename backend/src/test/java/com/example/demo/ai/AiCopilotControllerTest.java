package com.example.demo.ai;

import com.example.demo.ai.api.AiCopilotController;
import com.example.demo.ai.dto.ClassifyRequest;
import com.example.demo.ai.dto.ClassifyResponse;
import com.example.demo.ai.dto.ExtractKeywordsRequest;
import com.example.demo.ai.dto.ExtractKeywordsResponse;
import com.example.demo.ai.dto.SummarizeRequest;
import com.example.demo.ai.dto.SummarizeResponse;
import com.example.demo.ai.service.AiCopilotService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AiCopilotControllerTest {

    private AiCopilotController controller;

    @BeforeEach
    void setUp() {
        RestClient restClient = RestClient.builder()
                .requestFactory(new SimpleClientHttpRequestFactory())
                .baseUrl("https://generativelanguage.googleapis.com/v1beta/models")
                .build();
        ObjectMapper objectMapper = new ObjectMapper();
        AiCopilotService aiCopilotService = new AiCopilotService(restClient, objectMapper) {
            @Override
            public SummarizeResponse summarizeDocument(String content) {
                return new SummarizeResponse("Tóm tắt tài liệu", List.of("Ý 1", "Ý 2"), List.of("CNPM", "Agile"));
            }

            @Override
            public ClassifyResponse classifyContent(String text) {
                return new ClassifyResponse("Cấu trúc dữ liệu", "Cây nhị phân", List.of("tree", "binary", "dsa"));
            }

            @Override
            public ExtractKeywordsResponse extractSearchKeywords(String query) {
                return new ExtractKeywordsResponse(query, List.of("Unit Test", "Spring Boot", "JUnit"), "unit test spring boot junit");
            }
        };
        controller = new AiCopilotController(aiCopilotService, null);
    }

    @Test
    void testSummarize_success() {
        SummarizeRequest request = new SummarizeRequest("Nội dung tài liệu học phần công nghệ phần mềm");
        SummarizeResponse response = controller.summarize(request);

        assertNotNull(response);
        assertTrue(response.aiGenerated(), "Response phải có cờ aiGenerated: true");
        assertEquals("Tóm tắt tài liệu", response.summary());
        assertEquals(2, response.keyPoints().size());
        assertEquals(2, response.keywords().size());
    }

    @Test
    void testSummarize_emptyRequest_throwsBadRequest() {
        assertThrows(ResponseStatusException.class, () -> controller.summarize(new SummarizeRequest("")));
        assertThrows(ResponseStatusException.class, () -> controller.summarize(new SummarizeRequest(null)));
        assertThrows(ResponseStatusException.class, () -> controller.summarize(null));
    }

    @Test
    void testClassify_success() {
        ClassifyRequest request = new ClassifyRequest("Câu hỏi về cấu trúc dữ liệu cây nhị phân");
        ClassifyResponse response = controller.classify(request);

        assertNotNull(response);
        assertTrue(response.aiGenerated(), "Response phải có cờ aiGenerated: true");
        assertEquals("Cấu trúc dữ liệu", response.subject());
        assertEquals("Cây nhị phân", response.topic());
        assertEquals(3, response.tags().size());
    }

    @Test
    void testClassify_emptyRequest_throwsBadRequest() {
        assertThrows(ResponseStatusException.class, () -> controller.classify(new ClassifyRequest("  ")));
        assertThrows(ResponseStatusException.class, () -> controller.classify(null));
    }

    @Test
    void testExtractKeywords_success() {
        ExtractKeywordsRequest request = new ExtractKeywordsRequest("Cách viết unit test trong Spring Boot");
        ExtractKeywordsResponse response = controller.extractKeywords(request);

        assertNotNull(response);
        assertTrue(response.aiGenerated(), "Response phải có cờ aiGenerated: true");
        assertEquals(3, response.keywords().size());
        assertEquals("unit test spring boot junit", response.searchOptimizedQuery());
    }

    @Test
    void testExtractKeywords_emptyRequest_throwsBadRequest() {
        assertThrows(ResponseStatusException.class, () -> controller.extractKeywords(new ExtractKeywordsRequest("")));
        assertThrows(ResponseStatusException.class, () -> controller.extractKeywords(null));
    }
}
