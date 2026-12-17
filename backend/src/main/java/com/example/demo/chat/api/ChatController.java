package com.example.demo.chat.api;

import com.example.demo.chat.model.ChatGroupInvitation.RecipientRole;
import com.example.demo.chat.service.ChatService;
import com.example.demo.student.auth.model.Student;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/groups")
public class ChatController {
    private final ChatService chat;
    public ChatController(ChatService chat) { this.chat = chat; }

    public record CreateGroupRequest(String name, String code, String description, String faculty, boolean isPublic) {}
    public record SendRequest(String content, String clientMessageId, List<Long> attachmentIds) {}
    public record InvitePreviewRequest(String inviteToken) {}
    public record JoinInviteRequest(String inviteToken, Boolean accepted) {}

    private Student actor(String authorization) { return chat.authenticate(authorization); }

    @GetMapping
    public List<ChatService.GroupView> groups(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.list(actor(authorization));
    }

    @PostMapping
    public ResponseEntity<ChatService.GroupView> create(@RequestHeader(value = "Authorization", required = false) String authorization,
                                                         @RequestBody CreateGroupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(chat.create(actor(authorization), request.name(), request.code(),
                request.description(), request.faculty(), request.isPublic()));
    }

    @PostMapping("/join-invite")
    public ChatService.GroupView joinInvite(@RequestHeader(value = "Authorization", required = false) String authorization,
                                            @RequestBody JoinInviteRequest request) {
        Student student = actor(authorization);
        if (!Boolean.TRUE.equals(request.accepted())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn cần xác nhận tham gia nhóm.");
        }
        return chat.joinByInvite(request.inviteToken(), student);
    }

    @PostMapping("/join-invite/preview")
    public ChatService.GroupInvitationView previewInvite(@RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody InvitePreviewRequest request) {
        actor(authorization);
        return chat.previewInvite(request.inviteToken());
    }

    @GetMapping("/invitations")
    public List<ChatService.GroupInvitationView> invitations(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.groupInvitations(actor(authorization).getId(), RecipientRole.STUDENT);
    }

    @PostMapping("/{groupId}/invitations/accept")
    public ChatService.GroupView acceptInvitation(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.acceptStudentInvitation(groupId, actor(authorization));
    }

    @DeleteMapping("/{groupId}/invitations")
    public ResponseEntity<Void> declineInvitation(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.declineInvitation(groupId, actor(authorization).getId(), RecipientRole.STUDENT);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{groupId}")
    public ChatService.GroupView detail(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.detail(groupId, actor(authorization));
    }

    @PostMapping("/{groupId}/join")
    public ChatService.GroupView join(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.join(groupId, actor(authorization));
    }

    @PostMapping("/{groupId}/members/{studentCode}")
    public ChatService.GroupView invite(@PathVariable Long groupId, @PathVariable String studentCode,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.invite(groupId, actor(authorization), studentCode);
    }

    @PostMapping("/{groupId}/lecturers/{accountId}")
    public ChatService.GroupView inviteLecturer(@PathVariable Long groupId, @PathVariable Long accountId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.inviteLecturer(groupId, actor(authorization), accountId);
    }

    @DeleteMapping("/{groupId}/lecturers/{accountId}")
    public ResponseEntity<Void> removeLecturer(@PathVariable Long groupId, @PathVariable Long accountId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.removeLecturer(groupId, actor(authorization), accountId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{groupId}/members/{studentCode}")
    public ResponseEntity<Void> remove(@PathVariable Long groupId, @PathVariable String studentCode,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.remove(groupId, actor(authorization), studentCode);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{groupId}/leave")
    public ResponseEntity<Void> leave(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        chat.leave(groupId, actor(authorization));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{groupId}/members")
    public List<ChatService.MemberView> members(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.memberList(groupId, actor(authorization));
    }

    @GetMapping("/{groupId}/messages")
    public List<ChatService.MessageView> history(@PathVariable Long groupId,
            @RequestParam(defaultValue = "30") int limit, @RequestParam(required = false) Long beforeId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return chat.history(groupId, actor(authorization), beforeId, limit);
    }

    @PostMapping("/{groupId}/messages")
    public ResponseEntity<ChatService.MessageView> send(@PathVariable Long groupId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody SendRequest request) {
        Student sender = actor(authorization);
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(chat.send(groupId, sender, request.content(),
                    request.clientMessageId(), request.attachmentIds()));
        } catch (DataIntegrityViolationException conflict) {
            return chat.existing(groupId, sender, request.clientMessageId())
                    .map(message -> ResponseEntity.status(HttpStatus.CREATED).body(message))
                    .orElseThrow(() -> conflict);
        }
    }
}
