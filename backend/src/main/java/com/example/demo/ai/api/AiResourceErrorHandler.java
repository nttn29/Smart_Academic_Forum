package com.example.demo.ai.api;

import com.example.demo.ai.client.GeminiQuotaException;
import com.example.demo.resource_hub.ResourceHubController;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(assignableTypes = {AiCopilotController.class, ResourceHubController.class})
public class AiResourceErrorHandler {
    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail handle(ResponseStatusException error) {
        ProblemDetail detail = ProblemDetail.forStatus(error.getStatusCode());
        detail.setDetail(error.getReason() == null ? "Yêu cầu không thực hiện được." : error.getReason());
        if (error instanceof GeminiQuotaException quota) {
            detail.setProperty("code", quota.daily() ? "GEMINI_DAILY_QUOTA_EXHAUSTED" : "GEMINI_RATE_LIMITED");
            detail.setProperty("model", quota.model());
            detail.setProperty("retryAt", quota.retryAt());
            detail.setProperty("apiRetryDelaySeconds", quota.apiRetryDelaySeconds());
        }
        return detail;
    }
}
