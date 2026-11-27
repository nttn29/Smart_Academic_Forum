package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatGroup;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatGroupRepository extends JpaRepository<ChatGroup, Long> {
    boolean existsByCode(String code);
    java.util.Optional<ChatGroup> findByInviteToken(String inviteToken);
}
