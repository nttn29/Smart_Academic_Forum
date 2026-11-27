package com.example.demo.ai.dto;

public record SummarizeRequest(String content, Long documentId) {
    public SummarizeRequest(String content) { this(content, null); }
}
