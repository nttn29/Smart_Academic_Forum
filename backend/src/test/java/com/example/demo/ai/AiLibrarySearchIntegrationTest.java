package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.example.demo.ai.service.AiAttachmentResourceService;
import com.example.demo.ai.service.AiLibrarySearchService;
import com.example.demo.auth.Account;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import com.example.demo.resource_hub.ResourceHubService;
import com.example.demo.resource_hub.ResourcePreviewService;
import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;
import com.example.demo.subject.Subject;
import com.example.demo.subject.SubjectRepository;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@DataJpaTest
@Import({AiLibrarySearchService.class, AiAttachmentResourceService.class, ResourceHubService.class, ResourcePreviewService.class})
class AiLibrarySearchIntegrationTest {
    @Autowired AiLibrarySearchService library;
    @Autowired ResourceDocumentRepository documents;
    @Autowired SubjectRepository subjects;
    @MockitoBean FileStorageService storage;

    @AfterEach
    void clearActor() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void matchesVietnameseCourseFromAnEnglishQueryAndOnlyReadsVisibleLecturerFiles() {
        authenticate("admin");
        course("SWE301", "Kiến trúc phần mềm");
        var expected = document("Slide tuần 3", "SWE301", "lecturer", false, "week-3.txt");
        document("Software architecture ghi chép", "SWE301", "student", false, "student.txt");
        document("Software architecture tài liệu ẩn", "SWE301", "lecturer", true, "hidden.txt");
        document("Tài liệu Cơ sở dữ liệu", "SQL101", "lecturer", false, "sql.txt");
        when(storage.read(Area.RESOURCE, "week-3.txt"))
                .thenReturn("Phân lớp tách trách nhiệm giữa giao diện, nghiệp vụ và lưu trữ.".getBytes(StandardCharsets.UTF_8));

        var result = library.search("Hãy kiếm tài liệu về môn software architecture trong kho tài liệu của giảng viên cho tôi", List.of());

        assertTrue(result.libraryRequested());
        assertTrue(result.lecturerOnly());
        assertEquals(List.of(expected.id), result.sources().stream().map(source -> source.document().id()).toList());
        assertTrue(result.sources().getFirst().excerpt().contains("Phân lớp tách trách nhiệm"));
        verify(storage).read(Area.RESOURCE, "week-3.txt");
        org.mockito.Mockito.verifyNoMoreInteractions(storage);
    }

    @Test
    void followsTheCourseFromPriorUserTurnAndReturnsMetadataForOtherFormats() {
        authenticate("student");
        course("SWE301", "Software Architecture");
        var expected = document("Câu hỏi tuần 3", "SWE301", "lecturer", false, "notes.doc");
        var result = library.search("Giải thích thêm nhé", List.of(
                "Người dùng: Tìm tài liệu software architecture trong kho giảng viên",
                "AI: Mình tìm được tài liệu tuần 3."));
        assertEquals(expected.id, result.sources().getFirst().document().id());
        assertEquals("", result.sources().getFirst().excerpt());
        assertTrue(result.lecturerOnly());
        verifyNoInteractions(storage);
    }

    @Test
    void reportsNoMatchingLibrarySourcesForAnUnrelatedTopic() {
        authenticate("student");
        document("Giáo trình SQL Server", "SQL101", "lecturer", false, "sql.txt");
        var result = library.search("Tìm tài liệu vật lý lượng tử trong kho tài liệu", List.of());
        assertTrue(result.libraryRequested());
        assertTrue(result.sources().isEmpty());
        verifyNoInteractions(storage);
    }

    private void course(String code, String title) {
        Subject subject = new Subject();
        subject.code = code;
        subject.title = title;
        subjects.save(subject);
    }

    private ResourceDocument document(String title, String subjectCode, String role, boolean hidden, String key) {
        ResourceDocument document = new ResourceDocument();
        document.title = title;
        document.subjectCode = subjectCode;
        document.uploaderRole = role;
        document.uploaderCode = "TEST-OWNER";
        document.teacher = "Fixture";
        document.storageKey = key;
        document.fileName = key;
        document.fileSize = 512L;
        document.contentType = "text/plain";
        document.hidden = hidden;
        return documents.save(document);
    }

    private static void authenticate(String role) {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, "TEST", role, "Fixture", null, null));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
}
