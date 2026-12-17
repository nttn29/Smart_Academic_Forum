package com.example.demo.forum.repository;

import com.example.demo.forum.model.Post;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PostRepository extends JpaRepository<Post, Long> {
    interface CurrentAvatar {
        Long getPostId();
        String getAvatarUrl();
    }

    @Query(value = """
            SELECT p.id AS postId, COALESCE(s.avatar_url, l.avatar_url) AS avatarUrl
            FROM posts p
            LEFT JOIN students s ON LOWER(p.author_role) = 'student' AND s.student_id = p.author_id
            LEFT JOIN lecturers l ON LOWER(p.author_role) = 'lecturer' AND l.lecturer_code = p.author_id
            WHERE p.id IN (:postIds)
            """, nativeQuery = true)
    List<CurrentAvatar> findCurrentAvatars(@Param("postIds") List<Long> postIds);

    List<Post> findAllByOrderByIsPinnedDescCreatedAtDesc();
    List<Post> findBySubjectCodeOrderByIsPinnedDescCreatedAtDesc(String subjectCode);
    List<Post> findByTypeOrderByIsPinnedDescCreatedAtDesc(String type);
    List<Post> findByAuthorIdOrderByCreatedAtDesc(String authorId);
    boolean existsBySubjectCode(String subjectCode);
}
