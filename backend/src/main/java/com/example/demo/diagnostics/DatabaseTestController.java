package com.example.demo.diagnostics;

import java.sql.Connection;
import javax.sql.DataSource;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DatabaseTestController {

    private final DataSource dataSource;

    public DatabaseTestController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/api/test-db")
    public String testDatabase() throws Exception {
        try (Connection conn = dataSource.getConnection()) {
            return "Connected to: " + conn.getCatalog();
        }
    }
}
