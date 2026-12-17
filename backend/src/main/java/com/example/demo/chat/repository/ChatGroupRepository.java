package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatGroup;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface ChatGroupRepository extends JpaRepository<ChatGroup, Long> {
    boolean existsByCode(String code);
    Optional<ChatGroup> findByInviteToken(String inviteToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ChatGroup> findWithLockById(Long id);
}
