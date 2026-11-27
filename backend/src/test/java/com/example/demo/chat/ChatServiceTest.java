package com.example.demo.chat;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.example.demo.chat.auth.ChatTokenService;
import com.example.demo.chat.model.ChatGroup;
import com.example.demo.chat.model.ChatMessage;
import com.example.demo.chat.repository.*;
import com.example.demo.chat.service.ChatService;
import com.example.demo.auth.Account;
import com.example.demo.auth.UserAccountService;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

class ChatServiceTest {
    private final ChatTokenService tokens = mock(ChatTokenService.class);
    private final StudentRepository students = mock(StudentRepository.class);
    private final ChatGroupRepository groups = mock(ChatGroupRepository.class);
    private final ChatMemberRepository members = mock(ChatMemberRepository.class);
    private final ChatMessageRepository messages = mock(ChatMessageRepository.class);
    private final ChatAttachmentRepository attachments = mock(ChatAttachmentRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final UserAccountService accounts = mock(UserAccountService.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ChatService chat = new ChatService(tokens, students, groups, members, messages, attachments, events,
            accounts, jdbc);

    @org.junit.jupiter.api.BeforeEach void activeAccount() { when(students.findById(7L)).thenReturn(Optional.of(student())); }

    private Student student() { Student s = new Student(); s.setId(7L); s.setFullName("An"); return s; }

    @Test void accountTokenFindsUnlinkedStudentProfile() throws Exception {
        when(tokens.verify("token")).thenReturn(null);
        when(tokens.claims("token")).thenReturn(new tools.jackson.databind.ObjectMapper().readTree("{\"account\":true}"));
        when(accounts.authenticate("Bearer token")).thenReturn(new Account(10L, "S1", "student", "An", "", "Faculty"));
        when(jdbc.query(startsWith("SELECT id FROM students"), any(org.springframework.jdbc.core.RowMapper.class),
                eq(10L), eq("S1"), eq("S1"))).thenReturn(List.of(7L));
        Student profile = student(); profile.setIsActive(true);
        when(students.findById(anyLong())).thenReturn(Optional.of(profile));
        assertEquals(7L, chat.authenticate("Bearer token").getId());
        verify(students).findById(7L);
    }

    @Test void outsiderCannotReadOrSend() {
        assertThrows(ResponseStatusException.class, () -> chat.history(1L, student(), null, 30));
        assertThrows(ResponseStatusException.class, () -> chat.send(1L, student(), "Xin chào", "client-1234", List.of()));
        verify(messages, never()).saveAndFlush(any());
    }

    @Test void validMessageIsPersistedAndPublishedOnce() {
        Student sender = student(); ChatGroup group = new ChatGroup(); group.id = 1L;
        when(members.existsByGroupIdAndStudentId(1L, 7L)).thenReturn(true);
        when(groups.findById(1L)).thenReturn(Optional.of(group));
        when(messages.findByGroupIdAndSenderIdAndClientMessageId(1L, 7L, "client-1234")).thenReturn(Optional.empty());
        when(messages.saveAndFlush(any())).thenAnswer(invocation -> {
            ChatMessage message = invocation.getArgument(0); message.id = 99L; return message;
        });
        var result = chat.send(1L, sender, "Xin chào", "client-1234", List.of());
        assertEquals(99L, result.id());
        assertEquals("Xin chào", result.content());
        verify(events).publishEvent(any(ChatService.NewMessageEvent.class));
    }

    @Test void retryUsesExistingRecordWithoutBroadcast() {
        Student sender = student(); ChatGroup group = new ChatGroup(); group.id = 1L;
        ChatMessage existing = new ChatMessage(); existing.id = 99L; existing.group = group; existing.sender = sender;
        existing.content = "Tin cũ"; existing.clientMessageId = "client-1234";
        when(members.existsByGroupIdAndStudentId(1L, 7L)).thenReturn(true);
        when(messages.findByGroupIdAndSenderIdAndClientMessageId(1L, 7L, "client-1234")).thenReturn(Optional.of(existing));
        var result = chat.send(1L, sender, "Tin khác", "client-1234", List.of());
        assertEquals(99L, result.id());
        verify(messages, never()).saveAndFlush(any());
        verify(events, never()).publishEvent(any());
    }

    @Test void lecturerCreatesPrivateGroupWithQrInviteAndOwnsIt() {
        when(groups.existsByCode("CS311")).thenReturn(false);
        when(groups.saveAndFlush(any())).thenAnswer(invocation -> {
            ChatGroup group = invocation.getArgument(0); group.id = 21L; return group;
        });
        var created = chat.createLecturer(42L, "Ôn tập", "cs311", "Thảo luận", "CNTT", false);
        assertEquals("OWNER", created.group().role());
        assertFalse(created.group().isPublic());
        assertEquals(32, created.inviteToken().length());
        assertEquals(1, created.group().membersCount());
        verify(jdbc).update(startsWith("INSERT INTO chat_group_lecturers"), eq(21L), eq(42L), any());
    }

    @Test void privateGroupIsHiddenUntilStudentUsesInvite() {
        ChatGroup privateGroup = new ChatGroup(); privateGroup.id = 21L; privateGroup.isPublic = false;
        privateGroup.inviteToken = "abcdefghijklmnopqrstuvwxyzABCDEF";
        when(groups.findAll()).thenReturn(List.of(privateGroup));
        assertTrue(chat.list(student()).isEmpty());
        when(groups.findByInviteToken(privateGroup.inviteToken)).thenReturn(Optional.of(privateGroup));
        var joined = chat.joinByInvite(privateGroup.inviteToken, student());
        assertEquals(21L, joined.id());
        verify(members).save(any());
        String wrongCase = "A" + privateGroup.inviteToken.substring(1);
        when(groups.findByInviteToken(wrongCase)).thenReturn(Optional.of(privateGroup));
        assertThrows(ResponseStatusException.class, () -> chat.joinByInvite(wrongCase, student()));
    }
}
