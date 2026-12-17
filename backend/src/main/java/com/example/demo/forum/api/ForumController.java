package com.example.demo.forum.api;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.Comment;
import com.example.demo.forum.model.CommentReport;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.model.VerifiedAnswer;
import com.example.demo.forum.repository.CommentRepository;
import com.example.demo.forum.repository.CommentReportRepository;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.forum.repository.VerifiedAnswerRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping({"/api/posts", "/api/forum/posts", "/api/questions"})
public class ForumController {

    private final com.example.demo.subject.SubjectRepository subjects;
    private final com.example.demo.forum.service.ForumVoteService votes;
    private final PostRepository postRepository;
    private final CommentRepository commentRepository;
    private final VerifiedAnswerRepository verifiedAnswerRepository;
    private final CommentReportRepository commentReportRepository;
    private final com.example.demo.forum.service.ForumNotificationService notifications;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public ForumController(PostRepository postRepository, CommentRepository commentRepository,
                           VerifiedAnswerRepository verifiedAnswerRepository,
                           CommentReportRepository commentReportRepository,
                           com.example.demo.subject.SubjectRepository subjects,
                           com.example.demo.forum.service.ForumVoteService votes) {
        this(postRepository, commentRepository, verifiedAnswerRepository, commentReportRepository, subjects, votes, null, null);
    }

    public ForumController(PostRepository postRepository, CommentRepository commentRepository,
                           VerifiedAnswerRepository verifiedAnswerRepository,
                           CommentReportRepository commentReportRepository,
                           com.example.demo.subject.SubjectRepository subjects,
                           com.example.demo.forum.service.ForumVoteService votes,
                           com.example.demo.forum.service.ForumNotificationService notifications) {
        this(postRepository, commentRepository, verifiedAnswerRepository, commentReportRepository, subjects, votes, notifications, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public ForumController(PostRepository postRepository, CommentRepository commentRepository,
                           VerifiedAnswerRepository verifiedAnswerRepository,
                           CommentReportRepository commentReportRepository,
                           com.example.demo.subject.SubjectRepository subjects,
                           com.example.demo.forum.service.ForumVoteService votes,
                           com.example.demo.forum.service.ForumNotificationService notifications,
                           @org.springframework.beans.factory.annotation.Autowired(required = false) org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.subjects = subjects;
        this.votes = votes;
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.verifiedAnswerRepository = verifiedAnswerRepository;
        this.commentReportRepository = commentReportRepository;
        this.notifications = notifications;
        this.jdbc = jdbc;
    }

    private boolean isLecturerAutoApproveEnabled() {
        if (jdbc == null) return true;
        try {
            Boolean enabled = jdbc.queryForObject("SELECT teacher FROM dbo.admin_preferences WHERE id=1", Boolean.class);
            return enabled == null || enabled;
        } catch (RuntimeException ignored) {
            return true;
        }
    }

    private static boolean isApproved(Post post) {
        return post != null && "approved".equalsIgnoreCase(post.getStatus());
    }

    // 1. API: LẤY DANH SÁCH BÀI VIẾT / CÂU HỎI ĐÃ ĐƯỢC DUYỆT (HỖ TRỢ LỌC MÔN HỌC & TÌM KIẾM)
    @GetMapping
    public ResponseEntity<?> getAllPosts(
            @RequestParam(required = false) String subjectCode,
            @RequestParam(required = false) String type
    ) {
        List<Post> posts;
        if (subjectCode != null && !subjectCode.isBlank()) {
            posts = postRepository.findBySubjectCodeOrderByIsPinnedDescCreatedAtDesc(subjectCode.trim());
        } else if (type != null && !type.isBlank()) {
            posts = postRepository.findByTypeOrderByIsPinnedDescCreatedAtDesc(type.trim());
        } else {
            posts = postRepository.findAllByOrderByIsPinnedDescCreatedAtDesc();
        }

        return ResponseEntity.ok(mapPostsToDto(posts.stream().filter(ForumController::isApproved).toList()));
    }

    // 1b. API: LẤY DANH SÁCH BÀI VIẾT CỦA CHÍNH TÀI KHOẢN HIỆN TẠI (BAO GỒM CHỜ DUYỆT / ĐÃ DUYỆT / TỪ CHỐI)
    @GetMapping("/mine")
    public ResponseEntity<?> getMyPosts() {
        Account account = Account.current();
        List<Post> posts = postRepository.findByAuthorIdOrderByCreatedAtDesc(account.code());
        return ResponseEntity.ok(mapPostsToDto(posts));
    }

    // 2. API: XEM CHI TIẾT 1 BÀI VIẾT KÈM TOÀN BỘ BÌNH LUẬN & ĐÁP ÁN XÁC THỰC
    @GetMapping("/{id}")
    public ResponseEntity<?> getPostDetail(@PathVariable Long id) {
        Optional<Post> postOpt = postRepository.findById(id);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy bài viết!"));
        }

        Post post = postOpt.get();
        if (!isApproved(post)) {
            Account account = Account.optional();
            boolean isAdmin = account != null && "admin".equalsIgnoreCase(account.role());
            boolean isAuthor = account != null && post.getAuthorId() != null && post.getAuthorId().equalsIgnoreCase(account.code());
            if (!isAdmin && !isAuthor) {
                return ResponseEntity.notFound().build();
            }
        }
        return ResponseEntity.ok(mapPostToDto(post, true));
    }

    // 3. API: ĐĂNG CÂU HỎI / BÀI VIẾT MỚI (SINH VIÊN HOẶC GIẢNG VIÊN)
    @PostMapping
    public ResponseEntity<?> createPost(@RequestBody Map<String, Object> req) {
        req = trusted(req);
        try {
            String title = req.get("title") != null ? req.get("title").toString().trim() : "";
            String content = req.get("content") != null ? req.get("content").toString().trim() : "";
            String subjectCode = req.get("subjectCode") != null ? req.get("subjectCode").toString().trim() : "";
            String type = req.get("type") != null ? req.get("type").toString().trim() : "question";

            if (title.isEmpty() || content.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Tiêu đề và nội dung không được để trống!"));
            }

            if (title.length() > 255 || content.length() > 20000 || !subjects.existsById(subjectCode)) return ResponseEntity.badRequest().body(Map.of("message", "Môn học hoặc độ dài bài viết không hợp lệ."));
            Post post = new Post();
            post.setTitle(title);
            post.setContent(content);
            post.setType(type);
            post.setSubjectCode(subjectCode);

            // Thông tin tác giả
            String authorRole = req.get("authorRole") != null ? req.get("authorRole").toString() : "student";
            post.setAuthorId(req.get("authorId") != null ? req.get("authorId").toString() : "");
            post.setAuthorName(req.get("authorName") != null ? req.get("authorName").toString() : "Sinh viên");
            post.setAuthorRole(authorRole);
            post.setAuthorCohort(req.get("authorCohort") != null ? req.get("authorCohort").toString() : "");
            post.setAuthorAvatar(req.get("authorAvatar") != null ? req.get("authorAvatar").toString() : "");

            // Bài đăng của sinh viên phải chờ quản trị viên duyệt; giảng viên tuân theo cài đặt tự duyệt
            if ("admin".equalsIgnoreCase(authorRole)) {
                post.setStatus("approved");
            } else if ("lecturer".equalsIgnoreCase(authorRole)) {
                post.setStatus(isLecturerAutoApproveEnabled() ? "approved" : "pending");
            } else {
                post.setStatus("pending");
            }

            // Tags
            if (req.get("tags") != null) {
                if (req.get("tags") instanceof List<?> tags) {
                    post.setTags(String.join(",", tags.stream().map(String::valueOf).toList()));
                } else {
                    post.setTags(req.get("tags").toString());
                }
            }

            if (req.get("imageUrl") != null) {
                post.setImageUrl(req.get("imageUrl").toString());
            }

            if (req.get("attachedDoc") != null && req.get("attachedDoc") instanceof Map) {
                Map<?, ?> doc = (Map<?, ?>) req.get("attachedDoc");
                if (doc.get("name") != null) post.setFileName(doc.get("name").toString());
                if (doc.get("size") != null) post.setFileSize(doc.get("size").toString());
                if (doc.get("url") != null) post.setFileUrl(doc.get("url").toString());
            } else {
                if (req.get("fileName") != null) post.setFileName(req.get("fileName").toString());
                if (req.get("fileSize") != null) post.setFileSize(req.get("fileSize").toString());
                if (req.get("fileUrl") != null) post.setFileUrl(req.get("fileUrl").toString());
            }

            Post saved = postRepository.save(post);
            if (notifications != null && isApproved(saved)) {
                notifications.notifyLecturerPost(saved);
            }
            return ResponseEntity.status(HttpStatus.CREATED).body(mapPostToDto(saved, false));
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Không thể lưu bài viết vào cơ sở dữ liệu."));
        }
    }

    // 4. API: GỬI BÌNH LUẬN / CÂU TRẢ LỜI CHO BÀI VIẾT
    @PostMapping("/{postId}/comments")
    @Transactional
    public ResponseEntity<?> addComment(@PathVariable Long postId, @RequestBody Map<String, Object> req) {
        req = trusted(req);
        Optional<Post> postOpt = postRepository.findById(postId);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bài viết không tồn tại!"));
        }

        if ("rejected".equalsIgnoreCase(postOpt.get().getStatus())) return ResponseEntity.notFound().build();
        if (!isApproved(postOpt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Bài viết đang chờ quản trị viên duyệt, chưa thể bình luận."));
        }
        String content = req.get("content") != null ? req.get("content").toString().trim() : "";
        String imageUrl = req.get("imageUrl") != null ? req.get("imageUrl").toString().trim() : "";
        if (content.isEmpty() && imageUrl.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Nội dung bình luận hoặc hình ảnh không được rỗng!"));
        }
        if (content.isEmpty() && !imageUrl.isEmpty()) {
            content = "[Hình ảnh đính kèm]";
        }

        Comment comment = new Comment();
        comment.setPostId(postId);
        Comment parentComment = null;
        if (req.get("parentCommentId") != null && !req.get("parentCommentId").toString().trim().isEmpty()) {
            Long parentId;
            try {
                parentId = Long.valueOf(req.get("parentCommentId").toString().trim());
            } catch (NumberFormatException error) {
                return ResponseEntity.badRequest().body(Map.of("message", "parentCommentId không hợp lệ."));
            }
            Optional<Comment> parent = commentRepository.findById(parentId);
            if (parent.isEmpty() || !postId.equals(parent.get().getPostId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Bình luận cha không thuộc bài viết này."));
            }
            parentComment = parent.get();
            comment.setParentCommentId(parentId);
        }
        comment.setContent(content);
        comment.setAuthorId(req.get("authorId") != null ? req.get("authorId").toString() : "");
        comment.setAuthorName(req.get("authorName") != null ? req.get("authorName").toString() : "Thành viên");
        comment.setAuthorRole(req.get("authorRole") != null ? req.get("authorRole").toString() : "student");
        comment.setAuthorAvatar(req.get("authorAvatar") != null ? req.get("authorAvatar").toString() : "");
        if (!imageUrl.isEmpty()) {
            comment.setImageUrl(imageUrl);
        }

        Comment savedComment = commentRepository.save(comment);

        // Tăng đếm số lượng bình luận trên Post
        Post post = postOpt.get();
        post.setCommentsCount((post.getCommentsCount() == null ? 0 : post.getCommentsCount()) + 1);
        postRepository.save(post);

        if (notifications != null) {
            notifications.notifyComment(post, savedComment, parentComment, Account.current());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(savedComment);
    }

    // 5. API: THẢ UPVOTE (ĐÁNH GIÁ HỮU ÍCH)
    @PostMapping("/{id}/upvote")
    public ResponseEntity<?> upvotePost(@PathVariable Long id) {
        int count = votes.set("post", id, true);
        return ResponseEntity.ok(Map.of("id", id, "upvotes", count, "isUpvoted", true));
    }

    // 5a. API: BỎ UPVOTE / BỎ THÍCH BÀI VIẾT
    @PostMapping({"/{id}/unlike", "/{id}/downvote"})
    public ResponseEntity<?> unlikePost(@PathVariable Long id) {
        int count = votes.set("post", id, false);
        return ResponseEntity.ok(Map.of("id", id, "upvotes", count, "isUpvoted", false));
    }

    // 5b. API: LIKE / THÍCH BÌNH LUẬN (COMMENT)
    @PostMapping({"/{postId}/comments/{commentId}/like", "/comments/{commentId}/like"})
    public ResponseEntity<?> likeComment(@PathVariable(required = false) Long postId, @PathVariable Long commentId) {
        return changeCommentLikes(postId, commentId, 1);
    }

    // 5c. API: UNLIKE / BỎ THÍCH BÌNH LUẬN
    @PostMapping({"/{postId}/comments/{commentId}/unlike", "/comments/{commentId}/unlike"})
    public ResponseEntity<?> unlikeComment(@PathVariable(required = false) Long postId, @PathVariable Long commentId) {
        return changeCommentLikes(postId, commentId, -1);
    }

    private ResponseEntity<?> changeCommentLikes(Long postId, Long commentId, int change) {
        Optional<Comment> commentOpt = commentRepository.findById(commentId);
        if (commentOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bình luận không tồn tại!"));
        }
        Comment comment = commentOpt.get();
        if (postId != null && !postId.equals(comment.getPostId())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Bình luận không thuộc bài viết này."));
        }
        int newLikes = votes.set("comment", commentId, change > 0);
        return ResponseEntity.ok(Map.of("commentId", commentId, "upvotesCount", newLikes, "likes", newLikes, "isLiked", change > 0));
    }

    // 5d. API: BÁO CÁO BÌNH LUẬN (REPORT COMMENT)
    @PostMapping({"/{postId}/comments/{commentId}/report", "/comments/{commentId}/report"})
    public ResponseEntity<?> reportComment(
            @PathVariable(required = false) Long postId,
            @PathVariable Long commentId,
            @RequestBody(required = false) Map<String, Object> req
    ) {
        Optional<Comment> comment = commentRepository.findById(commentId);
        if (comment.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bình luận không tồn tại!"));
        }
        Long actualPostId = comment.get().getPostId();
        if (postId != null && !postId.equals(actualPostId)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Bình luận không thuộc bài viết này."));
        }

        req = trusted(req);
        commentReportRepository.save(new CommentReport(
                commentId, actualPostId,
                requestValue(req, "reporterId", ""),
                requestValue(req, "reporterName", "Người dùng"),
                requestValue(req, "reporterRole", "student"),
                requestValue(req, "reason", "Nội dung không phù hợp")));

        return ResponseEntity.ok(Map.of("success", true, "message", "Báo cáo bình luận đã được ghi nhận!"));
    }

    private static Map<String, Object> trusted(Map<String, Object> request) {
        Account account = Account.current();
        Map<String, Object> result = new LinkedHashMap<>();
        if (request != null) result.putAll(request);
        result.put("authorId", account.code());
        result.put("authorName", account.name());
        result.put("authorRole", account.role());
        result.put("authorAvatar", account.avatar() == null ? "" : account.avatar());
        result.put("authorCohort", account.faculty() == null ? "" : account.faculty());
        result.put("lecturerCode", account.code());
        result.put("lecturerName", account.name());
        result.put("reporterId", account.code());
        result.put("reporterName", account.name());
        result.put("reporterRole", account.role());
        return result;
    }

    @PostMapping("/{postId}/report")
    public ResponseEntity<?> reportPost(@PathVariable Long postId, @RequestBody Map<String, Object> request) {
        if (!postRepository.existsById(postId)) return ResponseEntity.notFound().build();
        Account account = Account.current();
        String reason = requestValue(request, "reason", "");
        if (reason.isBlank() || reason.length() > 2000) return ResponseEntity.badRequest().build();
        commentReportRepository.save(new CommentReport(null, postId, account.code(), account.name(), account.role(), reason));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("success", true));
    }

    private static String requestValue(Map<String, Object> request, String key, String fallback) {
        if (request == null || request.get(key) == null) return fallback;
        String value = request.get(key).toString().trim();
        return value.isEmpty() ? fallback : value;
    }

    // 6. ⭐ API ĐẶC QUYỀN GIẢNG VIÊN: DUYỆT CÂU HỎI ĐỂ ĐƯA LÊN BẢNG TIN CHO MỌI NGƯỜI
    @RequestMapping(value = "/{id}/approve", method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<?> approvePost(@PathVariable Long id) {
        Optional<Post> postOpt = postRepository.findById(id);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy câu hỏi!"));
        }

        Post post = postOpt.get();
        if ("rejected".equals(post.getStatus()) && !"admin".equals(Account.current().role())) {
            return ResponseEntity.notFound().build();
        }
        post.setStatus("approved");
        post.setUpdatedAt(LocalDateTime.now());
        Post saved = postRepository.save(post);

        return ResponseEntity.ok(mapPostToDto(saved, true));
    }

    // 7. ⭐ API ĐẶC QUYỀN GIẢNG VIÊN: XÁC THỰC ĐÁP ÁN CHUẨN (VERIFIED ANSWER - FR07)
    @PostMapping("/{postId}/verify")
    @Transactional
    public ResponseEntity<?> verifyAnswer(@PathVariable Long postId, @RequestBody Map<String, Object> req) {
        req = trusted(req);
        Optional<Post> postOpt = postRepository.findById(postId);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bài viết không tồn tại!"));
        }
        if ("rejected".equalsIgnoreCase(postOpt.get().getStatus())) return ResponseEntity.notFound().build();
        if (!isApproved(postOpt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Bài viết chưa được quản trị viên duyệt, chưa thể xác thực."));
        }

        String lecturerCode = req.get("lecturerCode") != null ? req.get("lecturerCode").toString() : "";
        String lecturerName = req.get("lecturerName") != null ? req.get("lecturerName").toString() : "Giảng viên";
        String summary = req.get("summary") != null ? req.get("summary").toString() : "";
        String steps = req.get("solutionSteps") != null ? req.get("solutionSteps").toString() : "";

        Long commentId = null;
        if (req.get("commentId") != null) {
            String rawCommentId = req.get("commentId").toString();
            try {
                commentId = Long.valueOf(rawCommentId);
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body(Map.of("message", "commentId không hợp lệ."));
            }
            Optional<Comment> comment = commentRepository.findById(commentId);
            if (comment.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bình luận không tồn tại!"));
            }
            if (!postId.equals(comment.get().getPostId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Bình luận không thuộc bài viết này."));
            }
            Comment selected = comment.get();
            selected.setIsVerifiedChoice(true);
            selected.setVerifiedBy(lecturerName);
            commentRepository.save(selected);
            if (summary.isEmpty() && selected.getContent() != null && !selected.getContent().isEmpty()) {
                summary = selected.getContent();
            }
        }

        if (summary.isEmpty()) {
            summary = "Phân tích học thuật chuẩn xác từ giảng viên.";
        }

        // Kiểm tra hoặc tạo mới bản ghi xác thực
        saveVerifiedAnswer(postId, commentId, lecturerCode, lecturerName, summary, steps, true);

        // Đánh dấu bài viết đã có Verified Answer
        Post post = postOpt.get();
        post.setHasVerifiedAnswer(true);
        postRepository.save(post);

        return ResponseEntity.ok(mapPostToDto(post, true));
    }

    // 7b. ⭐ API GIẢNG VIÊN XÁC NHẬN CÂU TRẢ LỜI ĐÚNG TRỰC TIẾP TRÊN CMT
    @PostMapping({"/{postId}/comments/{commentId}/verify", "/comments/{commentId}/verify"})
    @Transactional
    public ResponseEntity<?> verifyCommentDirect(
            @PathVariable(required = false) Long postId,
            @PathVariable Long commentId,
            @RequestBody(required = false) Map<String, Object> req
    ) {
        Optional<Comment> commentOpt = commentRepository.findById(commentId);
        if (commentOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bình luận không tồn tại!"));
        }
        Comment comment = commentOpt.get();
        Long actualPostId = comment.getPostId();
        if (postId != null && !postId.equals(actualPostId)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Bình luận không thuộc bài viết này."));
        }
        Optional<Post> postOpt = postRepository.findById(actualPostId);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bài viết không tồn tại!"));
        }
        if ("rejected".equalsIgnoreCase(postOpt.get().getStatus())) return ResponseEntity.notFound().build();
        if (!isApproved(postOpt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Bài viết chưa được quản trị viên duyệt, chưa thể xác thực."));
        }

        req = trusted(req);
        String lecturerCode = (req != null && req.get("lecturerCode") != null) ? req.get("lecturerCode").toString() : "";
        String lecturerName = (req != null && req.get("lecturerName") != null) ? req.get("lecturerName").toString() : "Giảng viên";

        // Toggle hoặc set giá trị
        boolean newStatus = !Boolean.TRUE.equals(comment.getIsVerifiedChoice());
        if (req != null && req.get("verified") != null) {
            newStatus = Boolean.parseBoolean(req.get("verified").toString());
        }
        comment.setIsVerifiedChoice(newStatus);
        comment.setVerifiedBy(newStatus ? lecturerName : null);
        commentRepository.save(comment);

        Post post = postOpt.get();

        if (newStatus) {
            saveVerifiedAnswer(
                    actualPostId,
                    commentId,
                    lecturerCode,
                    lecturerName,
                    comment.getContent() != null ? comment.getContent() : "Phân tích học thuật chuẩn xác từ giảng viên.",
                    null,
                    false);
            post.setHasVerifiedAnswer(true);
        } else {
            // Kiểm tra xem còn comment nào khác được verified không
            List<Comment> remainingVerified = commentRepository.findByPostIdOrderByCreatedAtAsc(actualPostId)
                    .stream().filter(c -> Boolean.TRUE.equals(c.getIsVerifiedChoice())).toList();
            if (remainingVerified.isEmpty()) {
                post.setHasVerifiedAnswer(false);
                verifiedAnswerRepository.findByPostId(actualPostId).ifPresent(va -> verifiedAnswerRepository.delete(va));
            } else {
                post.setHasVerifiedAnswer(true);
                verifiedAnswerRepository.findByPostId(actualPostId).ifPresent(va -> {
                    if (commentId.equals(va.getCommentId())) {
                        Comment replacement = remainingVerified.getFirst();
                        String replacementLecturer = replacement.getVerifiedBy() == null ? lecturerName : replacement.getVerifiedBy();
                        saveVerifiedAnswer(
                                actualPostId,
                                replacement.getId(),
                                lecturerCode,
                                replacementLecturer,
                                replacement.getContent(),
                                null,
                                true);
                    }
                });
            }
        }
        postRepository.save(post);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "commentId", comment.getId(),
                "isVerified", newStatus,
                "post", mapPostToDto(post, true)
        ));
    }

    private void saveVerifiedAnswer(Long postId, Long commentId, String lecturerCode, String lecturerName,
            String summary, String solutionSteps, boolean updateSolutionSteps) {
        VerifiedAnswer va = verifiedAnswerRepository.findByPostId(postId).orElse(new VerifiedAnswer());
        va.setPostId(postId);
        va.setCommentId(commentId);
        va.setVerifiedByLecturerCode(lecturerCode);
        va.setLecturerName(lecturerName);
        va.setBadgeText("Đáp án được bảo chứng bởi " + lecturerName + " (Khoa Đào tạo Quốc tế CMU)");
        va.setSummary(summary);
        if (updateSolutionSteps) {
            va.setSolutionSteps(solutionSteps);
        }
        va.setVerifiedAt(LocalDateTime.now());
        verifiedAnswerRepository.save(va);
    }

    // 8. ⭐ API: LẤY TẤT CẢ CÂU TRẢ LỜI CỦA SINH VIÊN CẦN GIẢNG VIÊN XÁC MINH (VERIFICATION PAGE)
    @GetMapping("/verifications")
    public ResponseEntity<?> getVerifications() {
        List<Comment> allComments = commentRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (Comment c : allComments) {
            // Chỉ lấy câu trả lời của sinh viên trên bài đăng
            if ("student".equalsIgnoreCase(c.getAuthorRole())) {
                Optional<Post> postOpt = postRepository.findById(c.getPostId());
                if (postOpt.isPresent() && isApproved(postOpt.get())) {
                    Post p = postOpt.get();
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", c.getId());
                    item.put("commentId", c.getId());
                    item.put("postId", p.getId());
                    item.put("question", p.getTitle());
                    item.put("subject", p.getSubjectCode() != null ? p.getSubjectCode() : "");
                    item.put("author", c.getAuthorName());
                    item.put("authorAvatar", c.getAuthorAvatar());
                    item.put("answer", c.getContent());
                    item.put("imageUrl", c.getImageUrl());
                    item.put("time", c.getCreatedAt() != null ? c.getCreatedAt().toString() : "Vừa xong");
                    item.put("isVerified", Boolean.TRUE.equals(c.getIsVerifiedChoice()));
                    result.add(item);
                }
            }
        }
        return ResponseEntity.ok(result);
    }

    private Map<Long, String> currentPostAvatars(List<Post> posts) {
        List<Long> ids = posts.stream().map(Post::getId).filter(java.util.Objects::nonNull).toList();
        Map<Long, String> avatars = new LinkedHashMap<>();
        for (int start = 0; start < ids.size(); start += 500) {
            for (PostRepository.CurrentAvatar avatar :
                    postRepository.findCurrentAvatars(ids.subList(start, Math.min(start + 500, ids.size())))) {
                if (avatar.getAvatarUrl() != null && !avatar.getAvatarUrl().isBlank()) {
                    avatars.put(avatar.getPostId(), avatar.getAvatarUrl());
                }
            }
        }
        return avatars;
    }

    private List<Map<String, Object>> mapPostsToDto(List<Post> posts) {
        Map<Long, String> avatars = currentPostAvatars(posts);
        return posts.stream().map(post -> mapPostToDto(post, true, avatars)).toList();
    }

    private Map<String, Object> mapPostToDto(Post p, boolean includeComments) {
        return mapPostToDto(p, includeComments, currentPostAvatars(List.of(p)));
    }

    private Map<String, Object> mapPostToDto(Post p, boolean includeComments, Map<Long, String> avatars) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", p.getId());
        map.put("type", p.getType());
        map.put("title", p.getTitle());
        map.put("content", p.getContent());
        map.put("subjectCode", p.getSubjectCode());
        map.put("status", p.getStatus() != null ? p.getStatus() : "approved");
        map.put("commentsCount", p.getCommentsCount() != null ? p.getCommentsCount() : 0);
        map.put("imageUrl", p.getImageUrl());
        if (p.getFileName() != null && !p.getFileName().isBlank()) {
            Map<String, Object> doc = new LinkedHashMap<>();
            doc.put("name", p.getFileName());
            doc.put("size", p.getFileSize() != null ? p.getFileSize() : "1.2 MB");
            doc.put("url", p.getFileUrl() != null ? p.getFileUrl() : "");
            map.put("attachedDoc", doc);
        } else {
            map.put("attachedDoc", null);
        }
        map.put("createdAt", p.getCreatedAt() == null ? "" : p.getCreatedAt().toString());

        // Tags
        List<String> tagList = new ArrayList<>();
        if (p.getTags() != null && !p.getTags().isBlank()) {
            tagList = Arrays.asList(p.getTags().split(","));
        }
        map.put("tags", tagList);

        // Author
        Map<String, Object> author = new LinkedHashMap<>();
        author.put("id", p.getAuthorId());
        author.put("name", p.getAuthorName());
        author.put("role", p.getAuthorRole());
        author.put("cohort", p.getAuthorCohort());
        author.put("avatar", avatars.getOrDefault(p.getId(), p.getAuthorAvatar()));
        map.put("author", author);

        // Stats
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("upvotes", p.getUpvotesCount() == null ? 0 : p.getUpvotesCount());
        stats.put("comments", p.getCommentsCount() == null ? 0 : p.getCommentsCount());
        stats.put("shares", p.getSharesCount() == null ? 0 : p.getSharesCount());
        stats.put("isUpvoted", votes.liked("post", p.getId()));
        map.put("stats", stats);

        // Verified Answer
        Optional<VerifiedAnswer> vaOpt = verifiedAnswerRepository.findByPostId(p.getId());
        if (vaOpt.isPresent()) {
            VerifiedAnswer va = vaOpt.get();
            Map<String, Object> vMap = new LinkedHashMap<>();
            vMap.put("isVerified", true);
            vMap.put("verifiedBy", va.getLecturerName());
            vMap.put("badgeText", va.getBadgeText());
            vMap.put("summary", va.getSummary());
            vMap.put("solutionSteps", va.getSolutionSteps() != null ? Arrays.asList(va.getSolutionSteps().split("\n")) : List.of());
            vMap.put("verifiedDate", va.getVerifiedAt() == null ? "" : va.getVerifiedAt().toString());
            map.put("verifiedAnswer", vMap);
        } else {
            map.put("verifiedAnswer", null);
        }

        // Comments
        if (includeComments) {
            List<Comment> comments = commentRepository.findByPostIdOrderByCreatedAtAsc(p.getId());
            List<Map<String, Object>> commentDtos = new ArrayList<>();
            for (Comment c : comments) {
                Map<String, Object> cMap = new LinkedHashMap<>();
                cMap.put("id", c.getId());
                cMap.put("parentCommentId", c.getParentCommentId());
                cMap.put("author", c.getAuthorName());
                cMap.put("authorName", c.getAuthorName());
                cMap.put("avatar", c.getAuthorAvatar() != null ? c.getAuthorAvatar() : "");
                cMap.put("authorAvatar", c.getAuthorAvatar());
                cMap.put("role", c.getAuthorRole());
                cMap.put("authorRole", c.getAuthorRole());
                cMap.put("content", c.getContent());
                cMap.put("imageUrl", c.getImageUrl());
                cMap.put("upvotesCount", c.getUpvotesCount() != null ? c.getUpvotesCount() : 0);
                cMap.put("isLiked", votes.liked("comment", c.getId()));
                cMap.put("likes", c.getUpvotesCount() != null ? c.getUpvotesCount() : 0);
                cMap.put("isVerifiedChoice", Boolean.TRUE.equals(c.getIsVerifiedChoice()));
                cMap.put("isVerified", Boolean.TRUE.equals(c.getIsVerifiedChoice()));
                cMap.put("verifiedBy", c.getVerifiedBy());
                String createdAtIso = c.getCreatedAt() == null ? "" : c.getCreatedAt().toString();
                cMap.put("time", createdAtIso);
                cMap.put("createdAt", createdAtIso);
                commentDtos.add(cMap);
            }
            map.put("comments", commentDtos);
        } else {
            map.put("comments", List.of());
        }

        return map;
    }
}
