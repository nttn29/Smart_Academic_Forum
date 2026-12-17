package com.example.demo.resource_hub;

import com.example.demo.auth.Account;
import com.example.demo.subject.SubjectRepository;
import com.example.demo.forum.model.CommentReport;
import com.example.demo.forum.repository.CommentReportRepository;
import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;
import java.io.IOException;
import java.math.*;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResourceHubService {
    private final ResourceDocumentRepository documents;
    private final FileStorageService storage;
    private final ResourcePreviewService previews;
    private final SubjectRepository subjects;
    private final CommentReportRepository reports;
    public ResourceHubService(ResourceDocumentRepository documents, FileStorageService storage, ResourcePreviewService previews, SubjectRepository subjects,
            CommentReportRepository reports) {
        this.documents = documents;
        this.storage = storage;
        this.previews = previews;
        this.subjects = subjects;
        this.reports = reports;
    }
    @Transactional(readOnly = true)
    public List<ResourceDocumentDTO> searchDocuments(String keyword, String subject, String category, int page, int size) {
        return searchDocuments(keyword, subject, category, page, size, false);
    }
    @Transactional(readOnly = true)
    public List<ResourceDocumentDTO> searchDocuments(String keyword, String subject, String category, int page, int size, boolean lecturerOnly) {
        Account actor = Account.current();
        if (page < 0 || size < 1 || size > 50) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        Specification<ResourceDocument> filter = (root, query, builder) -> {
            List<jakarta.persistence.criteria.Predicate> conditions = new ArrayList<>();
            if (!"admin".equals(actor.role())) conditions.add(builder.isFalse(root.get("hidden")));
            if (lecturerOnly) conditions.add(builder.equal(root.get("uploaderRole"), "lecturer"));
            if (keyword != null && !keyword.isBlank()) {
                String pattern = "%" + keyword.trim().toLowerCase(Locale.ROOT)
                        .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                conditions.add(builder.or(
                        builder.like(builder.lower(root.get("title")), pattern, '\\'),
                        builder.like(builder.lower(root.get("subjectCode")), pattern, '\\'),
                        builder.like(builder.lower(root.get("category")), pattern, '\\'),
                        builder.like(builder.lower(root.get("tags")), pattern, '\\')));
            }
            if (subject != null && !subject.isBlank() && !"all".equals(subject)) conditions.add(builder.equal(root.get("subjectCode"), subject));
            if (category != null && !category.isBlank() && !"all".equals(category)) conditions.add(builder.equal(root.get("category"), category));
            return builder.and(conditions.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        return documents.findAll(filter, PageRequest.of(page, size, Sort.by("id").descending())).stream().map(this::view).toList();
    }
    @Transactional(readOnly = true)
    public List<ResourceDocument> findAiCandidates(List<String> terms, Set<String> subjectCodes, boolean lecturerOnly) {
        Account.current();
        Specification<ResourceDocument> filter = (root, query, builder) -> {
            var matches = new ArrayList<jakarta.persistence.criteria.Predicate>();
            if (!subjectCodes.isEmpty()) matches.add(root.get("subjectCode").in(subjectCodes));
            for (String term : terms) {
                String escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                String pattern = "%" + escaped + "%";
                for (String field : List.of("title", "subjectCode", "tags", "description", "fileName")) {
                    matches.add(builder.like(builder.lower(root.get(field)), pattern, '\\'));
                }
            }
            var visible = builder.and(builder.isFalse(root.get("hidden")), builder.isNotNull(root.get("storageKey")),
                    builder.notEqual(root.get("storageKey"), ""));
            if (lecturerOnly) visible = builder.and(visible, builder.equal(root.get("uploaderRole"), "lecturer"));
            return matches.isEmpty() ? visible : builder.and(visible, builder.or(matches.toArray(jakarta.persistence.criteria.Predicate[]::new)));
        };
        return documents.findAll(filter, PageRequest.of(0, 100, Sort.by("id").descending()))
                .getContent();
    }

    private ResourceDocument require(Long id) {
        Account actor = Account.current();
        ResourceDocument document = documents.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (document.storageKey == null || document.hidden && !"admin".equals(actor.role())) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return document;
    }
    @Transactional(readOnly = true)
    public ResourceDocumentDTO detail(Long id) {
        return view(require(id));
    }
    @Transactional
    public ResourceDocumentDTO uploadDocument(MultipartFile file, String title, String subject, String category, List<String> tags, String description) throws IOException {
        Account actor = Account.current();
        String normalizedSubject = com.example.demo.subject.Subject.normalizeCode(subject);
        if (title == null || title.isBlank() || title.length() > 300 || !normalizedSubject.matches(com.example.demo.subject.Subject.CODE_PATTERN)
                || category == null || category.length() > 100 || description != null && description.length() > 2000
                || tags != null && String.join(",", tags).length() > 1000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if (!subjects.existsById(normalizedSubject)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Môn học không tồn tại.");
        var stored = storage.save(Area.RESOURCE, file);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    try { storage.remove(Area.RESOURCE, stored.key()); }
                    catch (IOException error) { org.slf4j.LoggerFactory.getLogger(ResourceHubService.class).warn("Could not clean rolled back resource upload"); }
                }
            }
        });
        ResourceDocument document = new ResourceDocument();
        document.title = title.trim();
        document.subjectCode = normalizedSubject;
        document.category = category;
        document.tags = tags == null ? "" : String.join(",", tags);
        document.description = description;
        document.fileName = stored.originalName();
        document.storageKey = stored.key();
        document.contentType = stored.contentType();
        document.fileSize = stored.size();
        document.sizeMb = BigDecimal.valueOf(stored.size()).divide(BigDecimal.valueOf(1048576), 2, RoundingMode.HALF_UP);
        document.teacher = actor.name();
        document.uploaderCode = actor.code();
        document.uploaderRole = actor.role();
        return view(documents.saveAndFlush(document));
    }
    public record FileResult(byte[] bytes, String type, String name) {}
    @Transactional(readOnly = true)
    public FileResult file(Long id) {
        return storedResourceFile(require(id));
    }
    @Transactional(readOnly = true)
    public FileResult fileForAi(Long id) {
        return storedResourceFile(requireAiDocument(id));
    }
    private FileResult storedResourceFile(ResourceDocument document) {
        return new FileResult(storage.read(Area.RESOURCE, document.storageKey), document.contentType, document.fileName);
    }
    @Transactional(readOnly = true)
    public FileResult preview(Long id) {
        ResourceDocument document = require(id);
        if (List.of("image/png", "image/jpeg").contains(document.contentType)) return file(id);
        return new FileResult(previews.pdf(document.storageKey, document.fileName, document.contentType),
                "application/pdf", document.fileName.replaceFirst("(?i)\\.[^.]+$", "") + ".pdf");
    }
    @Transactional(readOnly = true)
    public List<String> documentPages(Long id) {
        ResourceDocument document = requireAiDocument(id);
        return previews.pages(document.storageKey, document.fileName, document.contentType, 100_000);
    }
    private ResourceDocument requireAiDocument(Long id) {
        ResourceDocument document = require(id);
        if (document.hidden || document.storageKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (document.fileSize != null && document.fileSize > 8L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Tài liệu vượt quá 8 MB để Copilot đọc.");
        }
        return document;
    }
    @Transactional
    public FileResult download(Long id) {
        FileResult result = file(id);
        documents.incrementDownloads(id);
        return result;
    }
    @Transactional(readOnly = true)
    public FileResult legacyFile(String key) {
        return file(documents.findByStorageKey(key).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)).id);
    }
    public record UpdateRequest(String title, String description) {}
    @Transactional
    public ResourceDocumentDTO update(Long id, UpdateRequest request) {
        ResourceDocument document = require(id);
        requireOwner(document);
        if (request.title() == null || request.title().isBlank() || request.title().length() > 300
                || request.description() != null && request.description().length() > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        document.title = request.title().trim();
        document.description = request.description();
        return view(documents.save(document));
    }
    @Transactional
    public void hide(Long id) {
        ResourceDocument document = require(id); requireOwner(document);
        document.hidden = true; documents.save(document);
    }
    @Transactional
    public void delete(Long id) {
        Account.current();
        ResourceDocument document = documents.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        requireOwner(document);

        String key = document.storageKey;
        if (key != null && !key.isBlank() && documents.countByStorageKey(key) == 1) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        storage.remove(Area.RESOURCE, key);
                    } catch (IOException | ResponseStatusException error) {
                        org.slf4j.LoggerFactory.getLogger(ResourceHubService.class)
                                .warn("Could not remove the stored file for deleted resource {}", id, error);
                    }
                }
            });
        }
        documents.delete(document);
    }
    @Transactional
    public void report(Long id, String reason) {
        require(id);
        if (reason == null || reason.isBlank() || reason.length() > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        Account actor = Account.current();
        reports.save(CommentReport.document(id, actor.code(), actor.name(), actor.role(), reason.trim()));
    }
    private void requireOwner(ResourceDocument document) {
        Account actor = Account.current();
        if (!"admin".equals(actor.role()) && !(actor.code().equals(document.uploaderCode) && actor.role().equals(document.uploaderRole))) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    private ResourceDocumentDTO view(ResourceDocument d) {
        ResourceDocumentDTO dto = new ResourceDocumentDTO(d.id.toString(), d.title, d.subjectCode, d.category,
                d.tags == null || d.tags.isBlank() ? List.of() : Arrays.asList(d.tags.split(",")), d.storageKey,
                d.fileSize == null ? d.sizeMb + " MB" : String.format(Locale.ROOT, "%.1f KB", d.fileSize / 1024.0),
                d.teacher, d.createdAt.atOffset(java.time.ZoneOffset.UTC).toString());
        dto.setOriginalFileName(d.fileName);
        dto.setDescription(d.description);
        dto.setHidden(d.hidden);
        dto.setAvailable(d.storageKey != null && !d.storageKey.isBlank());
        Account actor = Account.current();
        dto.setUploaderRole(d.uploaderRole);
        dto.setDownloads(d.downloads);
        dto.setCanManage("admin".equals(actor.role()) || actor.code().equals(d.uploaderCode) && actor.role().equals(d.uploaderRole));
        return dto;
    }
}
