package com.example.demo.ai.dto;

import java.util.List;

public record ClassifyResponse(
    String subject,
    String topic,
    List<String> tags,
    boolean aiGenerated,
    String error
) {
    public ClassifyResponse(String subject, String topic, List<String> tags) {
        this(subject, topic, tags, true, null);
    }

    public static ClassifyResponse fallback(String subject, String topic, List<String> tags, String error) {
        return new ClassifyResponse(subject, topic, tags, true, error);
    }
}
