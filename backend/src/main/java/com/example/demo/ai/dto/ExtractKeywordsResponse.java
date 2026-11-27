package com.example.demo.ai.dto;

import java.util.List;

public record ExtractKeywordsResponse(
    String originalQuery,
    List<String> keywords,
    String searchOptimizedQuery,
    boolean aiGenerated,
    String error
) {
    public ExtractKeywordsResponse(String originalQuery, List<String> keywords, String searchOptimizedQuery) {
        this(originalQuery, keywords, searchOptimizedQuery, true, null);
    }

    public static ExtractKeywordsResponse fallback(String originalQuery, List<String> keywords, String searchOptimizedQuery, String error) {
        return new ExtractKeywordsResponse(originalQuery, keywords, searchOptimizedQuery, true, error);
    }
}
