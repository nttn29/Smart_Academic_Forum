package com.example.demo.ai.service;

import com.example.demo.ai.dto.SummarizeResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.function.Supplier;
import tools.jackson.databind.ObjectMapper;

/** Content-addressed cache. Only successful AI results are persisted. */
public class AiSummaryCache {
    private final Object[] locks = new Object[64];
    private final ObjectMapper mapper;

    public AiSummaryCache(ObjectMapper mapper) {
        this.mapper = mapper;
        java.util.Arrays.setAll(locks, ignored -> new Object());
    }

    public SummarizeResponse get(String directory, String model, String content, Supplier<SummarizeResponse> generate) {
        String key = hash("summary-v3-academic-policy\n" + model + "\n" + content);
        synchronized (locks[(key.hashCode() & Integer.MAX_VALUE) % locks.length]) {
            Path file = Path.of(directory).resolve(key + ".json");
            try {
                if (Files.isRegularFile(file)) {
                    var result = mapper.readValue(Files.readAllBytes(file), SummarizeResponse.class);
                    if (result.aiGenerated() && result.error() == null && result.summary() != null && !result.summary().isBlank()) return result;
                }
            } catch (Exception error) {
                org.slf4j.LoggerFactory.getLogger(getClass()).warn("Could not read AI summary cache");
            }
            SummarizeResponse result = generate.get();
            if (!result.aiGenerated() || result.error() != null || result.summary() == null || result.summary().isBlank()) return result;
            try {
                Files.createDirectories(file.getParent());
                Path temporary = Files.createTempFile(file.getParent(), "summary-", ".tmp");
                try {
                    Files.write(temporary, mapper.writeValueAsBytes(result));
                    Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
                } finally { Files.deleteIfExists(temporary); }
            } catch (Exception error) {
                org.slf4j.LoggerFactory.getLogger(getClass()).warn("Could not persist AI summary cache");
            }
            return result;
        }
    }

    private String hash(String content) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }
}
