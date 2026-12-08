package com.example.demo.chat.api;

import com.example.demo.chat.model.ChatAttachment;
import com.example.demo.chat.service.ChatAttachmentService;
import com.example.demo.chat.service.ChatService;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/groups/{groupId}/attachments")
public class ChatAttachmentController {
    private final ChatService chat;
    private final ChatAttachmentService files;
    public ChatAttachmentController(ChatService chat, ChatAttachmentService files) { this.chat = chat; this.files = files; }

    @GetMapping
    public List<ChatService.AttachmentView> list(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return files.list(groupId, chat.authenticate(authorization));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatService.AttachmentView upload(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestPart("file") MultipartFile file) {
        return files.upload(groupId, chat.authenticate(authorization), file);
    }

    @GetMapping("/{attachmentId}")
    public ResponseEntity<byte[]> download(@PathVariable Long groupId, @PathVariable Long attachmentId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        ChatAttachment file = files.download(groupId, attachmentId, chat.authenticate(authorization));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.originalFileName, StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff").body(files.content(file));
    }
}
