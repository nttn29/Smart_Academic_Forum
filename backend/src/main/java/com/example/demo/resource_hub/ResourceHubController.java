package com.example.demo.resource_hub;

import java.io.IOException;
import java.util.List;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/resources")
public class ResourceHubController {
    private final ResourceHubService service;
    public ResourceHubController(ResourceHubService service) { this.service = service; }
    @GetMapping
    public List<ResourceDocumentDTO> list(@RequestParam(required = false) String keyword,
            @RequestParam(required = false) String subjectCode, @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "false") boolean lecturerOnly,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size) {
        return service.searchDocuments(keyword, subjectCode, category, page, size, lecturerOnly);
    }
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ResourceDocumentDTO upload(@RequestPart("file") MultipartFile file, @RequestParam String title,
            @RequestParam String subjectCode, @RequestParam(defaultValue = "Giáo trình") String category,
            @RequestParam(required = false) List<String> tags, @RequestParam(required = false) String description) throws IOException {
        return service.uploadDocument(file, title, subjectCode, category, tags, description);
    }
    @GetMapping("/{id}") public ResourceDocumentDTO detail(@PathVariable Long id) { return service.detail(id); }
    @GetMapping("/{id}/file") public ResponseEntity<byte[]> file(@PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean download) {
        ResourceHubService.FileResult file = download ? service.download(id) : service.file(id);
        return response(file, download);
    }
    @GetMapping("/{id}/preview") public ResponseEntity<byte[]> preview(@PathVariable Long id) {
        return response(service.preview(id));
    }
    @GetMapping("/files/{key:.+}") public ResponseEntity<byte[]> legacy(@PathVariable String key) { return response(service.legacyFile(key)); }
    private ResponseEntity<byte[]> response(ResourceHubService.FileResult file) {
        return response(file, false);
    }
    private ResponseEntity<byte[]> response(ResourceHubService.FileResult file, boolean download) {
        if (!download && !List.of("application/pdf", "image/png", "image/jpeg").contains(file.type()))
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Định dạng này chưa hỗ trợ xem trước.");
        ContentDisposition disposition = (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(file.name(), java.nio.charset.StandardCharsets.UTF_8).build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.type()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff").header(HttpHeaders.CACHE_CONTROL, "no-store").body(file.bytes());
    }
    @PatchMapping("/{id}") public ResourceDocumentDTO update(@PathVariable Long id, @RequestBody ResourceHubService.UpdateRequest body) { return service.update(id, body); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void hide(@PathVariable Long id) { service.hide(id); }
    @DeleteMapping("/{id}/permanent")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
    public record ReportRequest(String reason) {}
    @PostMapping("/{id}/report") @ResponseStatus(HttpStatus.CREATED)
    public void report(@PathVariable Long id, @RequestBody ReportRequest request) { service.report(id, request.reason()); }
}
