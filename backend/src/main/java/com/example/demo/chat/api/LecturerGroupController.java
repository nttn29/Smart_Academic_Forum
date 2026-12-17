package com.example.demo.chat.api;

import com.example.demo.auth.UserAccountService;
import com.example.demo.chat.model.ChatAttachment;
import com.example.demo.chat.model.ChatGroupInvitation.RecipientRole;
import com.example.demo.chat.service.ChatAttachmentService;
import com.example.demo.chat.service.ChatService;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/chat/lecturer-groups")
public class LecturerGroupController {
    private final ChatService chat;
    private final ChatAttachmentService files;
    private final UserAccountService accounts;
    public LecturerGroupController(ChatService chat, ChatAttachmentService files, UserAccountService accounts) {
        this.chat = chat;
        this.files = files;
        this.accounts = accounts;
    }
    private Long actor(String authorization) {
        var account = accounts.authenticate(authorization);
        if (!"lecturer".equals(account.role())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return account.id();
    }
    public record SendRequest(String content, String clientMessageId, List<Long> attachmentIds) {}
    public record CreateRequest(String name, String code, String description, String faculty, boolean isPublic) {}
    public record UpdateRequest(String name, String description, String faculty, boolean isPublic) {}
    public record InviteResponse(String inviteToken) {}

    @PostMapping
    public ResponseEntity<ChatService.CreatedLecturerGroup> create(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(chat.createLecturer(actor(authorization),
                request.name(), request.code(), request.description(), request.faculty(), request.isPublic()));
    }

    @GetMapping("/{id}/invite")
    public InviteResponse invite(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return new InviteResponse(chat.lecturerInviteToken(id, actor(authorization)));
    }

    @GetMapping
    public List<ChatService.GroupView> list(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.lecturerGroups(actor(authorization));
    }

    @GetMapping("/invitations")
    public List<ChatService.GroupInvitationView> invitations(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.groupInvitations(actor(authorization), RecipientRole.LECTURER);
    }

    @PostMapping("/{groupId}/invitations/accept")
    public ResponseEntity<Void> acceptInvitation(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.acceptLecturerInvitation(groupId, actor(authorization));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{groupId}/invitations")
    public ResponseEntity<Void> declineInvitation(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.declineInvitation(groupId, actor(authorization), RecipientRole.LECTURER);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/messages")
    public List<ChatService.MessageView> history(@PathVariable Long id, @RequestParam(required = false) Long beforeId,
            @RequestParam(defaultValue = "30") int limit,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.lecturerHistory(id, actor(authorization), beforeId, limit);
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<ChatService.MessageView> send(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization, @RequestBody SendRequest request) {
        Long accountId = actor(authorization);
        try { return ResponseEntity.status(HttpStatus.CREATED).body(chat.sendLecturer(id, accountId, request.content(), request.clientMessageId(), request.attachmentIds())); }
        catch (DataIntegrityViolationException conflict) {
            return chat.existingLecturer(id, accountId, request.clientMessageId())
                    .map(item -> ResponseEntity.status(HttpStatus.CREATED).body(item)).orElseThrow(() -> conflict);
        }
    }

    @PostMapping("/{id}/leave")
    public ResponseEntity<Void> leave(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.leaveLecturer(id, actor(authorization));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> disband(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.disbandLecturer(id, actor(authorization));
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public ChatService.GroupView update(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody UpdateRequest request) {
        return chat.updateLecturer(id, actor(authorization),
                request.name(), request.description(), request.faculty(), request.isPublic());
    }

    @PostMapping("/{id}/attachments")
    public ResponseEntity<ChatService.AttachmentView> uploadAttachment(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(files.uploadForLecturer(id, actor(authorization), file));
    }

    @GetMapping("/{id}/attachments")
    public List<ChatService.AttachmentView> attachments(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return files.listForLecturer(id, actor(authorization));
    }

    @GetMapping("/{id}/attachments/{attachmentId}")
    public ResponseEntity<byte[]> downloadAttachment(@PathVariable Long id, @PathVariable Long attachmentId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        ChatAttachment file = files.downloadForLecturer(id, attachmentId, actor(authorization));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.originalFileName, StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff").body(files.content(file));
    }

    @GetMapping("/{id}/members")
    public List<ChatService.MemberView> members(@PathVariable Long id,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.lecturerMemberList(id, actor(authorization));
    }

    @DeleteMapping("/{id}/members/{studentCode}")
    public ResponseEntity<Void> removeMember(@PathVariable Long id, @PathVariable String studentCode,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.removeStudentByLecturer(id, actor(authorization), studentCode);
        return ResponseEntity.noContent().build();
    }
}
