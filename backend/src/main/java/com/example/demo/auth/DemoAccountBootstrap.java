package com.example.demo.auth;

import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DemoAccountBootstrap implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final Environment environment;
    private final boolean enabled;

    public DemoAccountBootstrap(JdbcTemplate jdbc, Environment environment,
                                @Value("${saf.demo.enabled:false}") boolean enabled) {
        this.jdbc = jdbc;
        this.environment = environment;
        this.enabled = enabled;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        Set<String> profiles = Set.copyOf(Arrays.asList(environment.getActiveProfiles()));
        if (profiles.isEmpty() || profiles.stream().anyMatch(profile -> !Set.of("local", "dev").contains(profile))) {
            throw new IllegalStateException("Demo bootstrap requires only the local or dev profile.");
        }
        String password = environment.getProperty("SAF_DEMO_PASSWORD", "");
        Map<String, String> emails = Map.of(
                "STUDENT", environment.getProperty("SAF_DEMO_STUDENT_EMAIL", "").trim(),
                "LECTURER", environment.getProperty("SAF_DEMO_LECTURER_EMAIL", "").trim(),
                "ADMIN", environment.getProperty("SAF_DEMO_ADMIN_EMAIL", "").trim());
        if (password.isBlank() || emails.values().stream().anyMatch(String::isBlank)
                || emails.values().stream().map(String::toLowerCase).distinct().count() != 3) {
            throw new IllegalStateException("Configure three distinct demo emails and SAF_DEMO_PASSWORD.");
        }
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        for (var entry : emails.entrySet()) {
            var rows = jdbc.queryForList("SELECT password_hash FROM user_accounts WHERE email = ? AND role = ?", entry.getValue(), entry.getKey());
            if (rows.size() != 1) throw new IllegalStateException("Demo account missing or role mismatch: " + entry.getKey());
            String existing = (String) rows.get(0).get("password_hash");
            if (existing != null && !encoder.matches(password, existing)) {
                throw new IllegalStateException("Existing password differs for demo role " + entry.getKey());
            }
            if (existing == null) jdbc.update("UPDATE user_accounts SET password_hash = ? WHERE email = ? AND role = ? AND password_hash IS NULL", encoder.encode(password), entry.getValue(), entry.getKey());
            String stored = jdbc.queryForObject("SELECT password_hash FROM user_accounts WHERE email = ? AND role = ?", String.class, entry.getValue(), entry.getKey());
            if (stored == null || !encoder.matches(password, stored)) throw new IllegalStateException("Demo password changed concurrently for " + entry.getKey());
            jdbc.update("UPDATE user_accounts SET is_active = 1, activated_at = COALESCE(activated_at, CURRENT_TIMESTAMP) WHERE email = ? AND role = ?", entry.getValue(), entry.getKey());
        }
    }
}
