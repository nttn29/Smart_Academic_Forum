package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.ai.service.AiCopilotService;
import java.util.List;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import java.nio.file.Path;
import com.example.demo.resource_hub.ResourcePreviewService;
import com.example.demo.storage.FileStorageService;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

class AiCopilotLiveTest {
    @Test void usesRealGeminiForDocumentSummaryAndContext() {
        String key = System.getenv("GEMINI_API_KEY");
        Assumptions.assumeTrue(key != null && !key.isBlank(), "GEMINI_API_KEY is needed for live test");
        var ai = new AiCopilotService(RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta/models").build(), new ObjectMapper());
        ReflectionTestUtils.setField(ai, "apiKey", key);
        ReflectionTestUtils.setField(ai, "model", System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3-flash-preview"));
        ReflectionTestUtils.setField(ai, "temperature", 0.2);
        String content = "[Trang 1] Bài học về thuật toán Dijkstra. Thuật toán tìm đường đi ngắn nhất "
                + "từ một đỉnh nguồn trong đồ thị có trọng số cạnh không âm. "
                + "Dùng hàng đợi ưu tiên để chọn đỉnh có khoảng cách tạm thời nhỏ nhất.";
        var summary = ai.summarizePages(List.of(content));
        assertFalse(summary.summary().isBlank());
        var answer = ai.chatWithContext("Thuật toán trong tài liệu yêu cầu trọng số cạnh như thế nào?", List.of(content), List.of());
        assertTrue(answer.reply().toLowerCase().contains("âm"));
    }

    @Test void summarizesTextExtractedFromAnExistingOfficeDocument() {
        String key = System.getenv("GEMINI_API_KEY");
        String officeKey = System.getenv("SAF_TEST_OFFICE_KEY");
        String converter = System.getenv("RESOURCE_CONVERTER_PATH");
        Assumptions.assumeTrue(key != null && officeKey != null && converter != null,
                "Set key, office file and converter for end-to-end smoke test");
        Path root = Path.of("uploads").toAbsolutePath();
        var storage = new FileStorageService(root.resolve("chat").toString(), root.toString());
        var preview = new ResourcePreviewService(storage, root.toString(), converter);
        var pages = preview.pages(officeKey, "sample.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        var excerpt = pages.stream().filter(page -> !page.isBlank()).limit(2).toList();
        assertFalse(excerpt.isEmpty());
        var ai = new AiCopilotService(RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta/models").build(), new ObjectMapper());
        ReflectionTestUtils.setField(ai, "apiKey", key);
        ReflectionTestUtils.setField(ai, "model", System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3-flash-preview"));
        ReflectionTestUtils.setField(ai, "temperature", 0.2);
        assertFalse(ai.summarizePages(excerpt).summary().isBlank());
    }
}
