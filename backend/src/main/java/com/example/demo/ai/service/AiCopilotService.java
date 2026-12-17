package com.example.demo.ai.service;

import com.example.demo.ai.client.GeminiApiClient;
import com.example.demo.ai.client.GeminiSettings;
import com.example.demo.ai.dto.ChatResponse;
import com.example.demo.ai.dto.ClassifyResponse;
import com.example.demo.ai.dto.ExtractKeywordsResponse;
import com.example.demo.ai.dto.SummarizeResponse;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

/**
 * Facade điều phối các dịch vụ AI Academic Copilot.
 * Các xử lý chuyên biệt được phân tách thành AiSummaryService, AiClassificationService, AiChatService.
 */
@Service
public class AiCopilotService {

    private final AiSummaryService summaryService;
    private final AiClassificationService classificationService;
    private final AiChatService chatService;

    @Value("${gemini.summary-cache-path:./uploads/ai-summary-cache}")
    private String summaryCachePath = "./uploads/ai-summary-cache";

    @Value("${gemini.summary-input-chars:48000}")
    private int summaryInputChars = 48000;

    @Value("${gemini.max-output-tokens:4096}")
    private int maxOutputTokens = 4096;

    @Value("${gemini.api-key:}")
    private String apiKey;

    @Value("${gemini.api-url:https://generativelanguage.googleapis.com/v1beta/models}")
    private String apiUrl = "https://generativelanguage.googleapis.com/v1beta/models";

    @Value("${gemini.api-format:auto}")
    private String apiFormat = "auto";

    @Value("${gemini.model:gemini-3-flash-preview}")
    private String model;

    @Value("${gemini.temperature:0.3}")
    private double temperature;

    public AiCopilotService(RestClient geminiRestClient, ObjectMapper objectMapper) {
        GeminiApiClient geminiClient = new GeminiApiClient(geminiRestClient, objectMapper);
        AiAcademicPolicy policy = new AiAcademicPolicy(geminiClient, objectMapper);
        this.summaryService = new AiSummaryService(geminiClient, objectMapper, policy);
        this.classificationService = new AiClassificationService(geminiClient, objectMapper, policy);
        this.chatService = new AiChatService(geminiClient, policy);
    }

    /**
     * Tóm tắt nội dung tài liệu/bài viết dài thành các ý chính ngắn gọn kèm 3–5 từ khóa quan trọng.
     */
    public SummarizeResponse summarizeDocument(String content) {
        return summaryService.summarizeDocument(content, currentSettings());
    }

    /**
     * Phân tích câu hỏi/tài liệu và trả về kết quả JSON thuần gồm 3 trường: subject, topic, và tags.
     */
    public ClassifyResponse classifyContent(String text) {
        return classificationService.classifyContent(text, currentSettings());
    }

    /**
     * Trích xuất từ khóa học thuật cốt lõi để phục vụ tìm kiếm bài viết và tài liệu tương tự.
     */
    public ExtractKeywordsResponse extractSearchKeywords(String query) {
        return classificationService.extractSearchKeywords(query, currentSettings());
    }

    /**
     * Trò chuyện, giải đáp thắc mắc học tập với AI Academic Copilot.
     */
    public ChatResponse chat(String message) {
        return chatService.chat(message, currentSettings());
    }

    /**
     * Tóm tắt tài liệu nhiều trang (tự động chia nhỏ và lưu cache theo nội dung).
     */
    public SummarizeResponse summarizePages(List<String> pages) {
        return summaryService.summarizePages(pages, currentSettings());
    }

    /**
     * Trò chuyện AI kèm ngữ cảnh tài liệu và lịch sử hội thoại.
     */
    public ChatResponse chatWithContext(String message, List<String> pages, List<String> history) {
        return chatService.chatWithContext(message, pages, history, null, currentSettings());
    }

    public ChatResponse chatWithContext(String message, List<String> pages, List<String> history, String attachmentContext) {
        return chatService.chatWithContext(message, pages, history, attachmentContext, currentSettings());
    }

    /**
     * Trò chuyện AI kèm tệp/ảnh đính kèm và tra cứu tài liệu liên quan trong Kho tài liệu.
     */
    public ChatResponse chatWithAttachment(
            String message,
            AiAttachmentResourceService.AttachmentSearchResult attachment,
            List<String> history) {
        return chatService.chatWithAttachment(message, attachment, history, currentSettings());
    }

    public ChatResponse chatWithLibrary(String message, List<String> history, String attachmentContext,
            AiLibrarySearchService.Result search) {
        return chatService.chatWithLibrary(message, history, attachmentContext, search, currentSettings());
    }

    private GeminiSettings currentSettings() {
        return new GeminiSettings(apiKey, model, temperature, maxOutputTokens, summaryCachePath, summaryInputChars, apiUrl, apiFormat);
    }
}
