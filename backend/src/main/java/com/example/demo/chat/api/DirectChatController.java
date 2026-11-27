package com.example.demo.chat.api;

import com.example.demo.auth.Account;
import com.example.demo.chat.model.DirectAttachment;
import com.example.demo.chat.service.DirectChatService;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/chat/direct")
public class DirectChatController {
    private final DirectChatService chat;
    public DirectChatController(DirectChatService chat) { this.chat = chat; }
    public record StartRequest(Long lecturerAccountId) {}
    public record SendRequest(String content, String clientMessageId, List<Long> attachmentIds) {}
    private Account actor(String authorization) { return chat.actor(authorization); }

    @GetMapping
    public List<DirectChatService.ConversationView> list(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.list(actor(authorization));
    }

    @PostMapping
    public ResponseEntity<DirectChatService.ConversationView> start(
            @RequestHeader(value = "Authorization", required = false) String authorization, @RequestBody StartRequest request) {
        Account actor = actor(authorization);
        try { return ResponseEntity.status(HttpStatus.CREATED).body(chat.start(actor, request.lecturerAccountId())); }
        catch (DataIntegrityViolationException conflict) { return ResponseEntity.ok(chat.start(actor, request.lecturerAccountId())); }
    }

    @GetMapping("/{id}/messages")
    public List<DirectChatService.MessageView> history(@PathVariable Long id,
            @RequestParam(required = false) Long beforeId, @RequestParam(defaultValue = "30") int limit,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.history(id, actor(authorization), beforeId, limit);
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<Void> markRead(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.markRead(id, actor(authorization));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<DirectChatService.MessageView> send(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization, @RequestBody SendRequest request) {
        Account actor = actor(authorization);
        try { return ResponseEntity.status(HttpStatus.CREATED).body(chat.send(id, actor, request.content(), request.clientMessageId(), request.attachmentIds())); }
        catch (DataIntegrityViolationException conflict) {
            return chat.existing(id, actor, request.clientMessageId())
                    .map(item -> ResponseEntity.status(HttpStatus.CREATED).body(item)).orElseThrow(() -> conflict);
        }
    }

    @PostMapping("/{id}/attachments")
    public ResponseEntity<DirectChatService.AttachmentView> upload(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(chat.upload(id, actor(authorization), file));
    }

    @GetMapping("/{id}/attachments/{attachmentId}")
    public ResponseEntity<byte[]> download(@PathVariable Long id, @PathVariable Long attachmentId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        DirectAttachment file = chat.download(id, attachmentId, actor(authorization));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.originalFileName).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(chat.content(file));
    }
}
