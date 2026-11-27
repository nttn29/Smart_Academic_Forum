package com.example.demo.ai.service;

import java.util.ArrayList;
import java.util.List;
import tools.jackson.databind.JsonNode;

/**
 * Tiện ích làm sạch và đọc dữ liệu JSON trả về từ Google Gemini API.
 */
public final class AiJsonUtils {

    private AiJsonUtils() {
    }

    public static String cleanJsonOutput(String raw) {
        if (raw == null) return "{}";
        String text = raw.trim();
        int firstBrace = text.indexOf('{');
        int lastBrace = text.lastIndexOf('}');
        if (firstBrace != -1 && lastBrace != -1 && lastBrace > firstBrace) {
            return text.substring(firstBrace, lastBrace + 1);
        }
        if (text.startsWith("```json")) {
            text = text.substring(7);
        } else if (text.startsWith("```")) {
            text = text.substring(3);
        }
        if (text.endsWith("```")) {
            text = text.substring(0, text.length() - 3);
        }
        return text.trim();
    }

    public static List<String> extractStringList(JsonNode arrayNode) {
        List<String> list = new ArrayList<>();
        if (arrayNode != null && arrayNode.isArray()) {
            for (JsonNode item : arrayNode) {
                String val = item.asText("").trim();
                if (!val.isEmpty()) {
                    list.add(val);
                }
            }
        }
        return list;
    }
}
