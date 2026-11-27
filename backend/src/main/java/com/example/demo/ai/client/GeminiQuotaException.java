package com.example.demo.ai.client;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.client.HttpStatusCodeException;
import tools.jackson.databind.ObjectMapper;

public class GeminiQuotaException extends ResponseStatusException {
    private final boolean daily;
    private final Instant retryAt;
    private final Long apiRetryDelaySeconds;
    private final String model;

    private GeminiQuotaException(boolean daily, Instant retryAt, Long delay, String model) {
        super(HttpStatus.TOO_MANY_REQUESTS, (daily ? "Gemini đã hết quota ngày" : "Gemini đang giới hạn tạm thời")
                + " cho model " + model + ". " + (retryAt == null ? "API chưa cung cấp thời gian thử lại." : "Có thể thử lại từ " + retryAt + "."));
        this.daily = daily;
        this.retryAt = retryAt;
        this.apiRetryDelaySeconds = delay;
        this.model = model;
    }

    public static GeminiQuotaException from(HttpStatusCodeException error, ObjectMapper mapper, String model) {
        boolean daily = false;
        Long delay = null;
        try {
            var root = mapper.readTree(error.getResponseBodyAsString()).path("error");
            for (var detail : root.path("details")) {
                for (var violation : detail.path("violations")) {
                    String quota = (violation.path("quotaId").asText("") + " " + violation.path("quotaMetric").asText("")).toLowerCase(Locale.ROOT);
                    daily |= quota.contains("perday") || quota.contains("per_day");
                }
                String retryDelay = detail.path("retryDelay").asText("");
                if (retryDelay.matches("[0-9]+(\\.[0-9]+)?s"))
                    delay = (long) Math.ceil(Double.parseDouble(retryDelay.substring(0, retryDelay.length() - 1)));
            }
            String message = root.path("message").asText("").toLowerCase(Locale.ROOT);
            daily |= message.contains("perday") || message.contains("per_day") || message.contains("per day");
        } catch (Exception ignored) { /* Preserve 429 even if the upstream body is malformed. */ }
        if (delay == null && error.getResponseHeaders() != null) {
            String header = error.getResponseHeaders().getFirst("Retry-After");
            if (header != null) {
                try { delay = Long.parseLong(header); }
                catch (NumberFormatException ignored) {
                    try { delay = Math.max(0, Duration.between(Instant.now(), ZonedDateTime.parse(header, java.time.format.DateTimeFormatter.RFC_1123_DATE_TIME).toInstant()).getSeconds()); }
                    catch (Exception invalid) { /* No usable retry time. */ }
                }
            }
        }
        Instant now = Instant.now();
        Instant retryAt = delay == null ? null : now.plusSeconds(Math.max(0, delay));
        if (daily) {
            Instant reset = now.atZone(ZoneId.of("America/Los_Angeles")).toLocalDate().plusDays(1)
                    .atStartOfDay(ZoneId.of("America/Los_Angeles")).toInstant();
            if (retryAt == null || retryAt.isBefore(reset)) retryAt = reset;
        }
        return new GeminiQuotaException(daily, retryAt, delay, model);
    }

    public boolean daily() { return daily; }
    public Instant retryAt() { return retryAt; }
    public Long apiRetryDelaySeconds() { return apiRetryDelaySeconds; }
    public String model() { return model; }
}
