package com.example.demo.ai.client;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Tầng giao tiếp trực tiếp với Google Gemini REST API:
 * quản lý quota (HTTP 429), dự phòng model khi quá tải (HTTP 503) và chuẩn hóa mã lỗi.
 */
public class GeminiApiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiApiClient.class);
    private static final List<String> OVERLOAD_FALLBACK_MODELS = List.of(
            "gemini-flash-lite-latest",
            "gemini-3.5-flash-lite"
    );

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final ConcurrentHashMap<String, GeminiQuotaException> quotaBlocks = new ConcurrentHashMap<>();

    public GeminiApiClient(RestClient restClient, ObjectMapper objectMapper) {
        this.restClient = restClient;
        this.objectMapper = objectMapper;
    }

    public ResponseStatusException missingKey() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_API_KEY chưa được cấu hình trên Backend.");
    }

    public String callGemini(String promptText, boolean jsonResponse, GeminiSettings settings) {
        return callGemini(promptText, jsonResponse, settings, List.of());
    }

    public String callGemini(String promptText, boolean jsonResponse, GeminiSettings settings, List<String> imageDataUrls) {
        String configuredModel = settings.model();
        if (configuredModel != null) {
            GeminiQuotaException blocked = quotaBlocks.get(configuredModel);
            if (blocked != null) {
                if (blocked.retryAt() != null && Instant.now().isBefore(blocked.retryAt())) throw blocked;
                quotaBlocks.remove(configuredModel, blocked);
            }
        }

        if (settings.isOpenAiCompatible()) {
            return callOpenAiCompatible(promptText, settings, configuredModel, imageDataUrls);
        }

        GeminiModels.GenerationConfig config = new GeminiModels.GenerationConfig(
                settings.temperature(),
                Math.max(512, settings.maxOutputTokens()),
                jsonResponse ? "application/json" : null
        );

        GeminiModels.GenerateContentRequest requestBody = new GeminiModels.GenerateContentRequest(
                List.of(new GeminiModels.Content(List.of(new GeminiModels.Part(promptText)))),
                config
        );

        List<String> modelsToTry = new ArrayList<>();
        modelsToTry.add(settings.effectiveModel());
        for (String fallbackModel : OVERLOAD_FALLBACK_MODELS) {
            if (!modelsToTry.contains(fallbackModel)) {
                modelsToTry.add(fallbackModel);
            }
        }

        HttpStatusCodeException lastOverload = null;

        for (int i = 0; i < modelsToTry.size(); i++) {
            String currentModel = modelsToTry.get(i);
            boolean isPrimary = (i == 0);
            String path = "/" + currentModel + ":generateContent";

            byte[] rawBytes;
            try {
                rawBytes = restClient.post()
                        .uri(path)
                        .header("x-goog-api-key", settings.apiKey().trim())
                        .accept(MediaType.APPLICATION_JSON, MediaType.ALL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(byte[].class);
            } catch (HttpStatusCodeException error) {
                int status = error.getStatusCode().value();
                if (status == 429) {
                    if (isPrimary) {
                        GeminiQuotaException quota = GeminiQuotaException.from(error, objectMapper, configuredModel);
                        if (quota.retryAt() != null && configuredModel != null) {
                            quotaBlocks.put(configuredModel, quota);
                        }
                        throw quota;
                    }
                    log.warn("Gemini model dự phòng '{}' chạm giới hạn 429, tiếp tục thử model tiếp theo...", currentModel);
                    continue;
                }
                if (status == 503) {
                    lastOverload = error;
                    log.warn("Gemini model '{}' đang quá tải (HTTP 503), đang thử model dự phòng tiếp theo...", currentModel);
                    continue;
                }
                if (!isPrimary) {
                    log.warn("Gemini model dự phòng '{}' trả về lỗi HTTP {}, tiếp tục thử model tiếp theo...", currentModel, status);
                    continue;
                }
                throw error;
            }

            if (rawBytes == null || rawBytes.length == 0) {
                throw new IllegalStateException("Phản hồi từ Google Gemini API không chứa dữ liệu.");
            }

            GeminiModels.GenerateContentResponse response = objectMapper.readValue(rawBytes, GeminiModels.GenerateContentResponse.class);

            if (response == null || response.getFirstText() == null) {
                throw new IllegalStateException("Phản hồi từ Google Gemini API không chứa nội dung hợp lệ.");
            }

            return response.getFirstText();
        }

        if (lastOverload != null) {
            throw lastOverload;
        }
        throw new IllegalStateException("Phản hồi từ Google Gemini API không chứa nội dung hợp lệ.");
    }

    private String callOpenAiCompatible(
            String promptText,
            GeminiSettings settings,
            String configuredModel,
            List<String> imageDataUrls) {
        boolean hasImages = imageDataUrls != null && !imageDataUrls.isEmpty();
        try {
            return invokeOpenAiChat(promptText, settings, configuredModel, hasImages ? imageDataUrls : List.of());
        } catch (HttpStatusCodeException error) {
            if (hasImages && error.getStatusCode().value() == 400) {
                log.warn("Model '{}' từ chối payload đa phương thức (HTTP 400), chuyển sang chế độ văn bản...", settings.effectiveModel());
                return invokeOpenAiChat(promptText, settings, configuredModel, List.of());
            }
            throw error;
        }
    }

    private String invokeOpenAiChat(
            String promptText,
            GeminiSettings settings,
            String configuredModel,
            List<String> imageDataUrls) {
        Object userContent;
        if (imageDataUrls != null && !imageDataUrls.isEmpty()) {
            List<Map<String, Object>> parts = new ArrayList<>();
            parts.add(Map.of("type", "text", "text", promptText));
            for (String dataUrl : imageDataUrls) {
                if (dataUrl != null && !dataUrl.isBlank()) {
                    parts.add(Map.of(
                            "type", "image_url",
                            "image_url", Map.of("url", dataUrl)
                    ));
                }
            }
            userContent = parts;
        } else {
            userContent = promptText;
        }

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("model", settings.effectiveModel());
        requestBody.put("messages", List.of(Map.of("role", "user", "content", userContent)));
        requestBody.put("temperature", settings.temperature());
        requestBody.put("max_tokens", Math.max(512, settings.maxOutputTokens()));

        byte[] rawBytes;
        try {
            rawBytes = restClient.post()
                    .uri("/chat/completions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + settings.apiKey().trim())
                    .accept(MediaType.APPLICATION_JSON, MediaType.ALL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(byte[].class);
        } catch (HttpStatusCodeException error) {
            if (error.getStatusCode().value() == 429) {
                GeminiQuotaException quota = GeminiQuotaException.from(error, objectMapper, configuredModel);
                if (quota.retryAt() != null && configuredModel != null) {
                    quotaBlocks.put(configuredModel, quota);
                }
                throw quota;
            }
            throw error;
        }

        if (rawBytes == null || rawBytes.length == 0) {
            throw new IllegalStateException("Phản hồi từ AI API không chứa dữ liệu.");
        }

        JsonNode root = objectMapper.readTree(rawBytes);
        JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
        String text = extractOpenAiText(contentNode);
        if (text == null || text.isBlank()) {
            throw new IllegalStateException("Phản hồi từ AI API không chứa nội dung hợp lệ.");
        }
        return text;
    }

    private static String extractOpenAiText(JsonNode contentNode) {
        if (contentNode == null || contentNode.isMissingNode() || contentNode.isNull()) {
            return null;
        }
        if (contentNode.isString()) {
            return contentNode.asString();
        }
        if (contentNode.isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode part : contentNode) {
                if (part.isString()) {
                    sb.append(part.asString());
                } else if (part.has("text") && part.get("text").isString()) {
                    sb.append(part.get("text").asString());
                }
            }
            return sb.toString();
        }
        return null;
    }

    public ResponseStatusException aiError(Exception error, String detail, String model) {
        if (error instanceof ResponseStatusException response) return response;
        if (error instanceof HttpStatusCodeException http && (http.getStatusCode().value() == 401 || http.getStatusCode().value() == 403)) {
            return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "GEMINI_API_KEY không hợp lệ hoặc không được phép dùng model " + model + ".");
        }
        if (error instanceof ResourceAccessException) return new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, detail);
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, detail);
    }

    public String resolveErrorMessage(Exception e, String action, String model) {
        if (e instanceof HttpStatusCodeException httpEx) {
            int status = httpEx.getStatusCode().value();
            if (status == 503) {
                return "Máy chủ Gemini đang quá tải tạm thời (HTTP 503). Vui lòng thử lại sau giây lát.";
            } else if (status == 429) {
                return "Dịch vụ AI đang quá tải hoặc đã đạt hạn mức yêu cầu (Rate Limit). Vui lòng thử lại sau ít phút.";
            } else if (status == 404) {
                return "Model Gemini '" + model + "' không tồn tại hoặc key chưa được cấp quyền dùng model này (HTTP 404).";
            } else if (status == 400 || status == 403 || status == 401) {
                return "Khóa API Gemini (GEMINI_API_KEY) hoặc model '" + model + "' không hợp lệ (HTTP " + status + ").";
            }
            return "Máy chủ Gemini phản hồi lỗi HTTP " + status + " khi " + action + ".";
        } else if (e instanceof ResourceAccessException) {
            return "Không thể kết nối đến máy chủ Google Gemini hoặc đã quá thời gian chờ.";
        }
        return "Lỗi xử lý " + action + ": " + (e.getMessage() != null ? e.getMessage() : "Không rõ nguyên nhân.");
    }
}
