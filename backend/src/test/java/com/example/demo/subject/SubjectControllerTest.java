package com.example.demo.subject;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import com.example.demo.auth.Account;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.resource_hub.ResourceDocumentRepository;

class SubjectControllerTest {

    private final SubjectRepository subjects = mock(SubjectRepository.class);
    private final PostRepository posts = mock(PostRepository.class);
    private final ResourceDocumentRepository documents = mock(ResourceDocumentRepository.class);
    private final SubjectController controller = new SubjectController(subjects, posts, documents);

    @BeforeEach
    void authenticateAdmin() {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, "ADMIN", "admin", "Admin", "", ""));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        when(subjects.findById(any())).thenReturn(Optional.empty());
        when(subjects.save(any(Subject.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @AfterEach
    void clearRequest() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void allowsSubjectCodeWithSpaces() {
        Subject saved = controller.save(new SubjectController.SubjectRequest("  IS   402  ", "Hệ Hỗ Trợ Ra Quyết Định", "2303042022"));
        assertEquals("IS 402", saved.code);
        assertEquals("Hệ Hỗ Trợ Ra Quyết Định", saved.title);
    }

    @Test
    void allowsSubjectCodeWithoutSpaces() {
        Subject saved = controller.save(new SubjectController.SubjectRequest("CMU-SE450", "Software Engineering", ""));
        assertEquals("CMU-SE450", saved.code);
    }

    @Test
    void rejectsBlankOrInvalidSubjectCode() {
        ResponseStatusException blankErr = assertThrows(ResponseStatusException.class,
                () -> controller.save(new SubjectController.SubjectRequest("   ", "Test", "")));
        assertEquals(HttpStatus.BAD_REQUEST, blankErr.getStatusCode());

        ResponseStatusException symbolErr = assertThrows(ResponseStatusException.class,
                () -> controller.save(new SubjectController.SubjectRequest("IS@402", "Test", "")));
        assertEquals(HttpStatus.BAD_REQUEST, symbolErr.getStatusCode());
    }

    @Test
    void deletesUnusedSubjectWithSpaces() {
        Subject subject = new Subject();
        subject.code = "IS 402";
        subject.title = "Hệ Hỗ Trợ Ra Quyết Định";
        when(subjects.findById("IS 402")).thenReturn(Optional.of(subject));
        when(posts.existsBySubjectCode("IS 402")).thenReturn(false);
        when(documents.existsBySubjectCode("IS 402")).thenReturn(false);

        controller.delete("IS 402");
        verify(subjects).delete(subject);
    }

    @Test
    void rejectsDeletingSubjectWithLinkedPostsOrDocuments() {
        Subject subject = new Subject();
        subject.code = "CS101";
        when(subjects.findById("CS101")).thenReturn(Optional.of(subject));
        when(posts.existsBySubjectCode("CS101")).thenReturn(true);

        ResponseStatusException conflict = assertThrows(ResponseStatusException.class,
                () -> controller.delete("CS101"));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
        verify(subjects, never()).delete(any());
    }
}
