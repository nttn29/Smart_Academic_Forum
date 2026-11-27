package com.example.demo.auth;

import org.springframework.http.HttpStatus;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

public record Account(Long id, String code, String role, String name, String avatar, String faculty) {
    public static Account current() {
        Account account = optional();
        if (account != null) return account;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập.");
    }
    public static Account optional() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes
                && attributes.getRequest().getAttribute("account") instanceof Account account) return account;
        return null;
    }
    public boolean canModerate() { return "admin".equals(role) || "lecturer".equals(role); }
}
