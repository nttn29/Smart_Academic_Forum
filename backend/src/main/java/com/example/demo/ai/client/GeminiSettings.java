package com.example.demo.ai.client;

import java.util.Locale;

/**
 * Cấu hình runtime cho các lời gọi AI API (Google Gemini hoặc OpenAI-compatible) và bộ nhớ đệm tóm tắt.
 */
public record GeminiSettings(
        String apiKey,
        String model,
        double temperature,
        int maxOutputTokens,
        String summaryCachePath,
        int summaryInputChars,
        String apiUrl,
        String apiFormat
) {
    public GeminiSettings(
            String apiKey,
            String model,
            double temperature,
            int maxOutputTokens,
            String summaryCachePath,
            int summaryInputChars) {
        this(apiKey, model, temperature, maxOutputTokens, summaryCachePath, summaryInputChars, "", "auto");
    }

    public boolean isApiKeyMissing() {
        return apiKey == null || apiKey.trim().isEmpty() || apiKey.contains("${");
    }

    public String effectiveModel() {
        return (model != null && !model.isBlank()) ? model.trim() : "gemini-3-flash-preview";
    }

    public boolean isOpenAiCompatible() {
        String format = apiFormat == null ? "" : apiFormat.trim().toLowerCase(Locale.ROOT);
        if ("openai".equals(format)) return true;
        if ("gemini".equals(format)) return false;
        String url = apiUrl == null ? "" : apiUrl.trim().toLowerCase(Locale.ROOT);
        if (url.contains("xkiro") || url.contains("openai") || url.endsWith("/v1") || url.endsWith("/v1/")) {
            return true;
        }
        String effective = effectiveModel();
        return effective.contains("/");
    }
}
