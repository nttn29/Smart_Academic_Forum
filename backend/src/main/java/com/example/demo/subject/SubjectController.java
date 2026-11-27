package com.example.demo.subject;

import com.example.demo.auth.Account;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/subjects")
public class SubjectController {
    private final SubjectRepository subjects;
    private final PostRepository posts;
    private final ResourceDocumentRepository documents;

    public SubjectController(SubjectRepository subjects, PostRepository posts, ResourceDocumentRepository documents) {
        this.subjects = subjects;
        this.posts = posts;
        this.documents = documents;
    }

    @GetMapping public List<Subject> list() { return subjects.findAll(org.springframework.data.domain.Sort.by("code")); }
    public record SubjectRequest(String code, String title, String teacher) {}

    @PostMapping public Subject save(@RequestBody SubjectRequest request) {
        if (!"admin".equals(Account.current().role())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        String code = Subject.normalizeCode(request.code());
        if (!code.matches(Subject.CODE_PATTERN) || request.title() == null || request.title().isBlank()
                || request.title().length() > 200 || request.teacher() != null && request.teacher().length() > 150) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã môn học hoặc thông tin môn học không hợp lệ.");
        }
        Subject subject = subjects.findById(code).orElse(new Subject());
        subject.code = code; subject.title = request.title().trim(); subject.teacher = request.teacher() == null ? "" : request.teacher().trim();
        return subjects.save(subject);
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String code) {
        if (!"admin".equals(Account.current().role())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        Subject subject = subjects.findById(code)
                .or(() -> subjects.findById(Subject.normalizeCode(code)))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy môn học."));
        if (posts.existsBySubjectCode(subject.code) || documents.existsBySubjectCode(subject.code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể xóa môn học đang có bài viết hoặc tài liệu liên kết.");
        }
        try {
            subjects.delete(subject);
        } catch (DataIntegrityViolationException error) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể xóa môn học đang được sử dụng.");
        }
    }
}
