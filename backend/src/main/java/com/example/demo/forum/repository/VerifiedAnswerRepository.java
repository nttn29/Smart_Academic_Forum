package com.example.demo.forum.repository;

import com.example.demo.forum.model.VerifiedAnswer;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface VerifiedAnswerRepository extends JpaRepository<VerifiedAnswer, Long> {
    Optional<VerifiedAnswer> findByPostId(Long postId);
}
