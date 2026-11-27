package com.example.demo.forum.api;

import com.example.demo.forum.service.ForumNotificationService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/notifications")
public class ForumNotificationController {

    private final ForumNotificationService notifications;

    public ForumNotificationController(ForumNotificationService notifications) {
        this.notifications = notifications;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> list(
            @RequestParam(defaultValue = "30") int limit
    ) {
        return ResponseEntity.ok(notifications.listForCurrentAccount(limit));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Map<String, Object>> markRead(@PathVariable Long id) {
        notifications.markRead(id);
        return ResponseEntity.ok(Map.of("success", true, "id", id));
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, Object>> markAllRead() {
        int marked = notifications.markAllRead();
        return ResponseEntity.ok(Map.of("success", true, "markedCount", marked));
    }
}
