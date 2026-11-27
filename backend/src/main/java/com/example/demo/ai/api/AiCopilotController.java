package com.example.demo.ai.api;

import com.example.demo.ai.dto.ChatRequest;
import com.example.demo.ai.dto.ChatResponse;
import com.example.demo.ai.dto.ClassifyRequest;
import com.example.demo.ai.dto.ClassifyResponse;
import com.example.demo.ai.dto.ExtractKeywordsRequest;
import com.example.demo.ai.dto.ExtractKeywordsResponse;
import com.example.demo.ai.dto.SummarizeRequest;
import com.example.demo.ai.dto.SummarizeResponse;
import com.example.demo.ai.service.AiAttachmentResourceService;
import com.example.demo.ai.service.AiCopilotService;
import com.example.demo.resource_hub.ResourceHubService;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class AiCopilotController {

    private final AiCopilotService aiCopilotService;
    private final ResourceHubService resources;
    private final AiAttachmentResourceService attachmentResourceService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AiCopilotController(AiCopilotService aiCopilotService, ResourceHubService resources) {
        this(aiCopilotService, resources, null);
    }

    @Autowired
    public AiCopilotController(
            AiCopilotService aiCopilotService,
            ResourceHubService resources,
            @Autowired(required = false) AiAttachmentResourceService attachmentResourceService) {
        this.aiCopilotService = aiCopilotService;
        this.resources = resources;
        this.attachmentResourceService = attachmentResourceService;
    }

    /**
     * Endpoint tóm tắt tài liệu / bài viết dài.
     * POST /api/ai/summarize
     */
    @PostMapping("/summarize")
    public SummarizeResponse summarize(@RequestBody SummarizeRequest request) {
        if (request != null && request.documentId() != null) {
            if (request.documentId() < 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ID tài liệu không hợp lệ.");
            return aiCopilotService.summarizePages(resources.documentPages(request.documentId()));
        }
        if (request == null || request.content() == null || request.content().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung (content) không được để trống.");
        }
        if (request.content().length() > 30000) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Nội dung quá dài; hãy gửi documentId.");
        return aiCopilotService.summarizeDocument(request.content().trim());
    }

    /**
     * Endpoint phân loại môn học, chủ đề và 3 từ khóa.
     * POST /api/ai/classify
     */
    @PostMapping("/classify")
    public ClassifyResponse classify(@RequestBody ClassifyRequest request) {
        if (request == null || request.text() == null || request.text().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung văn bản (text) không được để trống.");
        }
        return aiCopilotService.classifyContent(request.text().trim());
    }

    /**
     * Endpoint trích xuất từ khóa tìm kiếm học thuật cốt lõi.
     * POST /api/ai/extract-keywords
     */
    @PostMapping("/extract-keywords")
    public ExtractKeywordsResponse extractKeywords(@RequestBody ExtractKeywordsRequest request) {
        if (request == null || request.query() == null || request.query().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Câu truy vấn (query) không được để trống.");
        }
        return aiCopilotService.extractSearchKeywords(request.query().trim());
    }

    /**
     * Endpoint trò chuyện và hỏi đáp học thuật với AI Copilot.
     * POST /api/ai/chat
     */
    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody ChatRequest request) {
        if (request == null || request.message() == null || request.message().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung tin nhắn không được để trống.");
        }
        String trimmedMessage = request.message().trim();
        if (trimmedMessage.length() > 8000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn quá dài (tối đa 8.000 ký tự).");
        }
        java.util.List<String> safeHistory = null;
        if (request.history() != null && !request.history().isEmpty()) {
            java.util.List<String> nonNull = request.history().stream()
                    .filter(java.util.Objects::nonNull)
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            int start = Math.max(0, nonNull.size() - 12);
            safeHistory = nonNull.subList(start, nonNull.size()).stream()
                    .map(turn -> turn.length() > 1500 ? turn.substring(0, 1500) : turn)
                    .toList();
        }
        if (request.documentId() != null)
            return aiCopilotService.chatWithContext(trimmedMessage, resources.documentPages(request.documentId()), safeHistory);
        String safeAttachmentContext = request.attachmentContext() == null ? null : request.attachmentContext().trim();
        if (safeAttachmentContext != null && safeAttachmentContext.length() > 16_000) {
            safeAttachmentContext = safeAttachmentContext.substring(0, 16_000);
        }
        return aiCopilotService.chatWithContext(trimmedMessage, null, safeHistory, safeAttachmentContext);
    }

    /**
     * Endpoint trò chuyện AI kèm tệp/ảnh đính kèm và tra cứu tài liệu liên quan trong Kho tài liệu.
     * POST /api/ai/chat-with-attachment
     */
    @PostMapping(path = "/chat-with-attachment", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatResponse chatWithAttachment(
            @RequestParam("file") MultipartFile file,
            @RequestParam(name = "message", required = false, defaultValue = "") String message,
            @RequestParam(name = "history", required = false) String historyJson) {
        if (attachmentResourceService == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ tra cứu tệp đính kèm chưa sẵn sàng.");
        }
        String trimmedMessage = message == null ? "" : message.trim();
        if (trimmedMessage.length() > 8000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn quá dài (tối đa 8.000 ký tự).");
        }

        List<String> safeHistory = null;
        if (historyJson != null && !historyJson.isBlank()) {
            try {
                List<String> parsed = objectMapper.readValue(historyJson, new TypeReference<List<String>>() {});
                if (parsed != null && !parsed.isEmpty()) {
                    List<String> nonNull = parsed.stream()
                            .filter(java.util.Objects::nonNull)
                            .map(String::trim)
                            .filter(s -> !s.isEmpty())
                            .toList();
                    int start = Math.max(0, nonNull.size() - 12);
                    safeHistory = nonNull.subList(start, nonNull.size()).stream()
                            .map(turn -> turn.length() > 1500 ? turn.substring(0, 1500) : turn)
                            .toList();
                }
            } catch (Exception ignored) {
                // Bỏ qua lịch sử không hợp lệ
            }
        }

        var searchResult = attachmentResourceService.inspectAndSearch(file, trimmedMessage);
        return aiCopilotService.chatWithAttachment(trimmedMessage, searchResult, safeHistory);
    }
}
