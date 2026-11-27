package com.example.demo.forum.repository;

import com.example.demo.forum.model.ForumVote;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ForumVoteRepository extends JpaRepository<ForumVote, Long> {
    Optional<ForumVote> findByTargetTypeAndTargetIdAndActorKey(String type, Long id, String actorKey);
    boolean existsByTargetTypeAndTargetIdAndActorKey(String type, Long id, String actorKey);
}
