package com.example.demo.auth;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

public final class PasswordPolicy {
    private static final int MIN_LENGTH = 16;
    private static final int MAX_BCRYPT_BYTES = 72;
    private static final Pattern LETTER = Pattern.compile("[A-Za-z]");
    private static final Pattern DIGIT = Pattern.compile("[0-9]");
    public static final String REQUIREMENTS = "Mật khẩu cần ít nhất " + MIN_LENGTH
            + " ký tự, tối đa " + MAX_BCRYPT_BYTES + " byte, gồm chữ và số, không có khoảng trắng ở hai đầu.";

    private PasswordPolicy() {}

    public static boolean isValid(String password) {
        return password != null
                && password.codePointCount(0, password.length()) >= MIN_LENGTH
                && password.getBytes(StandardCharsets.UTF_8).length <= MAX_BCRYPT_BYTES
                && password.equals(password.trim()) && password.equals(password.strip())
                && password.indexOf('\n') < 0 && password.indexOf('\r') < 0
                && LETTER.matcher(password).find() && DIGIT.matcher(password).find();
    }
}
