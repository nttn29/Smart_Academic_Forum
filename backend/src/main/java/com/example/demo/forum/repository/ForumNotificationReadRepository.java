package com.example.demo.forum.repository;

import com.example.demo.forum.model.ForumNotificationRead;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ForumNotificationReadRepository extends JpaRepository<ForumNotificationRead, Long> {

    @Query("""
            SELECT r.notificationId FROM ForumNotificationRead r
            WHERE r.recipientCode = :recipientCode AND r.notificationId IN :notificationIds
            """)
    List<Long> findReadNotificationIds(
            @Param("recipientCode") String recipientCode,
            @Param("notificationIds") Collection<Long> notificationIds
    );

    boolean existsByNotificationIdAndRecipientCode(Long notificationId, String recipientCode);
}
