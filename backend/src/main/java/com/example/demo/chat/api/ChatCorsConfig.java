package com.example.demo.chat.api;

import org.springframework.beans.factory.annotation.Value;
import java.util.Arrays;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ChatCorsConfig implements WebMvcConfigurer {
    private final String[] origins;
    public ChatCorsConfig(@Value("${chat.allowed-origins}") String origins) {
        this.origins = Arrays.stream(origins.split(",")).map(String::trim).toArray(String[]::new);
    }
    @Override public void addCorsMappings(CorsRegistry registry) {
        register(registry, "/api/admin/**", "GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
        register(registry, "/api/chat/**", "GET", "POST", "PUT", "DELETE", "OPTIONS");
        register(registry, "/api/v1/resources/**", "GET", "POST", "PATCH", "DELETE", "OPTIONS");
        register(registry, "/api/groups/**", "GET", "POST", "DELETE", "OPTIONS");
        register(registry, "/api/student/**", "GET", "POST", "PUT", "OPTIONS");
        register(registry, "/api/auth/**", "GET", "POST", "PUT", "OPTIONS");
        register(registry, "/api/ai/**", "GET", "POST", "OPTIONS");
        register(registry, "/api/notifications/**", "GET", "POST", "OPTIONS");
    }

    private void register(CorsRegistry registry, String pattern, String... methods) {
        registry.addMapping(pattern)
                .allowedOrigins(origins)
                .allowedMethods(methods)
                .allowedHeaders("Authorization", "Content-Type");
    }
}
