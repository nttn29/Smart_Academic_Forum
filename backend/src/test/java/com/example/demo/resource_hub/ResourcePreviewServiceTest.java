package com.example.demo.resource_hub;

import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.Files;
import java.nio.file.Path;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;

class ResourcePreviewServiceTest {
    @TempDir Path directory;

    @Test void pdfPreviewUsesOriginalAndDoesNotChangeDownload() throws Exception {
        var storage = new FileStorageService(directory.resolve("chat").toString(), directory.resolve("files").toString());
        byte[] pdf;
        try (var document = new PDDocument(); var output = new java.io.ByteArrayOutputStream()) {
            document.addPage(new PDPage()); document.save(output); pdf = output.toByteArray();
        }
        var stored = storage.save(Area.RESOURCE, new MockMultipartFile("file", "sample.pdf", "application/pdf", pdf));
        var preview = new ResourcePreviewService(storage, directory.resolve("files").toString(), "missing-soffice");
        assertArrayEquals(pdf, preview.pdf(stored.key(), stored.originalName(), stored.contentType()));
        assertArrayEquals(pdf, storage.read(Area.RESOURCE, stored.key()));
    }

    @Test void invalidAndMissingConverterAreExplicitErrors() throws Exception {
        var storage = new FileStorageService(directory.resolve("chat").toString(), directory.resolve("files").toString());
        var stored = storage.save(Area.RESOURCE, new MockMultipartFile("file", "note.txt", "text/plain", "Real notes".getBytes()));
        var preview = new ResourcePreviewService(storage, directory.resolve("files").toString(), "missing-soffice");
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, assertThrows(ResponseStatusException.class,
                () -> preview.pdf(stored.key(), stored.originalName(), stored.contentType())).getStatusCode());
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, assertThrows(ResponseStatusException.class,
                () -> preview.pdf(stored.key(), "note.pdf", stored.contentType())).getStatusCode());
    }

    @Test void existingUploadedPdfCanBeReadWithoutChangingOriginal() {
        String key = System.getenv("SAF_TEST_RESOURCE_KEY");
        Assumptions.assumeTrue(key != null && !key.isBlank(), "Set SAF_TEST_RESOURCE_KEY for local smoke test");
        var storage = new FileStorageService(directory.resolve("chat").toString(), Path.of("uploads").toAbsolutePath().toString());
        byte[] original = storage.read(Area.RESOURCE, key);
        var previews = new ResourcePreviewService(storage, Path.of("uploads").toAbsolutePath().toString(), "missing-soffice");
        assertArrayEquals(original, previews.pdf(key, "sample.pdf", "application/pdf"));
        assertFalse(previews.pages(key, "sample.pdf", "application/pdf").isEmpty());
        assertArrayEquals(original, storage.read(Area.RESOURCE, key));
    }

    @Test void existingOfficeFileConvertsAndCacheAvoidsSecondConversion() {
        String key = System.getenv("SAF_TEST_OFFICE_KEY");
        String converter = System.getenv("RESOURCE_CONVERTER_PATH");
        Assumptions.assumeTrue(key != null && converter != null, "Set office key and LibreOffice path for smoke test");
        Path root = Path.of("uploads").toAbsolutePath();
        var storage = new FileStorageService(directory.resolve("chat").toString(), root.toString());
        byte[] original = storage.read(Area.RESOURCE, key);
        var previews = new ResourcePreviewService(storage, root.toString(), converter);
        byte[] pdf = previews.pdf(key, "sample.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        assertTrue(pdf.length > 100);
        assertEquals('%', pdf[0]);
        assertArrayEquals(original, storage.read(Area.RESOURCE, key));
        var cachedOnly = new ResourcePreviewService(storage, root.toString(), "missing-soffice");
        assertArrayEquals(pdf, cachedOnly.pdf(key, "sample.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
    }

    @Test void textFileReallyConvertsToPdfWhenLibreOfficeAvailable() throws Exception {
        String converter = System.getenv("RESOURCE_CONVERTER_PATH");
        Assumptions.assumeTrue(converter != null, "Set RESOURCE_CONVERTER_PATH for conversion smoke test");
        Path root = directory.resolve("files");
        var storage = new FileStorageService(directory.resolve("chat").toString(), root.toString());
        var source = storage.save(Area.RESOURCE, new MockMultipartFile("file", "lesson.txt", "text/plain",
                "Dijkstra requires nonnegative edge weights.\n".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        var preview = new ResourcePreviewService(storage, root.toString(), converter);
        byte[] pdf = preview.pdf(source.key(), source.originalName(), source.contentType());
        assertEquals('%', pdf[0]);
        assertFalse(preview.pages(source.key(), source.originalName(), source.contentType()).get(0).isBlank());
    }

    @Test void presentationAndSpreadsheetFormatsConvertWhenFixturesAreAvailable() throws Exception {
        String converter = System.getenv("RESOURCE_CONVERTER_PATH");
        String fixtureDir = System.getenv("SAF_TEST_FORMAT_DIR");
        Assumptions.assumeTrue(converter != null && fixtureDir != null, "Set converter and fixture directory");
        Path root = directory.resolve("files");
        var storage = new FileStorageService(directory.resolve("chat").toString(), root.toString());
        var preview = new ResourcePreviewService(storage, root.toString(), converter);
        for (String extension : java.util.List.of("doc", "pptx", "ppt", "xlsx", "xls")) {
            Path fixture = Path.of(fixtureDir, "soffice." + extension);
            byte[] original = Files.readAllBytes(fixture);
            var stored = storage.save(Area.RESOURCE, new MockMultipartFile("file", fixture.getFileName().toString(),
                    "application/octet-stream", original));
            byte[] pdf = preview.pdf(stored.key(), stored.originalName(), stored.contentType());
            assertEquals('%', pdf[0], extension);
            assertArrayEquals(original, storage.read(Area.RESOURCE, stored.key()), extension);
        }
    }
}
