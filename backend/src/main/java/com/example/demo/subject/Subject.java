package com.example.demo.subject;
import jakarta.persistence.*;
@Entity @Table(name = "admin_subjects")
public class Subject {
    public static final String CODE_PATTERN = "[A-Za-z0-9 _-]{2,30}";

    public static String normalizeCode(String raw) {
        return raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
    }

    @Id @Column(length = 30) public String code;
    @Column(nullable = false, columnDefinition = "NVARCHAR(200)") public String title;
    @Column(nullable = false, columnDefinition = "NVARCHAR(150)") public String teacher = "";
    @Column(name = "topic_count", nullable = false) public int topicCount;
}
