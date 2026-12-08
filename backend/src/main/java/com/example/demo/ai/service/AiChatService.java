package com.example.demo.ai.service;

import com.example.demo.ai.client.GeminiApiClient;
import com.example.demo.ai.client.GeminiSettings;
import com.example.demo.ai.dto.ChatResponse;
import com.example.demo.ai.dto.ChatResponse.MatchedResource;
import com.example.demo.ai.service.AiAttachmentResourceService.AttachmentSearchResult;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Xử lý trò chuyện học thuật với AI Academic Copilot (trực tiếp hoặc kèm ngữ cảnh tài liệu và lịch sử hội thoại).
 */
public class AiChatService {

    private final GeminiApiClient geminiClient;
    private final AiAcademicPolicy policy;

    AiChatService(GeminiApiClient geminiClient, AiAcademicPolicy policy) {
        this.geminiClient = geminiClient;
        this.policy = policy;
    }

    public ChatResponse chat(String message, GeminiSettings settings) {
        return chatWithContext(message, null, null, null, settings);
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

        Map<String, Object> input = new LinkedHashMap<>();
        input.put("question", message);
        input.put("conversationHistory", recentTurns(history, 12, 1200));
        String instructions = "Giải đáp câu hỏi học thuật một cách thân thiện, chính xác, súc tích và dễ hiểu.";
        if (pages != null) {
            if (pages.stream().allMatch(String::isBlank)) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                        "Tài liệu không có lớp chữ để AI đọc.");
            }
            input.put("documentExcerpts", scoreExcerpts(message, pages).stream().limit(5).map(Map.Entry::getValue).toList());
            instructions += " Ưu tiên trích đoạn tài liệu và dẫn [Trang N]."
                    + " Khi trích đoạn chưa đủ để trả lời, nói rõ điều đó trước khi dùng kiến thức chung.";
        } else if (attachmentContext != null && !attachmentContext.isBlank()) {
            input.put("previousAttachmentContext", truncate(attachmentContext, 14_000));
            instructions += " Nếu câu hỏi nhắc tới tệp trước, dùng ngữ cảnh tệp làm dữ liệu tham khảo.";
        }

        try {
            return new ChatResponse(policy.generate("hỏi đáp học thuật", instructions, input, false, settings));
        } catch (AiAcademicPolicy.Refusal refusal) {
            return new ChatResponse(refusal.getReason());
        } catch (Exception error) {
            throw geminiClient.aiError(error, geminiClient.resolveErrorMessage(error, "trò chuyện AI"));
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
                        ? "Hãy phân tích ảnh, giải đáp các câu hỏi học thuật trong ảnh và gợi ý tài liệu liên quan."
                        : "Hãy tóm tắt nội dung học thuật trong tài liệu và gợi ý tài liệu liên quan.")
                : message.trim();
        String name = Objects.toString(attachment.fileName(), "");
        String text = Objects.toString(attachment.extractedText(), "").trim();
        List<String> images = attachment.imageDataUrls() == null ? List.of() : attachment.imageDataUrls();
        List<MatchedResource> resources = attachment.matchedResources() == null ? List.of() : attachment.matchedResources();

        Map<String, Object> input = new LinkedHashMap<>();
        input.put("question", question);
        input.put("conversationHistory", recentTurns(history, 8, 800));
        input.put("attachmentName", name);
        input.put("attachmentType", Objects.toString(attachment.attachmentType(), ""));
        input.put("attachmentText", truncate(text, 14_000));
        input.put("relatedResources", resources);
        input.put("resourceExcerpts", attachment.resourceExcerpts() == null ? List.of() : attachment.resourceExcerpts());

        String instructions = """
                Giải đáp câu hỏi học thuật dựa trên tệp hoặc ảnh, quan sát công thức và bài tập trong ảnh nếu có.
                Nêu tài liệu liên quan và lý do phù hợp nếu có dữ liệu; nếu danh sách trống, nói ngắn gọn rằng kho
                tài liệu chưa có mục khớp trực tiếp. Khi nội dung tệp không đọc được, nói rõ phần thiếu dữ liệu.
                """;

        String attachmentExcerpt = text.isBlank() ? "" : "Tên tệp: " + name + "\n" + truncate(text, 12_000);
        try {
            String reply = policy.generate("hỏi đáp kèm tệp", instructions, input, false, images,
                    Map.of("resources", resources, "attachmentName", name, "attachmentContext", attachmentExcerpt), settings);
            String savedContext = attachmentExcerpt.isBlank()
                    ? "Tên ảnh: " + name + "\nPhân tích trước đó: " + truncate(reply, 4000)
                    : attachmentExcerpt;
            return new ChatResponse(reply, resources, savedContext);
        } catch (AiAcademicPolicy.Refusal refusal) {
            return new ChatResponse(refusal.getReason());
        } catch (Exception error) {
            throw geminiClient.aiError(error, geminiClient.resolveErrorMessage(error, "đọc tệp/ảnh và trả lời câu hỏi"));
        }
    }

    private static List<String> recentTurns(List<String> history, int limit, int maxChars) {
        if (history == null) return List.of();
        List<String> turns = history.stream().filter(Objects::nonNull).toList();
        return turns.subList(Math.max(0, turns.size() - limit), turns.size()).stream()
                .map(turn -> truncate(turn, maxChars))
                .toList();
    }

    private static String truncate(String text, int limit) {
        return text.substring(0, Math.min(limit, text.length()));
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
