package com.example.demo.ai.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public class GeminiModels {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerateContentRequest(
        List<Content> contents,
        Content systemInstruction,
        GenerationConfig generationConfig
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Content(
        String role,
        List<Part> parts
    ) {
        public Content(List<Part> parts) {
            this(null, parts);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Part(String text, InlineData inlineData, Boolean thought) {
        public Part(String text) {
            this(text, null, null);
        }
    }

    public record InlineData(String mimeType, String data) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerationConfig(
        Double temperature,
        Integer maxOutputTokens,
        String responseMimeType
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record GenerateContentResponse(
        List<Candidate> candidates,
        PromptFeedback promptFeedback
    ) {
        public String getFirstText() {
            if (promptFeedback != null && promptFeedback.blockReason() != null
                    && !promptFeedback.blockReason().isBlank()
                    && !"BLOCK_REASON_UNSPECIFIED".equals(promptFeedback.blockReason())) return null;
            if (candidates != null && !candidates.isEmpty()) {
                Candidate first = candidates.get(0);
                if (first.finishReason() != null && !"STOP".equals(first.finishReason())) return null;
                if (first.content() != null && first.content().parts() != null && !first.content().parts().isEmpty()) {
                    StringBuilder sb = new StringBuilder();
                    for (Part part : first.content().parts()) {
                        if (part != null && part.text() != null && !Boolean.TRUE.equals(part.thought())) {
                            sb.append(part.text());
                        }
                    }
                    return sb.length() > 0 ? sb.toString() : null;
                }
            }
            return null;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Candidate(
        Content content,
        String finishReason
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PromptFeedback(
        String blockReason
    ) {}
}
