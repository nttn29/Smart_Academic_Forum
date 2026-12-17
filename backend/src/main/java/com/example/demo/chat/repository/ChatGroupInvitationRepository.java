package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatGroupInvitation;
import com.example.demo.chat.model.ChatGroupInvitation.RecipientRole;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatGroupInvitationRepository extends JpaRepository<ChatGroupInvitation, Long> {
    @EntityGraph(attributePaths = {"group", "group.creator"})
    List<ChatGroupInvitation> findByRecipientIdAndRecipientRoleOrderByIdDesc(Long recipientId, RecipientRole role);

    Optional<ChatGroupInvitation> findByGroupIdAndRecipientIdAndRecipientRole(Long groupId, Long recipientId, RecipientRole role);
}
