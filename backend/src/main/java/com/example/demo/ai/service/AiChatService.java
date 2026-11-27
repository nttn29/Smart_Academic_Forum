package com.example.demo.ai.service;

import com.example.demo.ai.client.GeminiApiClient;
import com.example.demo.ai.client.GeminiSettings;
import com.example.demo.ai.dto.ChatResponse;
import com.example.demo.ai.dto.ChatResponse.MatchedResource;
import com.example.demo.ai.service.AiAttachmentResourceService.AttachmentSearchResult;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Xử lý trò chuyện học thuật với AI Academic Copilot (trực tiếp hoặc kèm ngữ cảnh tài liệu và lịch sử hội thoại).
 */
public class AiChatService {

    private static final Logger log = LoggerFactory.getLogger(AiChatService.class);

    private final GeminiApiClient geminiClient;

    public AiChatService(GeminiApiClient geminiClient) {
        this.geminiClient = geminiClient;
    }

    public ChatResponse chat(String message, GeminiSettings settings) {
        if (message == null || message.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn trống.");
        }
        if (settings.isApiKeyMissing()) {
            throw geminiClient.missingKey();
        }

        String prompt = """
                Bạn là AI Academic Copilot - trợ lý học thuật thông minh của Diễn đàn học tập Đại học Duy Tân (DTU Academic Forum).
                Hãy giải đáp câu hỏi của sinh viên/giảng viên về môn học, bài tập, kiến thức công nghệ thông tin hoặc học thuật một cách thân thiện, chính xác, súc tích và dễ hiểu.
                
                Câu hỏi của người dùng:
                %s
                """.formatted(message);

        try {
            String reply = geminiClient.callGemini(prompt, false, settings);
            return new ChatResponse(reply);
        } catch (Exception e) {
            String errorMessage = geminiClient.resolveErrorMessage(e, "trò chuyện AI Copilot", settings.model());
            log.error("Lỗi khi gọi Gemini API chat: {}", e.getMessage());
            throw geminiClient.aiError(e, errorMessage, settings.model());
        }
    }

    public ChatResponse chatWithContext(String message, List<String> pages, List<String> history, GeminiSettings settings) {
        return chatWithContext(message, pages, history, null, settings);
    }

    public ChatResponse chatWithContext(
            String message,
            List<String> pages,
            List<String> history,
            String attachmentContext,
            GeminiSettings settings) {
        if (message == null || message.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn trống.");
        }
        if (settings.isApiKeyMissing()) {
            throw geminiClient.missingKey();
        }

        StringBuilder prompt = new StringBuilder("Bạn là AI Academic của Diễn đàn học thuật Đại học Duy Tân. Trả lời bằng tiếng Việt, chính xác, dễ hiểu. ");
        if (pages != null) {
            if (pages.stream().allMatch(String::isBlank)) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                        "Tài liệu không có lớp chữ để AI đọc.");
            }
            prompt.append("Ưu tiên các trích đoạn tài liệu sau. Chỉ khẳng định điều được tài liệu hỗ trợ, dẫn [Trang N]. ")
                    .append("Nếu không tìm thấy thông tin trong tài liệu, nói rõ điều đó trước khi dùng kiến thức chung.\n");

            List<Map.Entry<Integer, String>> scored = scoreExcerpts(message, pages);
            prompt.append("TRÍCH ĐOẠN:\n");
            scored.stream().limit(5).forEach(item -> prompt.append(item.getValue()).append("\n"));
        } else if (attachmentContext != null && !attachmentContext.isBlank()) {
            String safeContext = attachmentContext.length() > 14_000
                    ? attachmentContext.substring(0, 14_000)
                    : attachmentContext;
            prompt.append("Người dùng đang hỏi tiếp về tệp/ảnh đã đính kèm trước đó. ")
                    .append("Hãy dựa vào nội dung tệp đính kèm dưới đây để trả lời chính xác câu hỏi:\n")
                    .append("NỘI DUNG TỆP ĐÍNH KÈM:\n").append(safeContext).append("\n");
        }

        if (history != null && !history.isEmpty()) {
            List<String> validTurns = history.stream().filter(Objects::nonNull).toList();
            if (!validTurns.isEmpty()) {
                prompt.append("HỘI THOẠI TRƯỚC:\n");
                int start = Math.max(0, validTurns.size() - 12);
                validTurns.subList(start, validTurns.size())
                        .forEach(turn -> prompt.append(turn, 0, Math.min(turn.length(), 1200)).append('\n'));
            }
        }

        prompt.append("CÂU HỎI HIỆN TẠI: ").append(message);
        try {
            return new ChatResponse(geminiClient.callGemini(prompt.toString(), false, settings));
        } catch (Exception error) {
            throw geminiClient.aiError(error, geminiClient.resolveErrorMessage(error, "trò chuyện AI", settings.model()), settings.model());
        }
    }

    public ChatResponse chatWithAttachment(
            String message,
            AttachmentSearchResult attachment,
            List<String> history,
            GeminiSettings settings) {
        if (settings.isApiKeyMissing()) {
            throw geminiClient.missingKey();
        }

        String question = (message == null || message.isBlank())
                ? ("image".equals(attachment.attachmentType())
                        ? "Hãy đọc và phân tích chi tiết nội dung trong hình ảnh này, giải đáp các câu hỏi/bài tập nếu có và gợi ý tài liệu liên quan trong Kho tài liệu."
                        : "Hãy đọc và phân tích nội dung tệp tài liệu này, tóm tắt các ý chính và gợi ý tài liệu liên quan trong Kho tài liệu.")
                : message.trim();

        boolean hasVisionImages = attachment.imageDataUrls() != null && !attachment.imageDataUrls().isEmpty();

        StringBuilder prompt = new StringBuilder();
        prompt.append("Bạn là AI Academic của Diễn đàn học thuật Đại học Duy Tân (DTU Academic Forum).\n");
        prompt.append("Trả lời bằng tiếng Việt rõ ràng, chính xác, súc tích và dễ hiểu.\n");
        prompt.append("Người dùng vừa đính kèm một ")
                .append("image".equals(attachment.attachmentType()) ? "hình ảnh" : "tệp tài liệu")
                .append(" tên '").append(attachment.fileName()).append("'.\n");

        if (hasVisionImages) {
            prompt.append("Hình ảnh đính kèm đã được gửi trực tiếp cho bạn. Hãy quan sát kỹ chữ viết, công thức, sơ đồ, bảng biểu, code hoặc bài tập trong ảnh để trả lời chính xác nhất.\n");
        }

        String extractedText = attachment.extractedText() == null ? "" : attachment.extractedText().trim();
        if (!extractedText.isBlank()) {
            String excerpt = extractedText.length() > 14_000
                    ? extractedText.substring(0, 14_000)
                    : extractedText;
            prompt.append("\nNỘI DUNG VĂN BẢN TRÍCH XUẤT TỪ TỆP/ẢNH ĐÍNH KÈM:\n").append(excerpt).append("\n");
        } else if (!hasVisionImages) {
            prompt.append("\n(Không trích xuất được chữ rõ ràng từ tệp này; hãy dựa vào tên tệp, câu hỏi của người dùng và danh sách Kho tài liệu bên dưới.)\n");
        }

        List<MatchedResource> resources = attachment.matchedResources();
        if (resources != null && !resources.isEmpty()) {
            prompt.append("\nCÁC TÀI LIỆU TÌM THẤY TRONG KHO TÀI LIỆU DTU:\n");
            for (int i = 0; i < resources.size(); i++) {
                MatchedResource r = resources.get(i);
                prompt.append(i + 1).append(". [").append(r.subjectCode()).append("] ")
                        .append(r.title())
                        .append(" (Loại: ").append(r.category())
                        .append(", Tệp: ").append(r.fileName())
                        .append(", Tác giả: ").append(r.teacher()).append(")\n");
            }
            if (attachment.resourceExcerpts() != null && !attachment.resourceExcerpts().isEmpty()) {
                prompt.append("\nTRÍCH ĐOẠN NỘI DUNG TỪ KHO TÀI LIỆU:\n");
                for (String snippet : attachment.resourceExcerpts()) {
                    prompt.append(snippet).append("\n");
                }
            }
            prompt.append("\nYÊU CẦU TRẢ LỜI:\n")
                    .append("1) Trả lời trực tiếp và chi tiết câu hỏi của người dùng dựa trên nội dung tệp/ảnh đính kèm.\n")
                    .append("2) Nêu các tài liệu liên quan tìm thấy trong Kho tài liệu DTU và lý do phù hợp.\n");
        } else {
            prompt.append("\nYÊU CẦU TRẢ LỜI:\n")
                    .append("1) Đọc và trả lời trực tiếp, chi tiết câu hỏi của người dùng dựa trên nội dung tệp/ảnh đính kèm.\n")
                    .append("2) Cuối câu trả lời, ghi chú ngắn gọn rằng Kho tài liệu DTU hiện chưa có tài liệu khớp trực tiếp với tệp này.\n");
        }

        if (history != null && !history.isEmpty()) {
            List<String> validTurns = history.stream().filter(Objects::nonNull).toList();
            if (!validTurns.isEmpty()) {
                prompt.append("\nHỘI THOẠI TRƯỚC:\n");
                int start = Math.max(0, validTurns.size() - 8);
                validTurns.subList(start, validTurns.size())
                        .forEach(turn -> prompt.append(turn, 0, Math.min(turn.length(), 800)).append('\n'));
            }
        }

        prompt.append("\nCÂU HỎI CỦA NGƯỜI DÙNG: ").append(question);

        try {
            String reply = geminiClient.callGemini(prompt.toString(), false, settings, attachment.imageDataUrls());
            String savedContext = !extractedText.isBlank()
                    ? ("Tên tệp: " + attachment.fileName() + "\n" + (extractedText.length() > 12_000 ? extractedText.substring(0, 12_000) : extractedText))
                    : ("Tên ảnh: " + attachment.fileName() + "\nPhân tích trước đó: " + (reply.length() > 4000 ? reply.substring(0, 4000) : reply));
            return new ChatResponse(reply, resources, savedContext);
        } catch (Exception error) {
            throw geminiClient.aiError(error, geminiClient.resolveErrorMessage(error, "đọc tệp/ảnh và trả lời câu hỏi", settings.model()), settings.model());
        }
    }

    private List<Map.Entry<Integer, String>> scoreExcerpts(String message, List<String> pages) {
        List<Map.Entry<Integer, String>> scored = new ArrayList<>();
        Set<String> terms = new HashSet<>(Arrays.asList(message.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")));
        terms.removeIf(term -> term.length() < 3);

        for (int i = 0; i < pages.size(); i++) {
            String page = pages.get(i);
            for (int offset = 0; offset < page.length(); offset += 3500) {
                String part = page.substring(offset, Math.min(page.length(), offset + 3500));
                String lower = part.toLowerCase(Locale.ROOT);
                int score = terms.stream().mapToInt(term -> lower.contains(term) ? 1 : 0).sum();
                scored.add(Map.entry(score, "[Trang " + (i + 1) + "] " + part));
            }
        }
        scored.sort((a, b) -> Integer.compare(b.getKey(), a.getKey()));
        return scored;
    }
}
