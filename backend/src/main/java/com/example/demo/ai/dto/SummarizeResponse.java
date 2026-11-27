package com.example.demo.ai.dto;

import java.util.List;

public record SummarizeResponse(
    String summary,
    List<String> keyPoints,
    List<String> keywords,
    String examNotes,
    boolean aiGenerated,
    String error
) {
    public SummarizeResponse(String summary, List<String> keyPoints, List<String> keywords, String examNotes) {
        this(summary, keyPoints, keywords, examNotes, true, null);
    }

    public SummarizeResponse(String summary, List<String> keyPoints, List<String> keywords) {
        this(summary, keyPoints, keywords, null, true, null);
    }

    public static SummarizeResponse fallback(String summary, List<String> keyPoints, List<String> keywords, String error) {
        return new SummarizeResponse(summary, keyPoints, keywords, null, true, error);
    }

    public static SummarizeResponse fallback(String summary, List<String> keyPoints, List<String> keywords, String examNotes, String error) {
        return new SummarizeResponse(summary, keyPoints, keywords, examNotes, true, error);
    }
}
