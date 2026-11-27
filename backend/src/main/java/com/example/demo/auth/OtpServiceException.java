package com.example.demo.auth;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class OtpServiceException extends ResponseStatusException {
    private final String code;
    private final List<String> configuration;

    public OtpServiceException(String code, String message, List<String> configuration) {
        super(HttpStatus.SERVICE_UNAVAILABLE, message);
        this.code = code;
        this.configuration = List.copyOf(configuration);
    }

    public String code() { return code; }
    public List<String> configuration() { return configuration; }
}
