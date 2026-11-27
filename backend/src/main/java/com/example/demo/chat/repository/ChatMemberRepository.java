package com.example.demo.chat.repository;

import com.example.demo.chat.model.ChatMember;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ChatMemberRepository extends JpaRepository<ChatMember, Long> {
    boolean existsByGroupIdAndStudentId(Long groupId, Long studentId);
    Optional<ChatMember> findByGroupIdAndStudentId(Long groupId, Long studentId);
    List<ChatMember> findByGroupIdOrderById(Long groupId);
    long countByGroupId(Long groupId);
    @Query("select m.student.id from ChatMember m where m.group.id = :groupId and m.student.isActive = true")
    List<Long> findStudentIdsByGroupId(Long groupId);
}
