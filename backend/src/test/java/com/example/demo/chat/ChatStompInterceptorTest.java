package com.example.demo.chat;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.example.demo.chat.service.ChatService;
import com.example.demo.chat.ws.ChatStompInterceptor;
import com.example.demo.student.auth.model.Student;
import java.security.Principal;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.web.server.ResponseStatusException;

class ChatStompInterceptorTest {
    private final ChatService chat = mock(ChatService.class);
    private final ChatStompInterceptor interceptor = new ChatStompInterceptor(chat);

    @org.junit.jupiter.api.BeforeEach void authenticatedSession() {
        Student student = new Student(); student.setId(7L);
        when(chat.authenticate("Bearer valid")).thenReturn(student);
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true); accessor.setSessionId("test"); accessor.addNativeHeader("Authorization", "Bearer valid");
        interceptor.preSend(MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders()), null);
    }

    private Message<byte[]> frame(StompCommand command, String destination, Principal principal) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        accessor.setLeaveMutable(true); accessor.setSessionId("test");
        if (destination != null) accessor.setDestination(destination);
        if (principal != null) accessor.setUser(principal);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    @Test void connectNeedsValidToken() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setLeaveMutable(true); accessor.setSessionId("test");
        accessor.addNativeHeader("Authorization", "Bearer valid");
        Student student = new Student(); student.setId(7L);
        when(chat.authenticate("Bearer valid")).thenReturn(student);
        interceptor.preSend(MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders()), null);
        assertEquals("7", accessor.getUser().getName());
        verify(chat, atLeastOnce()).authenticate("Bearer valid");
    }

    @Test void invalidConnectIsRejected() {
        when(chat.authenticate(null)).thenThrow(new ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED));
        assertThrows(ResponseStatusException.class, () -> interceptor.preSend(frame(StompCommand.CONNECT, null, null), null));
    }

    @Test void outsiderSubscriptionAndArbitraryDestinationsAreRejected() {
        Principal actor = () -> "7";
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN))
                .when(chat).requireMember(2L, 7L);
        assertThrows(ResponseStatusException.class, () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE,
                "/user/queue/groups/2", actor), null));
        assertThrows(ResponseStatusException.class, () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE,
                "/topic/groups/1", actor), null));
        assertThrows(ResponseStatusException.class, () -> interceptor.preSend(frame(StompCommand.SEND,
                "/app/groups/2/messages", actor), null));
    }

    @Test void expiredSessionCannotReceiveMessages() {
        when(chat.authenticate("Bearer valid")).thenThrow(new ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED));
        var headers = org.springframework.messaging.simp.SimpMessageHeaderAccessor.create(org.springframework.messaging.simp.SimpMessageType.MESSAGE);
        headers.setSessionId("test");
        assertNull(interceptor.outbound(MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders())));
    }

    @Test void approvedTypingRequiresMembership() {
        interceptor.preSend(frame(StompCommand.SEND, "/app/groups/1/typing", () -> "7"), null);
        verify(chat).requireMember(1L, 7L);
    }
}
