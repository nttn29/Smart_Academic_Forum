package com.example.demo.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.demo.ai.service.AiAttachmentResourceService;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.mock.web.MockMultipartFile;

class AiAttachmentResourceServiceTest {

    private static final PageRequest LOOKUP = PageRequest.of(0, 100, Sort.by("id").descending());

    private static ResourceDocument doc(Long id, String subjectCode, String title, String tags, String desc, boolean hidden) {
        ResourceDocument d = new ResourceDocument();
        d.id = id;
        d.subjectCode = subjectCode;
        d.title = title;
        d.tags = tags;
        d.description = desc;
        d.category = "Giáo trình";
        d.fileName = subjectCode.toLowerCase().replace(" ", "_") + ".pdf";
        d.teacher = "GV Nguyễn Thảo Nguyên";
        d.storageKey = "sample_" + id + ".pdf";
        d.hidden = hidden;
        d.downloads = 5;
        return d;
    }

    @Test
    void extractsTextFromTxtAndMatchesResourceHubBySubjectAndKeywords() {
        ResourceDocumentRepository repo = mock(ResourceDocumentRepository.class);
        when(repo.findByHiddenFalseAndStorageKeyIsNotNull(LOOKUP)).thenReturn(List.of(
                doc(1L, "IS 402", "Giáo trình Hệ Hỗ Trợ Ra Quyết Định", "#DSS,#IS402", "Mô hình ra quyết định và OLAP", false),
                doc(2L, "CS311", "Cấu trúc dữ liệu và giải thuật", "#DSA,#Tree", "Cây nhị phân và đồ thị", false),
                doc(3L, "IS 402", "Tài liệu đã ẩn", "#DSS", "Hệ hỗ trợ ra quyết định", true)
        ));

        AiAttachmentResourceService service = new AiAttachmentResourceService(repo);
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "bai_tap_is402.txt",
                "text/plain",
                "Câu 1: Phân tích kiến trúc hệ hỗ trợ ra quyết định (DSS) trong môn IS 402.".getBytes(StandardCharsets.UTF_8)
        );

        var result = service.inspectAndSearch(file, "Tìm tài liệu liên quan");
        assertEquals("document", result.attachmentType());
        assertTrue(result.extractedText().contains("IS 402"));
        assertEquals(1, result.matchedResources().size());
        verify(repo).findByHiddenFalseAndStorageKeyIsNotNull(LOOKUP);
        verify(repo, never()).findAll();
        assertEquals(1L, result.matchedResources().getFirst().id());
        assertEquals("IS 402", result.matchedResources().getFirst().subjectCode());
    }

    @Test
    void extractsTextFromDocxArchiveAndFindsMatchingDocument() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("word/document.xml"));
            zos.write("<w:document><w:body><w:p><w:t>Bài tập cây nhị phân tìm kiếm CS311</w:t></w:p></w:body></w:document>"
                    .getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }

        ResourceDocumentRepository repo = mock(ResourceDocumentRepository.class);
        when(repo.findByHiddenFalseAndStorageKeyIsNotNull(LOOKUP)).thenReturn(List.of(
                doc(2L, "CS311", "Bài giảng Cây nhị phân tìm kiếm", "#BST,#CS311", "Duyệt cây và cân bằng AVL", false)
        ));

        AiAttachmentResourceService service = new AiAttachmentResourceService(repo);
        MockMultipartFile docx = new MockMultipartFile(
                "file",
                "de_cuong.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                baos.toByteArray()
        );

        var result = service.inspectAndSearch(docx, "");
        assertTrue(result.extractedText().contains("cây nhị phân"));
        assertEquals(1, result.matchedResources().size());
        assertEquals("CS311", result.matchedResources().getFirst().subjectCode());
    }
}
