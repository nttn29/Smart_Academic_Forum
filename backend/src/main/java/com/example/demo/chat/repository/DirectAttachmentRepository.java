package com.example.demo.chat.repository;

import com.example.demo.chat.model.DirectAttachment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DirectAttachmentRepository extends JpaRepository<DirectAttachment, Long> {
    List<DirectAttachment> findByMessageId(Long messageId);
}
