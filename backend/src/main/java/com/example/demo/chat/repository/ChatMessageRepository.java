package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatMessage;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByGroupIdOrderByIdDesc(Long groupId, Pageable pageable);
    List<ChatMessage> findByGroupIdAndIdLessThanOrderByIdDesc(Long groupId, Long beforeId, Pageable pageable);
    Optional<ChatMessage> findByGroupIdAndSenderIdAndClientMessageId(Long groupId, Long senderId, String clientMessageId);
    Optional<ChatMessage> findByGroupIdAndSenderAccountIdAndClientMessageId(Long groupId, Long senderAccountId, String clientMessageId);
}
