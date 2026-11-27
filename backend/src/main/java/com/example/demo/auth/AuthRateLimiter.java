package com.example.demo.auth;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AuthRateLimiter {
    private record Window(long start, int count) {}
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public void check(String action, String key, int maximum, long seconds) {
        long now = Instant.now().getEpochSecond();
        if (windows.size() > 10000) windows.entrySet().removeIf(e -> now - e.getValue().start() >= seconds);
        Window value = windows.compute(action + ':' + key, (unused, old) ->
                old == null || now - old.start() >= seconds ? new Window(now, 1) : new Window(old.start(), old.count() + 1));
        if (value.count() > maximum) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
    }
}
