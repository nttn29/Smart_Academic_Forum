package com.example.demo.chat.repository;

import com.example.demo.chat.model.DirectMessage;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, Long> {
    List<DirectMessage> findByConversationIdOrderByIdDesc(Long conversationId, Pageable page);
    List<DirectMessage> findByConversationIdAndIdLessThanOrderByIdDesc(Long conversationId, Long beforeId, Pageable page);
    Optional<DirectMessage> findByConversationIdAndSenderAccountIdAndClientMessageId(Long conversationId, Long senderId, String clientId);
    Optional<DirectMessage> findFirstByConversationIdOrderByIdDesc(Long conversationId);
    long countByConversationIdAndSenderAccountIdNotAndIdGreaterThan(Long conversationId, Long senderAccountId, Long afterId);
}
