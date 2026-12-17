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

    public ChatResponse chatWithLibrary(String message, List<String> history, String attachmentContext,
            AiLibrarySearchService.Result search, GeminiSettings settings) {
        if (settings.isApiKeyMissing()) throw geminiClient.missingKey();

        List<MatchedResource> documents = search.sources().stream().map(AiLibrarySearchService.Source::document).toList();
        List<Map<String, Object>> excerpts = new ArrayList<>();
        for (int i = 0; i < search.sources().size(); i++) {
            var source = search.sources().get(i);
            excerpts.add(Map.of("source", i + 1, "title", Objects.toString(source.document().title(), ""),
                    "subjectCode", Objects.toString(source.document().subjectCode(), ""),
                    "excerpt", source.excerpt()));
        }
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("question", message);
        input.put("conversationHistory", recentTurns(history, 12, 1200));
        input.put("libraryRequested", search.libraryRequested());
        input.put("lecturerLibraryOnly", search.lecturerOnly());
        input.put("librarySources", excerpts);
        if (attachmentContext != null && !attachmentContext.isBlank()) {
            input.put("previousAttachmentContext", truncate(attachmentContext, 14_000));
        }

        String instructions = """
                Máy chủ đã tra cứu Kho tài liệu SAF theo quyền người dùng. Dùng librarySources để tìm và trả lời.
                Khi gợi ý tài liệu hoặc dùng trích đoạn, dẫn số có thật theo dạng [Nguồn 1]. Chỉ gọi một nhận định
                là có căn cứ trong kho khi trích đoạn tương ứng hỗ trợ nhận định đó. Mục không có trích đoạn
                chỉ dùng để gợi ý tệp theo tiêu đề hoặc mã môn. Không tự tạo tên tài liệu, số nguồn hoặc đường dẫn.
                Khi người dùng hỏi riêng kho giảng viên, chỉ dùng danh sách kho giảng viên. Nếu họ yêu cầu tìm
                trong kho và danh sách trống, nói rõ chưa tìm thấy tài liệu phù hợp trong kho đã yêu cầu.
                Nếu cần kiến thức học thuật chung, tách rõ khỏi phần dựa trên tài liệu. Khi hỏi tên tệp hoặc
                nội dung cụ thể của SAF mà không có nguồn đủ căn cứ, trả lời rằng chưa có dữ liệu xác nhận.
                """;
        try {
            String reply = policy.generate("tra cứu kho và hỏi đáp học thuật", instructions, input, false,
                    List.of(), Map.of("resources", documents), settings);
            return new ChatResponse(reply, documents);
        } catch (AiAcademicPolicy.Refusal refusal) {
            return new ChatResponse(refusal.getReason());
        } catch (Exception error) {
            throw geminiClient.aiError(error, geminiClient.resolveErrorMessage(error, "tra cứu và hỏi đáp học thuật"));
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
        input.put("relatedResources", resources.stream()
                .map(resource -> Map.of("title", Objects.toString(resource.title(), ""),
                        "subject", Objects.toString(resource.subjectCode(), "")))
                .toList());

        String instructions = """
                Giải đáp câu hỏi học thuật dựa trên tệp hoặc ảnh, quan sát công thức và bài tập trong ảnh nếu có.
                Nêu tài liệu liên quan và lý do phù hợp nếu có dữ liệu; nếu danh sách trống, nói ngắn gọn rằng kho
                tài liệu chưa có mục khớp trực tiếp. Khi nội dung tệp không đọc được, nói rõ phần thiếu dữ liệu.
                """;

        try {
            String reply = policy.generate("hỏi đáp kèm tệp", instructions, input, false, images,
                    Map.of("resources", resources, "attachmentName", name), settings);
            String savedContext = "Tên tệp: " + name + "\nPhân tích trước đó: " + truncate(reply, 4000);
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
