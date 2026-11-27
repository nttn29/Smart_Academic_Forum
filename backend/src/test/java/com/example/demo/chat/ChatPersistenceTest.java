package com.example.demo.chat;

import static org.junit.jupiter.api.Assertions.*;
import com.example.demo.chat.model.*;
import com.example.demo.chat.repository.*;
import com.example.demo.student.auth.model.Student;
import com.example.demo.student.auth.repository.StudentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

@DataJpaTest
class ChatPersistenceTest {
    @Autowired StudentRepository students;
    @Autowired ChatGroupRepository groups;
    @Autowired ChatMemberRepository members;
    @Autowired ChatMessageRepository messages;
    @Autowired ChatAttachmentRepository attachments;

    @Test void groupMembershipHistoryAndAttachmentPersist() {
        Student student = new Student(); student.setStudentId("S100"); student.setPassword("test-only");
        student.setFullName("Nguyễn An"); student.setEmail("an@example.test"); student.setFaculty("CNTT");
        student = students.saveAndFlush(student);

        ChatGroup group = new ChatGroup(); group.name = "Đồ án"; group.code = "CAPSTONE";
        group.description = "Thảo luận"; group.faculty = "CNTT"; group.isPublic = false; group.creator = student;
        group = groups.saveAndFlush(group);
        ChatMember member = new ChatMember(); member.group = group; member.student = student; member.role = "OWNER";
        members.saveAndFlush(member);

        ChatMessage message = new ChatMessage(); message.group = group; message.sender = student;
        message.content = "Chào nhóm"; message.clientMessageId = "unique-client-1";
        message = messages.saveAndFlush(message);
        ChatAttachment attachment = new ChatAttachment(); attachment.group = group; attachment.uploader = student;
        attachment.message = message; attachment.originalFileName = "notes.pdf"; attachment.storageKey = "stored-key";
        attachment.contentType = "application/pdf"; attachment.fileSize = 5;
        attachments.saveAndFlush(attachment);

        assertTrue(members.existsByGroupIdAndStudentId(group.id, student.getId()));
        assertEquals(1, messages.findByGroupIdOrderByIdDesc(group.id, org.springframework.data.domain.PageRequest.of(0, 30)).size());
        assertEquals("notes.pdf", attachments.findByMessageId(message.id).get(0).originalFileName);
    }
}
