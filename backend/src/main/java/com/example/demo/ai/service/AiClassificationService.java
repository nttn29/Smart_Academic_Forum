package com.example.demo.ai.service;

import com.example.demo.ai.client.GeminiApiClient;
import com.example.demo.ai.client.GeminiSettings;
import com.example.demo.ai.dto.ClassifyResponse;
import com.example.demo.ai.dto.ExtractKeywordsResponse;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Xử lý phân loại môn học/chủ đề và trích xuất từ khóa tìm kiếm học thuật.
 */
public class AiClassificationService {

    private static final Logger log = LoggerFactory.getLogger(AiClassificationService.class);

    private final GeminiApiClient geminiClient;
    private final ObjectMapper objectMapper;

    public AiClassificationService(GeminiApiClient geminiClient, ObjectMapper objectMapper) {
        this.geminiClient = geminiClient;
        this.objectMapper = objectMapper;
    }

    public ClassifyResponse classifyContent(String text, GeminiSettings settings) {
        if (text == null || text.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung trống.");
        }
        if (settings.isApiKeyMissing()) {
            throw geminiClient.missingKey();
        }

        String prompt = """
                Bạn là trợ lý AI phân loại học thuật của hệ thống Smart Academic Forum (C1SE.73).
                Hãy phân tích câu hỏi hoặc tài liệu sau và xác định thông tin phân loại:

                --- NỘI DUNG ---
                %s
                --- HẾT NỘI DUNG ---

                Yêu cầu:
                1. subject: Tên môn học phù hợp nhất trong chương trình đào tạo đại học (ví dụ: Lập trình Java, Cơ sở dữ liệu, Cấu trúc dữ liệu và giải thuật, Mạng máy tính, Trí tuệ nhân tạo, Toán rời rạc, Kỹ thuật phần mềm, Hệ điều hành, v.v.).
                2. topic: Chủ đề cụ thể trong môn học đó (ví dụ: Dependency Injection, Khóa ngoại SQL, Thuật toán Dijkstra, Quản lý bộ nhớ, v.v.).
                3. tags: Mảng gồm chính xác 3 từ khóa (tags) quan trọng nhất liên quan trực tiếp đến nội dung.

                BẮT BUỘC định dạng kết quả là JSON thuần (không có markdown formatting, không có ```json):
                {
                  "subject": "Tên môn học",
                  "topic": "Chủ đề cụ thể",
                  "tags": ["tag1", "tag2", "tag3"]
                }
                """.formatted(text);

        try {
            String rawJson = geminiClient.callGemini(prompt, true, settings);
            JsonNode root = objectMapper.readTree(AiJsonUtils.cleanJsonOutput(rawJson));

            String subject = root.path("subject").asText("");
            String topic = root.path("topic").asText("");
            List<String> tags = AiJsonUtils.extractStringList(root.path("tags"));

            if (subject.isBlank() || topic.isBlank() || tags.size() < 3) {
                throw new IllegalStateException("Gemini không trả phân loại hợp lệ.");
            }
            if (tags.size() > 3) {
                tags = tags.subList(0, 3);
            }

            return new ClassifyResponse(subject, topic, tags);
        } catch (Exception e) {
            String errorMessage = geminiClient.resolveErrorMessage(e, "phân loại nội dung", settings.model());
            log.error("Lỗi khi gọi Gemini API classifyContent: {}", e.getMessage());
            throw geminiClient.aiError(e, errorMessage, settings.model());
        }
    }

    public ExtractKeywordsResponse extractSearchKeywords(String query, GeminiSettings settings) {
        if (query == null || query.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chuỗi tìm kiếm trống.");
        }
        if (settings.isApiKeyMissing()) {
            throw geminiClient.missingKey();
        }

        String prompt = """
                Bạn là trợ lý AI học thuật của hệ thống Smart Academic Forum (C1SE.73).
                Hãy trích xuất các từ khóa học thuật cốt lõi từ câu truy vấn/câu hỏi sau để phục vụ tìm kiếm bài viết và tài liệu liên quan trong diễn đàn:

                --- CÂU TRUY VẤN ---
                %s
                --- HẾT CÂU TRUY VẤN ---

                Yêu cầu:
                1. keywords: Danh sách từ 3 đến 6 từ khóa học thuật quan trọng, đã loại bỏ từ nối, đại từ, thắc mắc thông thường.
                2. searchOptimizedQuery: Cụm từ khóa ngắn gọn, tối ưu để đưa vào thanh tìm kiếm Elasticsearch/SQL.

                BẮT BUỘC định dạng kết quả là JSON thuần (không có markdown formatting, không có ```json):
                {
                  "keywords": ["từ khóa 1", "từ khóa 2", "từ khóa 3"],
                  "searchOptimizedQuery": "chuỗi từ khóa tối ưu"
                }
                """.formatted(query);

        try {
            String rawJson = geminiClient.callGemini(prompt, true, settings);
            JsonNode root = objectMapper.readTree(AiJsonUtils.cleanJsonOutput(rawJson));

            List<String> keywords = AiJsonUtils.extractStringList(root.path("keywords"));
            String searchOptimizedQuery = root.path("searchOptimizedQuery").asText("");

            if (keywords.isEmpty()) {
                throw new IllegalStateException("Gemini không trả từ khóa hợp lệ.");
            }
            if (searchOptimizedQuery.isBlank()) {
                searchOptimizedQuery = String.join(" ", keywords);
            }

            return new ExtractKeywordsResponse(query, keywords, searchOptimizedQuery);
        } catch (Exception e) {
            String errorMessage = geminiClient.resolveErrorMessage(e, "trích xuất từ khóa tìm kiếm", settings.model());
            log.error("Lỗi khi gọi Gemini API extractSearchKeywords: {}", e.getMessage());
            throw geminiClient.aiError(e, errorMessage, settings.model());
        }
    }
}
