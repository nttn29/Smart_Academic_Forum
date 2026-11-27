package com.example.demo.chat.ws;

import com.example.demo.chat.service.ChatService;
import com.example.demo.chat.service.DirectChatService;
import java.security.Principal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class ChatStompInterceptor implements ChannelInterceptor {
    private static final Pattern SUBSCRIBE = Pattern.compile("/user/queue/groups/([1-9][0-9]*)(?:/typing|/revoked)?");
    private static final Pattern TYPING = Pattern.compile("/app/groups/([1-9][0-9]*)/typing");
    private static final Pattern DIRECT = Pattern.compile("/user/queue/direct/([1-9][0-9]*)");
    private final ChatService chat;
    private final DirectChatService direct;
    private final java.util.Map<String, String> sessions = new java.util.concurrent.ConcurrentHashMap<>();
    @org.springframework.beans.factory.annotation.Autowired
    public ChatStompInterceptor(ChatService chat, DirectChatService direct) { this.chat = chat; this.direct = direct; }
    public ChatStompInterceptor(ChatService chat) { this(chat, null); }

    @Override public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) return message;
        StompCommand command = accessor.getCommand();
        if (command == null) return message;
        if (command == StompCommand.CONNECT) {
            String authorization = accessor.getFirstNativeHeader("Authorization");
            String identity;
            if (direct != null) {
                var account = direct.actor(authorization);
                identity = "a" + account.id();
            } else identity = chat.authenticate(authorization).getId().toString();
            if (accessor.getSessionId() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
            sessions.put(accessor.getSessionId(), authorization);
            accessor.setUser((Principal) () -> identity);
            return message;
        }
        if (command == StompCommand.DISCONNECT) {
            if (accessor.getSessionId() != null) sessions.remove(accessor.getSessionId());
            return message;
        }
        Principal principal = accessor.getUser();
        if (principal == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        if (command == StompCommand.SUBSCRIBE || command == StompCommand.SEND) {
            if (accessor.getSessionId() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
            String authorization = sessions.get(accessor.getSessionId());
            if (direct != null) direct.actor(authorization); else chat.authenticate(authorization);
            String destination = accessor.getDestination();
            if (command == StompCommand.SUBSCRIBE && ("/user/queue/direct/inbox".equals(destination)
                    || "/user/queue/chat/notifications".equals(destination)
                    || "/user/queue/forum/notifications".equals(destination))) return message;
            if (command == StompCommand.SUBSCRIBE && DIRECT.matcher(destination == null ? "" : destination).matches()) {
                if (direct == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                Matcher directRoom = DIRECT.matcher(destination);
                directRoom.matches();
                direct.requireParticipant(Long.valueOf(directRoom.group(1)), direct.actor(authorization));
                return message;
            }
            Matcher matcher = (command == StompCommand.SUBSCRIBE ? SUBSCRIBE : TYPING)
                    .matcher(destination == null ? "" : destination);
            if (!matcher.matches()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Destination không hợp lệ.");
            if (principal.getName().startsWith("a")) {
                var account = direct.actor(authorization);
                if ("student".equals(account.role())) chat.requireMember(Long.valueOf(matcher.group(1)), chat.authenticate(authorization).getId());
                else chat.requireLecturerMember(Long.valueOf(matcher.group(1)), account.id());
            } else chat.requireMember(Long.valueOf(matcher.group(1)), Long.valueOf(principal.getName()));
        }
        return message;
    }

    public Message<?> outbound(Message<?> message) {
        var accessor = org.springframework.messaging.simp.SimpMessageHeaderAccessor.wrap(message);
        if (accessor.getMessageType() != org.springframework.messaging.simp.SimpMessageType.MESSAGE) return message;
        String sessionId = accessor.getSessionId();
        if (sessionId == null) return null;
        try { if (direct != null) direct.actor(sessions.get(sessionId)); else chat.authenticate(sessions.get(sessionId)); return message; }
        catch (ResponseStatusException error) { sessions.remove(sessionId); return null; }
    }
}
