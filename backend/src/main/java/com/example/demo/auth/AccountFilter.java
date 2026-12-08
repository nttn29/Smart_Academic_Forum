package com.example.demo.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AccountFilter extends OncePerRequestFilter {
    private final AccountService accounts;
    public AccountFilter(AccountService accounts) { this.accounts = accounts; }
    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean forum = path.startsWith("/api/posts") || path.startsWith("/api/forum/posts") || path.startsWith("/api/questions");
        boolean lecturerProfileRoute = (path.startsWith("/api/lecturer/") || path.startsWith("/api/lecturers/") || path.startsWith("/api/giangvien/"))
                && (path.endsWith("/profile") || path.endsWith("/update-profile") || path.endsWith("/change-password") || path.endsWith("/password"))
                && !"GET".equals(request.getMethod());
        boolean protectedRoute = forum && (!"GET".equals(request.getMethod()) || path.endsWith("/verifications") || path.endsWith("/mine"))
                || lecturerProfileRoute
                || path.startsWith("/api/notifications")
                || path.startsWith("/api/ai/")
                || path.startsWith("/api/subjects") && !"GET".equals(request.getMethod())
                || path.equals("/api/auth/me") || path.equals("/api/auth/account/logout") || path.startsWith("/api/resources") || path.startsWith("/api/v1/resources")
                || path.equals("/api/student/profile") || path.equals("/api/student/update-profile");
        if ("OPTIONS".equals(request.getMethod())) {
            chain.doFilter(request, response);
            return;
        }
        String authHeader = request.getHeader("Authorization");
        if (authHeader == null) {
            if (protectedRoute) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"message\":\"Đăng nhập hoặc quyền truy cập không hợp lệ.\"}");
                return;
            }
            chain.doFilter(request, response);
            return;
        }
        try {
            Account account = accounts.authenticate(authHeader);
            request.setAttribute("account", account);
            if (forum && (path.endsWith("/verify") || path.endsWith("/approve") || path.endsWith("/verifications")) && !account.canModerate())
                throw new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
        } catch (ResponseStatusException error) {
            if (protectedRoute) {
                response.setStatus(error.getStatusCode().value());
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"message\":\"Đăng nhập hoặc quyền truy cập không hợp lệ.\"}");
                return;
            }
            // For public / non-protected routes (e.g. /api/posts, /api/subjects, /api/lecturers),
            // an expired or invalid token should not block access.
            chain.doFilter(request, response);
            return;
        }
        chain.doFilter(request, response);
    }
}
