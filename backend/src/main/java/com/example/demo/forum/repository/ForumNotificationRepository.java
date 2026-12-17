package com.example.demo.forum.repository;

import com.example.demo.forum.model.ForumNotification;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ForumNotificationRepository extends JpaRepository<ForumNotification, Long> {

    boolean existsByTypeAndPostIdAndActorCodeAndActorRole(String type, Long postId, String actorCode, String actorRole);

    @Query("""
            SELECT n FROM ForumNotification n
            WHERE n.recipientCode IS NULL OR n.recipientCode = :recipientCode
            ORDER BY n.createdAt DESC, n.id DESC
            """)
    List<ForumNotification> findForStudent(@Param("recipientCode") String recipientCode, Pageable pageable);
}
