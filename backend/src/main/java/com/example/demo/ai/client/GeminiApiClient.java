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

    public static final class MalformedResponseException extends IllegalStateException {
        private MalformedResponseException(String message) {
            super(message);
        }
    }

    public ResponseStatusException missingKey() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI chưa sẵn sàng.");
    }

    public String callGemini(
            String systemInstruction,
            String promptText,
            boolean jsonResponse,
            GeminiSettings settings,
            List<String> imageDataUrls) {
        return callGemini(systemInstruction, promptText, jsonResponse, settings, imageDataUrls, null);
    }

    public String callGemini(
            String systemInstruction,
            String promptText,
            boolean jsonResponse,
            GeminiSettings settings,
            List<String> imageDataUrls,
            Map<String, ?> openAiResponseFormat) {
        String configuredModel = settings.model();
        if (configuredModel != null) {
            GeminiQuotaException blocked = quotaBlocks.get(configuredModel);
            if (blocked != null) {
                if (blocked.retryAt() != null && Instant.now().isBefore(blocked.retryAt())) throw blocked;
                quotaBlocks.remove(configuredModel, blocked);
            }
        }

        if (settings.isOpenAiCompatible()) {
            return invokeOpenAiChat(systemInstruction, promptText, settings, configuredModel, imageDataUrls,
                    openAiResponseFormat);
        }

        GeminiModels.GenerationConfig config = new GeminiModels.GenerationConfig(
                settings.temperature(),
                Math.max(512, settings.maxOutputTokens()),
                jsonResponse ? "application/json" : null
        );

        List<GeminiModels.Part> parts = new ArrayList<>();
        parts.add(new GeminiModels.Part(promptText));
        for (String image : imageDataUrls) {
            int separator = image.indexOf(";base64,");
            if (!image.startsWith("data:image/") || separator < 11 || separator + 8 == image.length()) {
                throw new IllegalArgumentException("Dữ liệu ảnh không hợp lệ.");
            }
            var inline = new GeminiModels.InlineData(image.substring(5, separator), image.substring(separator + 8));
            parts.add(new GeminiModels.Part(null, inline, null));
        }
        GeminiModels.GenerateContentRequest requestBody = new GeminiModels.GenerateContentRequest(
                List.of(new GeminiModels.Content("user", parts)),
                new GeminiModels.Content(List.of(new GeminiModels.Part(systemInstruction))),
                config
        );
        byte[] json = objectMapper.writeValueAsBytes(requestBody);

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
                        .contentLength(json.length)
                        .body(output -> output.write(json))
                        .retrieve()
                        .body(byte[].class);
            } catch (HttpStatusCodeException error) {
                int status = error.getStatusCode().value();
                if (status == 429) {
                    if (isPrimary) {
                        GeminiQuotaException quota = GeminiQuotaException.from(error, objectMapper);
                        if (quota.retryAt() != null && configuredModel != null) {
                            quotaBlocks.put(configuredModel, quota);
                        }
                        throw quota;
                    }
                    log.warn("Gemini model dự phòng chạm giới hạn 429.");
                    continue;
                }
                if (status == 503) {
                    lastOverload = error;
                    log.warn("Gemini đang quá tải (HTTP 503), thử model dự phòng.");
                    continue;
                }
                if (!isPrimary) {
                    log.warn("Gemini model dự phòng trả về lỗi HTTP {}.", status);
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

    private String invokeOpenAiChat(
            String systemInstruction,
            String promptText,
            GeminiSettings settings,
            String configuredModel,
            List<String> imageDataUrls,
            Map<String, ?> responseFormat) {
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
        requestBody.put("messages", List.of(
                Map.of("role", "system", "content", systemInstruction),
                Map.of("role", "user", "content", userContent)));
        requestBody.put("temperature", settings.temperature());
        requestBody.put("max_tokens", Math.max(512, settings.maxOutputTokens()));
        if (responseFormat != null) {
            requestBody.put("response_format", responseFormat);
        }
        byte[] json = objectMapper.writeValueAsBytes(requestBody);

        byte[] rawBytes;
        try {
            rawBytes = restClient.post()
                    .uri("/chat/completions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + settings.apiKey().trim())
                    .accept(MediaType.APPLICATION_JSON, MediaType.ALL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .contentLength(json.length)
                    .body(output -> output.write(json))
                    .retrieve()
                    .body(byte[].class);
        } catch (HttpStatusCodeException error) {
            if (error.getStatusCode().value() == 429) {
                GeminiQuotaException quota = GeminiQuotaException.from(error, objectMapper);
                if (quota.retryAt() != null && configuredModel != null) {
                    quotaBlocks.put(configuredModel, quota);
                }
                throw quota;
            }
            throw error;
        }

        if (rawBytes == null || rawBytes.length == 0) {
            throw new MalformedResponseException("Phản hồi từ AI API không chứa dữ liệu.");
        }

        JsonNode root = objectMapper.readTree(rawBytes);
        JsonNode choice = root.path("choices").path(0);
        String finishReason = choice.path("finish_reason").asText("");
        JsonNode message = choice.path("message");
        if ((!finishReason.isBlank() && !"stop".equals(finishReason))
                || !message.path("refusal").asText("").isBlank()) {
            throw new IllegalStateException("Phản hồi từ AI API không hoàn tất.");
        }
        String text = extractOpenAiText(message.path("content"));
        if (text == null || text.isBlank()) {
            throw new MalformedResponseException("Phản hồi từ AI API không chứa nội dung hợp lệ.");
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

    public ResponseStatusException aiError(Exception error, String detail) {
        if (error instanceof ResponseStatusException response) return response;
        if (error instanceof HttpStatusCodeException http && (http.getStatusCode().value() == 401 || http.getStatusCode().value() == 403)) {
            return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Dịch vụ AI không thể xác thực với nhà cung cấp.");
        }
        if (error instanceof ResourceAccessException) return new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, detail);
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, detail);
    }

    public String resolveErrorMessage(Exception e, String action) {
        if (e instanceof HttpStatusCodeException httpEx) {
            int status = httpEx.getStatusCode().value();
            if (status == 503) {
                return "Máy chủ Gemini đang quá tải tạm thời (HTTP 503). Vui lòng thử lại sau giây lát.";
            } else if (status == 429) {
                return "Dịch vụ AI đang quá tải hoặc đã đạt hạn mức yêu cầu (Rate Limit). Vui lòng thử lại sau ít phút.";
            } else if (status == 404) {
                return "Dịch vụ AI chưa sẵn sàng tại nhà cung cấp.";
            } else if (status == 400 || status == 403 || status == 401) {
                return "Nhà cung cấp từ chối yêu cầu AI (HTTP " + status + ").";
            }
            return "Máy chủ Gemini phản hồi lỗi HTTP " + status + " khi " + action + ".";
        } else if (e instanceof ResourceAccessException) {
            return "Không thể kết nối đến máy chủ Google Gemini hoặc đã quá thời gian chờ.";
        }
        return "Không thể " + action + ". Vui lòng thử lại sau.";
    }
}
