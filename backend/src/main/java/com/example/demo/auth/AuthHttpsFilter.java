package com.example.demo.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class AuthHttpsFilter extends OncePerRequestFilter {
    private final boolean required;
    public AuthHttpsFilter(@Value("${auth.require-https:false}") boolean required) { this.required = required; }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean auth = path.startsWith("/api/auth/") || path.equals("/api/student/login")
                || path.equals("/api/student/lecturer/login")
                || path.endsWith("/login") && (path.startsWith("/api/lecturer/")
                || path.startsWith("/api/giangvien/") || path.startsWith("/api/lecturers/")
                || path.startsWith("/api/admin/"));
        if (required && auth && !request.isSecure()) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN, "HTTPS required");
            return;
        }
        chain.doFilter(request, response);
    }
}
