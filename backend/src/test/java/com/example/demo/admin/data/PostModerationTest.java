package com.example.demo.admin.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.web.server.ResponseStatusException;

class PostModerationTest {
    private JdbcTemplate jdbc;
    private AdminStore store;

    @BeforeEach void preparePosts() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        jdbc = new JdbcTemplate(source);
        jdbc.execute("CREATE SCHEMA dbo");
        jdbc.execute("CREATE TABLE dbo.posts(id BIGINT PRIMARY KEY, status VARCHAR(16), updated_at TIMESTAMP)");
        jdbc.update("INSERT INTO dbo.posts(id,status) VALUES (1,'pending'),(2,'pending')");
        store = new AdminStore(jdbc);
    }

    @AfterEach void closeDatabase() { jdbc.execute("SHUTDOWN"); }

    @Test void approvingAPendingPostPreventsLaterRejection() {
        store.moderatePost(1, "approved", "");
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> store.moderatePost(1, "rejected", "Lý do")).getStatusCode());
        assertEquals("approved", jdbc.queryForObject("SELECT status FROM dbo.posts WHERE id=1", String.class));
    }

    @Test void rejectingAPendingPostPreventsAnotherDecision() {
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> store.moderatePost(2, "rejected", " ")).getStatusCode());
        store.moderatePost(2, "rejected", "Lý do");
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> store.moderatePost(2, "approved", "")).getStatusCode());
        assertEquals("rejected", jdbc.queryForObject("SELECT status FROM dbo.posts WHERE id=2", String.class));
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> store.moderatePost(99, "approved", "")).getStatusCode());
    }
}
