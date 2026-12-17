package com.example.demo.forum;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

@DataJpaTest
class PostAvatarPersistenceTest {
    @Autowired PostRepository posts;
    @Autowired StudentRepository students;

    @Test
    void oldPostReadsCurrentProfileAvatarWithoutRewritingThePost() {
        Student student = new Student();
        student.setStudentId("AVATAR1");
        student.setFullName("Sinh viên kiểm thử");
        student.setEmail("avatar@example.test");
        student.setFaculty("CNTT");
        student.setAvatarUrl("/old.png");
        students.saveAndFlush(student);

        Post post = new Post();
        post.setTitle("Bài đăng cũ");
        post.setContent("Nội dung kiểm thử");
        post.setSubjectCode("CS201");
        post.setAuthorId(student.getStudentId());
        post.setAuthorName(student.getFullName());
        post.setAuthorRole("student");
        post.setAuthorAvatar("/old.png");
        posts.saveAndFlush(post);

        student.setAvatarUrl("/new.png");
        students.saveAndFlush(student);

        var avatar = posts.findCurrentAvatars(List.of(post.getId())).getFirst();
        assertEquals(post.getId(), avatar.getPostId());
        assertEquals("/new.png", avatar.getAvatarUrl());
        assertEquals("/old.png", posts.findById(post.getId()).orElseThrow().getAuthorAvatar());
    }
}
