package com.example.demo.chat.repository;

import com.example.demo.chat.model.DirectConversation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DirectConversationRepository extends JpaRepository<DirectConversation, Long> {
    Optional<DirectConversation> findByStudentAccountIdAndLecturerAccountId(Long studentId, Long lecturerId);
    List<DirectConversation> findByStudentAccountIdOrLecturerAccountIdOrderByIdDesc(Long studentId, Long lecturerId);
}
