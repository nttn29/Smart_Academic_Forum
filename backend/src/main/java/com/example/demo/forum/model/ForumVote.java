package com.example.demo.forum.model;

import jakarta.persistence.*;

@Entity
@Table(name = "forum_votes", uniqueConstraints = @UniqueConstraint(columnNames = {"target_type", "target_id", "actor_key"}))
public class ForumVote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "target_type", nullable = false, length = 16)
    public String targetType;
    @Column(name = "target_id", nullable = false)
    public Long targetId;
    @Column(name = "actor_key", nullable = false, length = 255)
    public String actorKey;
}
