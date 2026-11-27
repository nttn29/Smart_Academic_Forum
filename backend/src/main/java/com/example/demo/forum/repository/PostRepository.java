package com.example.demo.forum.repository;

import com.example.demo.forum.model.Post;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findAllByOrderByIsPinnedDescCreatedAtDesc();
    List<Post> findBySubjectCodeOrderByIsPinnedDescCreatedAtDesc(String subjectCode);
    List<Post> findByTypeOrderByIsPinnedDescCreatedAtDesc(String type);
    List<Post> findByAuthorIdOrderByCreatedAtDesc(String authorId);
    boolean existsBySubjectCode(String subjectCode);
}
