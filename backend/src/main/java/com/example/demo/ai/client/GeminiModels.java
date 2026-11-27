package com.example.demo.ai.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public class GeminiModels {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerateContentRequest(
        List<Content> contents,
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

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Part(
        String text
    ) {}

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
            if (candidates != null && !candidates.isEmpty()) {
                Candidate first = candidates.get(0);
                if (first.content() != null && first.content().parts() != null && !first.content().parts().isEmpty()) {
                    StringBuilder sb = new StringBuilder();
                    for (Part part : first.content().parts()) {
                        if (part != null && part.text() != null) {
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
