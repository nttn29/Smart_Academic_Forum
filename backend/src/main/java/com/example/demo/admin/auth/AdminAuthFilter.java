package com.example.demo.admin.auth;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class AdminAuthFilter extends OncePerRequestFilter {
    private final AdminAuthService authService;
    private final com.example.demo.auth.UserAccountService accounts;

    public AdminAuthFilter(AdminAuthService authService, com.example.demo.auth.UserAccountService accounts) {
        this.authService = authService;
        this.accounts = accounts;
    }

    private boolean isAdmin(String authorization) {
        if (authService.isAuthorized(authorization)) return true;
        try { return "admin".equals(accounts.authenticate(authorization).role()); }
        catch (org.springframework.web.server.ResponseStatusException error) { return false; }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI();
        if (path.startsWith("/api/admin/") && !path.equals("/api/admin/auth/login") &&
                !request.getMethod().equals("OPTIONS") &&
                !isAdmin(request.getHeader("Authorization"))) {
            String origin = request.getHeader("Origin");
            if ("http://localhost:5173".equals(origin) || "http://127.0.0.1:5173".equals(origin)) {
                response.setHeader("Access-Control-Allow-Origin", origin);
                response.setHeader("Vary", "Origin");
            }
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"error\":\"Admin login required\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
