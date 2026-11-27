package com.example.demo.ai.dto;

import java.util.List;

public record ChatRequest(String message, Long documentId, List<String> history, String attachmentContext) {
    public ChatRequest(String message) { this(message, null, null, null); }
    public ChatRequest(String message, Long documentId, List<String> history) { this(message, documentId, history, null); }
}
