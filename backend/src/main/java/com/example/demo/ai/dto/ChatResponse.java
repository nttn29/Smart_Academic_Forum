package com.example.demo.ai.dto;

import java.util.List;

public record ChatResponse(
    String reply,
    boolean aiGenerated,
    String error,
    List<MatchedResource> resources,
    String attachmentContext
) {
    public record MatchedResource(
        Long id,
        String title,
        String subjectCode,
        String category,
        String fileName,
        String teacher,
        boolean available
    ) {}

    public ChatResponse(String reply) {
        this(reply, true, null, List.of(), null);
    }

    public ChatResponse(String reply, List<MatchedResource> resources) {
        this(reply, true, null, resources == null ? List.of() : resources, null);
    }

    public ChatResponse(String reply, List<MatchedResource> resources, String attachmentContext) {
        this(reply, true, null, resources == null ? List.of() : resources, attachmentContext);
    }

    public ChatResponse(String reply, boolean aiGenerated, String error) {
        this(reply, aiGenerated, error, List.of(), null);
    }

    public static ChatResponse fallback(String reply, String error) {
        return new ChatResponse(reply, true, error, List.of(), null);
    }
}
