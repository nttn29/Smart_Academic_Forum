package com.example.demo.forum.service;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.*;
import com.example.demo.forum.repository.ForumVoteRepository;
import jakarta.persistence.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ForumVoteService {
    private final EntityManager entities;
    private final ForumVoteRepository votes;
    private final ForumNotificationService notifications;

    public ForumVoteService(EntityManager entities, ForumVoteRepository votes, ForumNotificationService notifications) {
        this.entities = entities;
        this.votes = votes;
        this.notifications = notifications;
    }

    private String actorKey(Account actor) {
        return actor.role() + ":" + actor.code();
    }

    @Transactional
    public int set(String type, Long id, boolean liked) {
        Account actor = Account.current();
        Post post = null;
        Comment comment = null;
        if ("post".equals(type)) {
            post = entities.find(Post.class, id, LockModeType.PESSIMISTIC_WRITE);
        } else if ("comment".equals(type)) {
            comment = entities.find(Comment.class, id, LockModeType.PESSIMISTIC_WRITE);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Post parent = comment == null ? post : entities.find(Post.class, comment.getPostId());
        if (parent == null || !"approved".equalsIgnoreCase(parent.getStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        var existing = votes.findByTargetTypeAndTargetIdAndActorKey(type, id, actorKey(actor));
        Integer storedCount = post != null ? post.getUpvotesCount() : comment.getUpvotesCount();
        int count = storedCount == null ? 0 : storedCount;
        if (liked && existing.isEmpty()) {
            ForumVote vote = new ForumVote();
            vote.targetType = type;
            vote.targetId = id;
            vote.actorKey = actorKey(actor);
            votes.save(vote);
            count++;
            if (post != null) notifications.notifyPostLike(post, actor);
        } else if (!liked && existing.isPresent()) {
            votes.delete(existing.get());
            count = Math.max(0, count - 1);
        }
        if (post != null) post.setUpvotesCount(count);
        else comment.setUpvotesCount(count);
        return count;
    }

    public boolean liked(String type, Long id) {
        Account actor = Account.optional();
        return actor != null && votes.existsByTargetTypeAndTargetIdAndActorKey(type, id, actorKey(actor));
    }
}
