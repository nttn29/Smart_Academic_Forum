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
import com.example.demo.ai.service.AiLibrarySearchService;
import com.example.demo.auth.Account;
import com.example.demo.auth.AuthRateLimiter;
import com.example.demo.resource_hub.ResourceHubService;
import java.util.ArrayList;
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
    private static final int MAX_CHAT_CHARS = 8000;
    private static final int MAX_HISTORY_JSON_CHARS = 24_000;

    private final AiCopilotService aiCopilotService;
    private final ResourceHubService resources;
    private final AiAttachmentResourceService attachmentResourceService;
    private final AiLibrarySearchService library;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AuthRateLimiter limits;

    public AiCopilotController(AiCopilotService aiCopilotService, ResourceHubService resources) {
        this(aiCopilotService, resources, null, new AuthRateLimiter(), null);
    }

    @Autowired
    public AiCopilotController(
            AiCopilotService aiCopilotService,
            ResourceHubService resources,
            @Autowired(required = false) AiAttachmentResourceService attachmentResourceService,
            AuthRateLimiter limits,
            AiLibrarySearchService library) {
        this.aiCopilotService = aiCopilotService;
        this.resources = resources;
        this.attachmentResourceService = attachmentResourceService;
        this.limits = limits;
        this.library = library;
    }

    /**
     * Endpoint tóm tắt tài liệu / bài viết dài.
     * POST /api/ai/summarize
     */
    @PostMapping("/summarize")
    public SummarizeResponse summarize(@RequestBody SummarizeRequest request) {
        authorizeRequest();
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
        authorizeRequest();
        if (request == null || request.text() == null || request.text().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung văn bản (text) không được để trống.");
        }
        return aiCopilotService.classifyContent(boundedText(request.text()));
    }

    /**
     * Endpoint trích xuất từ khóa tìm kiếm học thuật cốt lõi.
     * POST /api/ai/extract-keywords
     */
    @PostMapping("/extract-keywords")
    public ExtractKeywordsResponse extractKeywords(@RequestBody ExtractKeywordsRequest request) {
        authorizeRequest();
        if (request == null || request.query() == null || request.query().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Câu truy vấn (query) không được để trống.");
        }
        return aiCopilotService.extractSearchKeywords(boundedText(request.query()));
    }

    /**
     * Endpoint trò chuyện và hỏi đáp học thuật với AI Copilot.
     * POST /api/ai/chat
     */
    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody ChatRequest request) {
        authorizeRequest();
        if (request == null || request.message() == null || request.message().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung tin nhắn không được để trống.");
        }
        String trimmedMessage = boundedText(request.message());
        List<String> safeHistory = boundedHistory(request.history());
        if (request.documentId() != null) {
            if (request.documentId() < 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ID tài liệu không hợp lệ.");
            return aiCopilotService.chatWithContext(trimmedMessage, resources.documentPages(request.documentId()), safeHistory);
        }
        String safeAttachmentContext = request.attachmentContext() == null ? null : request.attachmentContext().trim();
        if (safeAttachmentContext != null && safeAttachmentContext.length() > 16_000) {
            safeAttachmentContext = safeAttachmentContext.substring(0, 16_000);
        }
        if (library != null) {
            var search = library.search(trimmedMessage, safeHistory);
            if (search.libraryRequested() || !search.sources().isEmpty()) {
                return aiCopilotService.chatWithLibrary(trimmedMessage, safeHistory, safeAttachmentContext, search);
            }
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
        authorizeRequest();
        if (attachmentResourceService == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ tra cứu tệp đính kèm chưa sẵn sàng.");
        }
        String trimmedMessage = message == null ? "" : boundedText(message);
        List<String> safeHistory = List.of();
        if (historyJson != null && !historyJson.isBlank()) {
            if (historyJson.length() > MAX_HISTORY_JSON_CHARS) {
                throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Lịch sử chat quá dài.");
            }
            try {
                List<String> parsed = objectMapper.readValue(historyJson, new TypeReference<List<String>>() {});
                safeHistory = boundedHistory(parsed);
            } catch (tools.jackson.core.JacksonException invalidHistory) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lịch sử chat không hợp lệ.");
            }
        }

        var searchResult = attachmentResourceService.inspectAndSearch(file, trimmedMessage);
        return aiCopilotService.chatWithAttachment(trimmedMessage, searchResult, safeHistory);
    }

    private void authorizeRequest() {
        Account account = Account.current();
        limits.check("copilot", account.role() + ":" + account.id(), 12, 60);
    }

    private static String boundedText(String value) {
        String text = value.trim();
        if (text.length() > MAX_CHAT_CHARS) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Nội dung quá dài (tối đa 8.000 ký tự).");
        }
        return text;
    }

    private static List<String> boundedHistory(List<String> history) {
        if (history == null) return List.of();
        List<String> turns = new ArrayList<>();
        for (int i = history.size() - 1; i >= 0 && turns.size() < 12; i--) {
            String turn = history.get(i);
            if (turn != null && !turn.isBlank()) {
                String text = turn.trim();
                turns.add(text.substring(0, Math.min(1200, text.length())));
            }
        }
        return List.copyOf(turns.reversed());
    }
}
