package com.example.demo;

import com.example.demo.admin.data.AdminStore;
import com.example.demo.auth.Account;
import com.example.demo.resource_hub.*;
import com.example.demo.storage.FileStorageService;
import java.util.List;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.context.request.*;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:resource-test;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop", "resource.storage-path=./target/resource-tests"
})
class ResourceHubTest {
    @Autowired ResourceHubService service;
    @Autowired ResourceDocumentRepository documents;
    @Autowired FileStorageService storage;
    @Autowired com.example.demo.subject.SubjectRepository subjects;
    @Autowired com.example.demo.forum.repository.CommentReportRepository reports;
    @MockitoBean AdminStore adminStore;
    @Autowired com.example.demo.forum.service.ForumVoteService votes;
    @Autowired com.example.demo.forum.repository.PostRepository posts;
    void actor(String code, String role) {
        var request = new MockHttpServletRequest();
        request.setAttribute("account", new Account(1L, code, role, "Nguyễn An", "", "CNTT"));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
    @BeforeEach void setUp() { reports.deleteAll(); documents.deleteAll();
        for (String code : List.of("CS311", "CS464")) { var subject = new com.example.demo.subject.Subject(); subject.code = code; subject.title = code; subjects.saveAndFlush(subject); }
        actor("S1", "student"); }
    @AfterEach void clear() { RequestContextHolder.resetRequestAttributes(); }
    ResourceDocumentDTO upload(String subject) throws Exception {
        actor("L1", "lecturer");
        return service.uploadDocument(new MockMultipartFile("file", "notes.pdf", "application/pdf", "%PDF-1.4\nActual file".getBytes()),
                "Tài liệu thật", subject, "Giáo trình", List.of("#test"), "Mô tả");
    }
    @Test void startsWithoutMockMetadata() { assertTrue(service.searchDocuments(null, null, null, 0, 30).isEmpty()); }
    @Test void committedMetadataSurvivesServiceRecreation() throws Exception {
        var saved = upload("CS311");
        assertTrue(documents.existsById(Long.valueOf(saved.getId())));
        var recreated = new ResourceHubService(documents, storage, null, subjects, reports);
        assertEquals("Tài liệu thật", recreated.detail(Long.valueOf(saved.getId())).getTitle());
        assertTrue(new String(recreated.file(Long.valueOf(saved.getId())).bytes()).startsWith("%PDF-"));
        assertEquals(0, recreated.detail(Long.valueOf(saved.getId())).getDownloads());
        service.download(Long.valueOf(saved.getId()));
        assertEquals(1, recreated.detail(Long.valueOf(saved.getId())).getDownloads());
    }
    @Test void searchesAndPagesDatabaseRecords() throws Exception {
        upload("CS311"); upload("CS464");
        assertEquals(1, service.searchDocuments("Tài liệu", "CS311", null, 0, 30).size());
        assertEquals(1, service.searchDocuments("CS464", null, "Giáo trình", 0, 30).size());
        assertTrue(service.searchDocuments("%", null, null, 0, 30).isEmpty());
        assertEquals(1, service.searchDocuments(null, null, null, 1, 1).size());
        assertTrue(service.searchDocuments(null, "UNKNOWN", null, 0, 30).isEmpty());
    }
    @Test void invalidFileDoesNotCreateMetadata() {
        actor("L1", "lecturer");
        assertThrows(ResponseStatusException.class, () -> service.uploadDocument(new MockMultipartFile("file", "fake.pdf", "application/pdf", "invalid".getBytes()),
                "Fake", "CS311", "Giáo trình", List.of(), ""));
        assertEquals(0, documents.count());
    }
    @Test void reportIsStoredWithoutImmediatelyRemovingDocument() throws Exception {
        var document = upload("CS311");
        actor("L1", "lecturer"); service.report(Long.valueOf(document.getId()), "Cần xem xét nội dung");
        assertEquals(1, reports.count());
        assertEquals(1, service.searchDocuments(null, null, null, 0, 30).size());
    }
    @Test void votingIsIdempotentAndPersistsForEachAccount() {
        var post = new com.example.demo.forum.model.Post(); post.setTitle("Vote test"); post.setContent("Question");
        post.setSubjectCode("CS311"); post.setAuthorId("S1"); post.setAuthorName("Student"); post.setAuthorRole("student");
        post = posts.saveAndFlush(post);
        assertEquals(1, votes.set("post", post.getId(), true));
        assertEquals(1, votes.set("post", post.getId(), true));
        assertTrue(votes.liked("post", post.getId()));
        actor("L1", "lecturer"); assertEquals(2, votes.set("post", post.getId(), true));
        actor("S1", "student"); assertEquals(1, votes.set("post", post.getId(), false));
        assertEquals(1, votes.set("post", post.getId(), false));
        post = posts.findById(post.getId()).orElseThrow();
        post.setStatus("rejected");
        Long postId = posts.saveAndFlush(post).getId();
        assertThrows(ResponseStatusException.class, () -> votes.set("post", postId, true));
    }
    @Test void ownershipAndAdminVisibilityApplyAcrossRoles() throws Exception {
        var saved = upload("CS311"); long id = Long.parseLong(saved.getId());
        actor("L2", "lecturer");
        assertEquals(1, service.searchDocuments(null, null, null, 0, 30).size());
        assertThrows(ResponseStatusException.class, () -> service.hide(id));
        actor("ADMIN", "admin"); service.hide(id);
        assertEquals(1, service.searchDocuments(null, null, null, 0, 30).size());
        actor("S1", "student");
        assertTrue(service.searchDocuments(null, null, null, 0, 30).isEmpty());
        assertThrows(ResponseStatusException.class, () -> service.file(id));
    }
    @Test void studentsCanUploadButLecturerLibraryExcludesTheirDocuments() throws Exception {
        var studentDocument = service.uploadDocument(
                new MockMultipartFile("file", "notes.pdf", "application/pdf", "%PDF-1.4\nActual file".getBytes()),
                "Tài liệu sinh viên", "CS311", "Giáo trình", List.of(), "");
        assertEquals("student", studentDocument.getUploaderRole());
        assertTrue(service.searchDocuments(null, null, null, 0, 30, true).isEmpty());
        upload("CS311");
        assertEquals(1, service.searchDocuments(null, null, null, 0, 30, true).size());
        assertEquals(2, service.searchDocuments(null, null, null, 0, 30).size());
    }
}
