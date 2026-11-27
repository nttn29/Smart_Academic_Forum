package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatAttachment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatAttachmentRepository extends JpaRepository<ChatAttachment, Long> {
    List<ChatAttachment> findByMessageId(Long messageId);
    List<ChatAttachment> findByGroupIdAndMessageIsNotNullOrderByIdDesc(Long groupId);
}
