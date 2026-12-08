package com.example.demo.student.ocr.api;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.model.VerifiedAnswer;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.forum.repository.VerifiedAnswerRepository;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import com.example.demo.student.ocr.model.OcrScan;
import com.example.demo.student.ocr.repository.OcrScanRepository;
import com.example.demo.subject.Subject;
import com.example.demo.subject.SubjectRepository;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import javax.imageio.ImageIO;

import com.sun.jna.Platform;
import net.sourceforge.tess4j.Tesseract;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping({"/api/student/ocr", "/api/ocr"})
public class StudentOcrController {

    private static final Logger log = LoggerFactory.getLogger(StudentOcrController.class);
    private static final long MAX_IMAGE_BYTES = 8L * 1024 * 1024;
    private static final long MAX_IMAGE_PIXELS = 40_000_000L;
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
    private static final Pattern TOKEN_SPLIT = Pattern.compile("[\\s,;:.?!()\"'/\\\\\\[\\]{}<>+=|*`~^]+");

    private final OcrScanRepository ocrScanRepository;
    private final PostRepository postRepository;
    private final VerifiedAnswerRepository verifiedAnswerRepository;
    private final ResourceDocumentRepository resourceDocumentRepository;
    private final SubjectRepository subjectRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${student.ocr.tessdata-path:./tessdata}")
    private String tessdataPath = "./tessdata";

    @Value("${student.ocr.language:vie+eng}")
    private String language = "vie+eng";

    public StudentOcrController(OcrScanRepository ocrScanRepository) {
        this(ocrScanRepository, null, null, null, null);
    }

    @Autowired
    public StudentOcrController(
            OcrScanRepository ocrScanRepository,
            @Autowired(required = false) PostRepository postRepository,
            @Autowired(required = false) VerifiedAnswerRepository verifiedAnswerRepository,
            @Autowired(required = false) ResourceDocumentRepository resourceDocumentRepository,
            @Autowired(required = false) SubjectRepository subjectRepository) {
        this.ocrScanRepository = ocrScanRepository;
        this.postRepository = postRepository;
        this.verifiedAnswerRepository = verifiedAnswerRepository;
        this.resourceDocumentRepository = resourceDocumentRepository;
        this.subjectRepository = subjectRepository;
    }

    @PostMapping(path = {"", "/", "/scan", "/extract"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> scanImage(
            @RequestParam(name = "image", required = false) MultipartFile image,
            @RequestParam(name = "file", required = false) MultipartFile file) {

        Account account = Account.optional();
        String safeUserCode = (account != null && ("student".equals(account.role()) || "lecturer".equals(account.role())))
                ? account.code()
                : null;

        MultipartFile upload = image != null ? image : file;
        if (upload == null || upload.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng chọn ảnh cần quét."));
        }
        if (upload.getSize() > MAX_IMAGE_BYTES) {
            return ResponseEntity.badRequest().body(Map.of("error", "Ảnh phải có dung lượng tối đa 8 MB."));
        }
        String contentType = upload.getContentType();
        if (contentType != null && !contentType.startsWith("image/")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Chỉ hỗ trợ tệp định dạng hình ảnh (PNG, JPEG, WEBP)."));
        }

        String rawFileName = upload.getOriginalFilename() == null || upload.getOriginalFilename().isBlank()
                ? "exercise.png"
                : upload.getOriginalFilename().trim();
        String fileName = clamp(rawFileName, 240);

        byte[] imageBytes;
        try {
            imageBytes = upload.getBytes();
        } catch (IOException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Không thể đọc dữ liệu tệp ảnh tải lên."));
        }

        BufferedImage bufferedImage;
        try (InputStream imageStream = new ByteArrayInputStream(imageBytes)) {
            bufferedImage = ImageIO.read(imageStream);
        } catch (IOException imageError) {
            return ResponseEntity.badRequest().body(Map.of("error", "Không thể đọc tệp ảnh đã tải lên."));
        }

        if (bufferedImage == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Không đọc được định dạng ảnh này. Vui lòng thử ảnh PNG hoặc JPEG rõ nét."
            ));
        }
        if ((long) bufferedImage.getWidth() * bufferedImage.getHeight() > MAX_IMAGE_PIXELS) {
            return ResponseEntity.badRequest().body(Map.of("error", "Ảnh có độ phân giải quá lớn (tối đa 40 MP)."));
        }

        String extractedText = "";
        boolean recognized = false;
        String warning = null;
        File temporaryImage = null;

        try {
            File tessdata = resolveTessdataDirectory();
            if (!tessdata.exists() || !tessdata.isDirectory()) {
                warning = "Thư mục dữ liệu nhận dạng chữ (tessdata) chưa sẵn sàng trên máy chủ.";
                log.warn("OCR tessdata directory not found: {}", tessdata.getAbsolutePath());
            } else {
                String activeLanguage = resolveAvailableLanguage(tessdata, language);
                BufferedImage processedImage = preprocessImageForOcr(bufferedImage);

                temporaryImage = File.createTempFile("student-ocr-", ".png");
                ImageIO.write(processedImage, "png", temporaryImage);

                String rawRecognized = recognizeImage(temporaryImage, tessdata, activeLanguage);
                String cleaned = cleanRecognizedText(rawRecognized);
                if (!cleaned.isBlank()) {
                    extractedText = cleaned;
                    recognized = true;
                } else {
                    warning = "Không nhận dạng được chữ rõ ràng trong ảnh. Bạn có thể chọn ảnh sắc nét hơn hoặc nhập nội dung trực tiếp vào ô bên cạnh.";
                }
            }
        } catch (Exception | LinkageError ocrError) {
            log.warn("Tesseract OCR execution failed for file '{}': {}", fileName, ocrError.getMessage(), ocrError);
            warning = "Không thể tự động trích xuất văn bản từ ảnh này. Bạn vẫn có thể nhập hoặc dán đề bài vào ô văn bản để tìm kiếm.";
        } finally {
            if (temporaryImage != null) {
                try {
                    Files.deleteIfExists(temporaryImage.toPath());
                } catch (IOException ignored) {
                    temporaryImage.deleteOnExit();
                }
            }
        }

        String detectedSubject = recognized ? detectSubjectCode(extractedText) : "";
        List<String> keywordsList = recognized ? extractKeywordsList(extractedText) : List.of();
        String keywordsStr = clamp(String.join(", ", keywordsList), 250);

        List<Map<String, Object>> matchedResults = List.of();
        List<Map<String, Object>> relatedDocuments = List.of();
        if (recognized) {
            try {
                matchedResults = findMatchingPosts(extractedText, detectedSubject);
            } catch (Exception matchError) {
                log.warn("OCR post matching failed: {}", matchError.getMessage());
            }
            try {
                relatedDocuments = findRelatedDocuments(extractedText, detectedSubject);
            } catch (Exception docError) {
                log.warn("OCR document matching failed: {}", docError.getMessage());
            }
        }

        String searchResultsJson = "{}";
        try {
            Map<String, Object> searchBundle = Map.of(
                    "matchedResults", matchedResults,
                    "relatedDocuments", relatedDocuments
            );
            searchResultsJson = objectMapper.writeValueAsString(searchBundle);
        } catch (Exception jsonError) {
            log.warn("Could not serialize OCR search bundle: {}", jsonError.getMessage());
        }

        String thumbnailDataUrl = createThumbnailDataUrl(bufferedImage);
        String title = clamp(generateTitleFromText(extractedText, fileName), 240);
        double confidence = recognized ? calculateConfidence(extractedText) : 0.0;

        OcrScan saved = null;
        if (safeUserCode != null) {
            saved = persistScanSafely(
                    safeUserCode,
                    fileName,
                    upload.getSize(),
                    thumbnailDataUrl,
                    extractedText,
                    detectedSubject,
                    confidence,
                    title,
                    matchedResults.size(),
                    keywordsStr,
                    searchResultsJson
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", saved == null ? null : saved.getId());
        response.put("scanId", saved == null ? null : saved.getId());
        response.put("studentId", safeUserCode);
        response.put("recognized", recognized);
        response.put("warning", warning);
        response.put("text", extractedText);
        response.put("extractedText", extractedText);
        response.put("correctedText", extractedText);
        response.put("confidenceScore", confidence);
        response.put("detectedSubjectCode", detectedSubject);
        response.put("keywords", keywordsList);
        response.put("title", title);
        response.put("imageUrl", thumbnailDataUrl);
        response.put("matchedResults", matchedResults);
        response.put("relatedDocuments", relatedDocuments);
        response.put("matchedPostsCount", matchedResults.size());
        response.put("relatedDocumentsCount", relatedDocuments.size());
        response.put("createdAt", saved == null || saved.getCreatedAt() == null
                ? LocalDateTime.now().toString()
                : saved.getCreatedAt().toString());

        return ResponseEntity.ok(response);
    }

    private OcrScan persistScanSafely(
            String userCode,
            String fileName,
            long fileSize,
            String thumbnailDataUrl,
            String extractedText,
            String detectedSubject,
            double confidence,
            String title,
            int matchedCount,
            String keywordsStr,
            String searchResultsJson) {
        try {
            return ocrScanRepository.save(buildScanEntity(
                    userCode, fileName, fileSize, thumbnailDataUrl, extractedText,
                    detectedSubject, confidence, title, matchedCount, keywordsStr, searchResultsJson
            ));
        } catch (Exception primaryError) {
            log.warn("Primary OCR history save failed (retrying compact payload): {}", primaryError.getMessage());
            try {
                return ocrScanRepository.save(buildScanEntity(
                        userCode, fileName, fileSize, "", clamp(extractedText, 240),
                        clamp(detectedSubject, 45), confidence, clamp(title, 200), matchedCount,
                        clamp(keywordsStr, 200), "{}"
                ));
            } catch (Exception fallbackError) {
                log.error("Could not persist OCR scan history; returning OCR result without DB record: {}", fallbackError.getMessage());
                return null;
            }
        }
    }

    private OcrScan buildScanEntity(
            String userCode,
            String fileName,
            long fileSize,
            String imageUrl,
            String extractedText,
            String detectedSubject,
            double confidence,
            String title,
            int matchedCount,
            String keywordsStr,
            String searchResultsJson) {
        OcrScan scan = new OcrScan();
        scan.setStudentId(userCode);
        scan.setFileName(fileName);
        scan.setFileSize(fileSize);
        scan.setImageUrl(imageUrl);
        scan.setExtractedText(extractedText);
        scan.setCorrectedText(extractedText);
        scan.setDetectedSubjectCode(detectedSubject);
        scan.setConfidenceScore(confidence);
        scan.setTitle(title);
        scan.setMatchedPostsCount(matchedCount);
        scan.setKeywords(keywordsStr);
        scan.setSearchResultsJson(searchResultsJson);
        scan.setIsDeleted(false);
        scan.setIsFavorite(false);
        return scan;
    }

    private String createThumbnailDataUrl(BufferedImage source) {
        try {
            int srcW = Math.max(1, source.getWidth());
            int srcH = Math.max(1, source.getHeight());
            int maxDim = 420;
            double scale = Math.min(1.0, (double) maxDim / Math.max(srcW, srcH));
            int dstW = Math.max(1, (int) Math.round(srcW * scale));
            int dstH = Math.max(1, (int) Math.round(srcH * scale));

            BufferedImage thumb = new BufferedImage(dstW, dstH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = thumb.createGraphics();
            try {
                g.setColor(Color.WHITE);
                g.fillRect(0, 0, dstW, dstH);
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.drawImage(source, 0, 0, dstW, dstH, null);
            } finally {
                g.dispose();
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(thumb, "jpg", out);
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (Exception e) {
            return "";
        }
    }

    @PostMapping(path = "/search", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> searchSimilarQuestions(@RequestBody Map<String, Object> payload) {
        String query = payload.get("query") != null ? payload.get("query").toString().trim() : "";
        if (query.isBlank() && payload.get("extractedText") != null) {
            query = payload.get("extractedText").toString().trim();
        }
        if (query.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Nội dung tìm kiếm không được để trống."));
        }

        String detectedSubject = detectSubjectCode(query);
        List<String> keywordsList = extractKeywordsList(query);
        List<Map<String, Object>> matchedResults = findMatchingPosts(query, detectedSubject);
        List<Map<String, Object>> relatedDocuments = findRelatedDocuments(query, detectedSubject);

        if (payload.get("scanId") != null) {
            try {
                Long scanId = Long.valueOf(payload.get("scanId").toString());
                Account account = Account.optional();
                boolean isMember = account != null && ("student".equals(account.role()) || "lecturer".equals(account.role()));
                Optional<OcrScan> scanOpt = isMember
                        ? ocrScanRepository.findByIdAndStudentId(scanId, account.code())
                        : Optional.empty();
                if (scanOpt.isPresent()) {
                    OcrScan scan = scanOpt.get();
                    scan.setCorrectedText(query);
                    scan.setDetectedSubjectCode(detectedSubject);
                    scan.setKeywords(clamp(String.join(", ", keywordsList), 250));
                    Map<String, Object> searchBundle = Map.of(
                            "matchedResults", matchedResults,
                            "relatedDocuments", relatedDocuments
                    );
                    scan.setSearchResultsJson(objectMapper.writeValueAsString(searchBundle));
                    scan.setMatchedPostsCount(matchedResults.size());
                    scan.setUpdatedAt(LocalDateTime.now());
                    ocrScanRepository.save(scan);
                }
            } catch (Exception ignored) {
                log.debug("Could not persist updated OCR search for scanId={}", payload.get("scanId"));
            }
        }

        return ResponseEntity.ok(Map.of(
                "query", query,
                "detectedSubjectCode", detectedSubject,
                "keywords", keywordsList,
                "matchedResults", matchedResults,
                "relatedDocuments", relatedDocuments,
                "matchedCount", matchedResults.size(),
                "relatedDocumentsCount", relatedDocuments.size()
        ));
    }

    @GetMapping(path = {"/history", "/scans"}, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<List<Map<String, Object>>> getHistory(
            @RequestParam(value = "studentId", required = false) String studentId) {
        String safeUserCode = authenticatedUserCode();

        List<OcrScan> scanList = ocrScanRepository
                .findTop10ByStudentIdAndIsDeletedFalseOrderByIsFavoriteDescCreatedAtDesc(safeUserCode);

        List<Map<String, Object>> history = scanList.stream().map(scan -> {
            Map<String, Object> item = new LinkedHashMap<>();
            String effectiveText = (scan.getCorrectedText() != null && !scan.getCorrectedText().isBlank())
                    ? scan.getCorrectedText()
                    : (scan.getExtractedText() == null ? "" : scan.getExtractedText());
            item.put("id", scan.getId());
            item.put("scanId", scan.getId());
            item.put("studentId", scan.getStudentId());
            item.put("fileName", scan.getFileName() == null ? "" : scan.getFileName());
            item.put("title", scan.getTitle() == null ? "Ảnh đã quét" : scan.getTitle());
            item.put("extractedText", effectiveText);
            item.put("correctedText", effectiveText);
            item.put("detectedSubjectCode", scan.getDetectedSubjectCode() == null ? "" : scan.getDetectedSubjectCode());
            item.put("confidenceScore", scan.getConfidenceScore() == null ? 0.0 : scan.getConfidenceScore());
            item.put("isFavorite", Boolean.TRUE.equals(scan.getIsFavorite()));
            item.put("imageUrl", scan.getImageUrl() == null ? "" : scan.getImageUrl());
            item.put("createdAt", scan.getCreatedAt() == null ? "" : scan.getCreatedAt().toString());

            List<String> kwList = scan.getKeywords() != null && !scan.getKeywords().isBlank()
                    ? Arrays.stream(scan.getKeywords().split(",\\s*")).filter(s -> !s.isBlank()).toList()
                    : extractKeywordsList(effectiveText);
            item.put("keywords", kwList);

            Map<String, Object> bundle = parseSavedSearchBundle(scan.getSearchResultsJson());
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> savedMatches = (List<Map<String, Object>>) bundle.get("matchedResults");
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> savedDocs = (List<Map<String, Object>>) bundle.get("relatedDocuments");

            item.put("matchedResults", savedMatches != null ? savedMatches : List.of());
            item.put("relatedDocuments", savedDocs != null ? savedDocs : List.of());
            item.put("matchedPostsCount", savedMatches != null ? savedMatches.size() : 0);
            item.put("relatedDocumentsCount", savedDocs != null ? savedDocs.size() : 0);

            return item;
        }).toList();

        return ResponseEntity.ok(history);
    }

    @GetMapping("/history/count")
    public ResponseEntity<Map<String, Long>> getHistoryCount(
            @RequestParam(value = "studentId", required = false) String studentId) {
        String safeUserCode = authenticatedUserCode();
        return ResponseEntity.ok(Map.of(
                "count", ocrScanRepository.countByStudentIdAndIsDeletedFalse(safeUserCode)));
    }

    @GetMapping("/history/{id}")
    public ResponseEntity<?> getHistoryDetail(
            @PathVariable Long id,
            @RequestParam(value = "studentId", required = false) String studentId) {
        Optional<OcrScan> optional = findActiveScan(id);
        if (optional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        OcrScan scan = optional.get();
        String image = scan.getImageUrl() == null ? "" : scan.getImageUrl();
        String effectiveText = (scan.getCorrectedText() != null && !scan.getCorrectedText().isBlank())
                ? scan.getCorrectedText()
                : (scan.getExtractedText() == null ? "" : scan.getExtractedText());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("scanId", scan.getId());
        response.put("id", scan.getId());
        response.put("title", scan.getTitle() == null ? "" : scan.getTitle());
        response.put("imageUrl", image);
        response.put("image", image);
        response.put("imagePreview", image);
        response.put("previewUrl", image);
        response.put("extractedText", effectiveText);
        response.put("correctedText", effectiveText);
        response.put("detectedSubjectCode", scan.getDetectedSubjectCode() == null ? "" : scan.getDetectedSubjectCode());
        response.put("confidenceScore", scan.getConfidenceScore());
        response.put("isFavorite", Boolean.TRUE.equals(scan.getIsFavorite()));

        List<String> kwList = scan.getKeywords() != null && !scan.getKeywords().isBlank()
                ? Arrays.stream(scan.getKeywords().split(",\\s*")).filter(s -> !s.isBlank()).toList()
                : extractKeywordsList(effectiveText);
        response.put("keywords", kwList);

        Map<String, Object> bundle = parseSavedSearchBundle(scan.getSearchResultsJson());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> savedMatches = (List<Map<String, Object>>) bundle.get("matchedResults");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> savedDocs = (List<Map<String, Object>>) bundle.get("relatedDocuments");

        response.put("matchedResults", savedMatches != null ? savedMatches : List.of());
        response.put("relatedDocuments", savedDocs != null ? savedDocs : List.of());
        response.put("createdAt", scan.getCreatedAt() != null ? scan.getCreatedAt().toString() : "");

        return ResponseEntity.ok(response);
    }

    @PutMapping("/history/{id}/favorite")
    public ResponseEntity<?> toggleFavorite(
            @PathVariable Long id,
            @RequestParam(value = "studentId", required = false) String studentId) {
        Optional<OcrScan> optional = findActiveScan(id);
        if (optional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        OcrScan scan = optional.get();
        scan.setIsFavorite(!Boolean.TRUE.equals(scan.getIsFavorite()));
        scan.setUpdatedAt(LocalDateTime.now());
        ocrScanRepository.save(scan);
        return ResponseEntity.ok(Map.of("id", id, "isFavorite", scan.getIsFavorite()));
    }

    @DeleteMapping("/history/{id}")
    public ResponseEntity<?> deleteHistory(
            @PathVariable Long id,
            @RequestParam(value = "studentId", required = false) String studentId) {
        Optional<OcrScan> optional = findActiveScan(id);
        if (optional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        OcrScan scan = optional.get();
        scan.setIsDeleted(true);
        scan.setUpdatedAt(LocalDateTime.now());
        ocrScanRepository.save(scan);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bản ghi."));
    }

    @DeleteMapping("/history/clear-all")
    public ResponseEntity<Map<String, Object>> clearAllHistory(
            @RequestParam(value = "studentId", required = false) String studentId) {
        String safeUserCode = authenticatedUserCode();
        int deletedCount = ocrScanRepository.clearAllByStudentId(safeUserCode);
        return ResponseEntity.ok(Map.of("success", true, "deletedCount", deletedCount, "message", "Đã xóa toàn bộ lịch sử OCR."));
    }

    // =========================================================================
    // IMAGE PREPROCESSING & TESSERACT HELPERS
    // =========================================================================

    static BufferedImage preprocessImageForOcr(BufferedImage source) {
        int srcWidth = Math.max(1, source.getWidth());
        int srcHeight = Math.max(1, source.getHeight());

        // Upscale small screenshots for noticeably better Vietnamese diacritic recognition
        double scale = 1.0;
        if (srcWidth < 1000 && srcHeight < 1000) {
            scale = Math.min(2.0, 1400.0 / Math.max(srcWidth, srcHeight));
            if (scale < 1.25) scale = 1.0;
        }
        int targetWidth = (int) Math.round(srcWidth * scale);
        int targetHeight = (int) Math.round(srcHeight * scale);
        if ((long) targetWidth * targetHeight > 16_000_000L) {
            targetWidth = srcWidth;
            targetHeight = srcHeight;
        }

        // Flatten onto crisp white background (fixes transparent PNGs turning black in Tesseract)
        BufferedImage rgb = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, targetWidth, targetHeight);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.drawImage(source, 0, 0, targetWidth, targetHeight, null);
        } finally {
            g.dispose();
        }

        // Detect dark-mode screenshots (average brightness < 110) and invert so text is dark-on-light
        long luminanceSum = 0;
        int sampleStepX = Math.max(1, targetWidth / 40);
        int sampleStepY = Math.max(1, targetHeight / 40);
        int samples = 0;
        for (int y = 0; y < targetHeight; y += sampleStepY) {
            for (int x = 0; x < targetWidth; x += sampleStepX) {
                int pixel = rgb.getRGB(x, y);
                int r = (pixel >> 16) & 0xFF;
                int gr = (pixel >> 8) & 0xFF;
                int b = pixel & 0xFF;
                luminanceSum += (long) (0.299 * r + 0.587 * gr + 0.114 * b);
                samples++;
            }
        }
        boolean darkBackground = samples > 0 && (luminanceSum / samples) < 110;
        if (darkBackground) {
            for (int y = 0; y < targetHeight; y++) {
                for (int x = 0; x < targetWidth; x++) {
                    int pixel = rgb.getRGB(x, y);
                    int r = 255 - ((pixel >> 16) & 0xFF);
                    int gr = 255 - ((pixel >> 8) & 0xFF);
                    int b = 255 - (pixel & 0xFF);
                    rgb.setRGB(x, y, (r << 16) | (gr << 8) | b);
                }
            }
        }

        // Add subtle white quiet-zone padding around edges (helps Tesseract detect edge lines)
        int pad = 20;
        BufferedImage padded = new BufferedImage(targetWidth + pad * 2, targetHeight + pad * 2, BufferedImage.TYPE_INT_RGB);
        Graphics2D gp = padded.createGraphics();
        try {
            gp.setColor(Color.WHITE);
            gp.fillRect(0, 0, padded.getWidth(), padded.getHeight());
            gp.drawImage(rgb, pad, pad, null);
        } finally {
            gp.dispose();
        }
        return padded;
    }

    private String cleanRecognizedText(String raw) {
        if (raw == null) return "";
        String normalized = raw.replace("\r\n", "\n").replace("\r", "\n");
        String[] lines = normalized.split("\n");
        List<String> cleanLines = new ArrayList<>();
        for (String line : lines) {
            String trimmed = line.replaceAll("[ \\t]{2,}", " ").trim();
            if (!trimmed.isEmpty()) {
                cleanLines.add(trimmed);
            }
        }
        return String.join("\n", cleanLines).trim();
    }

    private String recognizeImage(File image, File tessdata, String activeLanguage) throws Exception {
        if (Platform.isLinux()) {
            return recognizeWithTesseractCommand(image.toPath(), tessdata.toPath(), activeLanguage);
        }
        Tesseract tesseract = new Tesseract();
        tesseract.setDatapath(tessdata.getAbsolutePath());
        tesseract.setLanguage(activeLanguage);
        tesseract.setOcrEngineMode(1);
        tesseract.setPageSegMode(3);
        tesseract.setVariable("user_defined_dpi", "300");
        return tesseract.doOCR(image);
    }

    static String recognizeWithTesseractCommand(Path image, Path tessdata, String activeLanguage)
            throws IOException, InterruptedException {
        Path output = Files.createTempFile("student-ocr-", ".txt");
        Process process = null;
        try {
            process = new ProcessBuilder("tesseract", image.toString(), "stdout",
                    "--tessdata-dir", tessdata.toAbsolutePath().toString(),
                    "-l", activeLanguage, "--oem", "1", "--psm", "3", "--dpi", "300")
                    .redirectOutput(output.toFile())
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            if (!process.waitFor(25, TimeUnit.SECONDS)) {
                throw new IOException("Tesseract exceeded the 25-second recognition limit.");
            }
            if (process.exitValue() != 0) {
                throw new IOException("Tesseract exited with code " + process.exitValue());
            }
            try (var reader = Files.newBufferedReader(output, StandardCharsets.UTF_8)) {
                char[] text = new char[100_000];
                int length = 0;
                int read;
                while (length < text.length && (read = reader.read(text, length, text.length - length)) != -1) {
                    length += read;
                }
                return new String(text, 0, length);
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw interrupted;
        } finally {
            if (process != null && process.isAlive()) process.destroyForcibly();
            Files.deleteIfExists(output);
        }
    }

    private String resolveAvailableLanguage(File tessdataDir, String requested) {
        String lang = (requested == null || requested.isBlank()) ? "vie+eng" : requested.trim();
        String[] parts = lang.split("\\+");
        List<String> available = new ArrayList<>();
        for (String part : parts) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty() && new File(tessdataDir, trimmed + ".traineddata").exists()) {
                available.add(trimmed);
            }
        }
        if (!available.isEmpty()) {
            return String.join("+", available);
        }
        if (new File(tessdataDir, "eng.traineddata").exists()) return "eng";
        if (new File(tessdataDir, "vie.traineddata").exists()) return "vie";
        return lang;
    }

    private File resolveTessdataDirectory() {
        List<File> candidates = new ArrayList<>();
        if (tessdataPath != null && !tessdataPath.isBlank()) {
            candidates.add(new File(tessdataPath));
        }
        candidates.add(new File("./tessdata"));
        candidates.add(new File("backend/tessdata"));
        candidates.add(new File(System.getProperty("user.dir"), "tessdata"));
        candidates.add(new File(System.getProperty("user.dir"), "backend/tessdata"));
        String prefix = System.getenv("TESSDATA_PREFIX");
        if (prefix != null && !prefix.isBlank()) {
            candidates.add(new File(prefix));
            candidates.add(new File(prefix, "tessdata"));
        }
        candidates.add(new File("/usr/share/tesseract-ocr/4.00/tessdata"));
        candidates.add(new File("/usr/share/tesseract-ocr/5/tessdata"));
        candidates.add(new File("/usr/share/tesseract-ocr/tessdata"));
        candidates.add(new File("/usr/share/tessdata"));

        for (File dir : candidates) {
            if (dir.exists() && dir.isDirectory()) {
                File vie = new File(dir, "vie.traineddata");
                File eng = new File(dir, "eng.traineddata");
                if (vie.exists() || eng.exists()) {
                    return dir;
                }
            }
        }
        return candidates.get(0);
    }

    // =========================================================================
    // AUTH & TEXT NORMALIZATION HELPERS
    // =========================================================================

    private Optional<OcrScan> findActiveScan(Long id) {
        String safeUserCode = authenticatedUserCode();
        return ocrScanRepository.findByIdAndStudentId(id, safeUserCode)
                .filter(scan -> !Boolean.TRUE.equals(scan.getIsDeleted()));
    }

    private String authenticatedUserCode() {
        Account account = Account.optional();
        if (account == null || (!"student".equals(account.role()) && !"lecturer".equals(account.role()))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để sử dụng lịch sử OCR.");
        }
        return account.code();
    }

    static String normalizeVietnamese(String input) {
        if (input == null) return "";
        String lower = input.toLowerCase(Locale.ROOT)
                .replace('đ', 'd')
                .replace('Đ', 'd');
        String decomposed = Normalizer.normalize(lower, Normalizer.Form.NFD);
        return COMBINING_MARKS.matcher(decomposed).replaceAll("");
    }

    private static String clamp(String value, int maxLength) {
        if (value == null) return "";
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    // =========================================================================
    // SUBJECT DETECTION, KEYWORDS, MATCHING POSTS & REAL DOCUMENTS
    // =========================================================================

    String detectSubjectCode(String text) {
        if (text == null || text.isBlank()) return "";
        String normalizedText = normalizeVietnamese(text);

        // 1. Match directly against real subjects stored in Database first
        if (subjectRepository != null) {
            try {
                List<Subject> allSubjects = subjectRepository.findAll();
                String bestCode = "";
                int bestScore = 0;

                for (Subject subject : allSubjects) {
                    if (subject.code == null || subject.code.isBlank()) continue;
                    String normCode = normalizeVietnamese(subject.code);
                    int score = 0;

                    if (normalizedText.contains(normCode)) {
                        score += 10;
                    }
                    if (subject.title != null && !subject.title.isBlank()) {
                        String normTitle = normalizeVietnamese(subject.title);
                        if (normalizedText.contains(normTitle)) {
                            score += 8;
                        } else {
                            String[] titleTokens = TOKEN_SPLIT.split(normTitle);
                            int matchedTitleTokens = 0;
                            for (String token : titleTokens) {
                                if (token.length() >= 3 && !isStopWord(token) && normalizedText.contains(token)) {
                                    matchedTitleTokens++;
                                }
                            }
                            if (matchedTitleTokens >= 2) {
                                score += matchedTitleTokens * 3;
                            }
                        }
                    }

                    if (score > bestScore) {
                        bestScore = score;
                        bestCode = subject.code;
                    }
                }

                if (!bestCode.isEmpty()) {
                    return bestCode;
                }
            } catch (Exception e) {
                log.debug("Subject lookup during OCR failed: {}", e.getMessage());
            }
        }

        // 2. Fallback heuristic detection only when strong domain terms clearly match
        if (containsAny(normalizedText, "cmu-cs203", "cs203", "sql", "csdl", "co so du lieu", "stored procedure", "store procedure", "deadlock", "transaction")) {
            return "CMU-CS203";
        }
        if (containsAny(normalizedText, "cs311", "quicksort", "mergesort", "cau truc du lieu", "cay nhi phan", "binary tree", "do phuc tap", "thuat toan", "avl")) {
            return "CS311";
        }
        if (containsAny(normalizedText, "cmu-se303", "se303", "selenium", "kiem thu", "test case", "junit")) {
            return "CMU-SE303";
        }
        if (containsAny(normalizedText, "cmu-se450", "se450", "kien truc phan mem", "design pattern", "singleton", "microservices", "clean architecture")) {
            return "CMU-SE450";
        }
        return "";
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String needle : needles) {
            if (haystack.contains(needle)) return true;
        }
        return false;
    }

    private static final List<String> COMMON_CONCEPTS = List.of(
            "Stored Procedure", "SQL Server", "Query Optimization", "Transaction", "Deadlock",
            "CSDL", "Database", "Singleton Pattern", "Design Pattern", "Microservices",
            "Clean Architecture", "Kiến trúc phần mềm", "Quicksort", "Cây nhị phân",
            "Cấu trúc dữ liệu", "Thuật toán", "Độ phức tạp", "Selenium", "Kiểm thử phần mềm",
            "Test Case", "Kinh tế vi mô", "Marketing", "Viết học thuật", "Toán ứng dụng",
            "Kinh doanh quốc tế", "Phương pháp nghiên cứu"
    );

    private List<String> extractKeywordsList(String text) {
        if (text == null || text.isBlank()) return List.of();

        List<String> keywords = new ArrayList<>();
        String normalized = normalizeVietnamese(text);

        for (String concept : COMMON_CONCEPTS) {
            if (normalized.contains(normalizeVietnamese(concept))) {
                keywords.add(concept);
                if (keywords.size() >= 4) break;
            }
        }

        List<String> singleWords = Arrays.stream(TOKEN_SPLIT.split(text))
                .map(String::trim)
                .filter(w -> w.length() >= 3 && !w.matches("^\\d+$") && !isStopWord(normalizeVietnamese(w)))
                .distinct()
                .toList();

        for (String w : singleWords) {
            String normW = normalizeVietnamese(w);
            boolean alreadyContained = keywords.stream()
                    .anyMatch(k -> normalizeVietnamese(k).contains(normW));
            if (!alreadyContained) {
                keywords.add(w);
                if (keywords.size() >= 6) break;
            }
        }

        return keywords;
    }

    private static final Set<String> STOP_WORDS = Set.of(
            "cua", "va", "la", "cac", "co", "trong", "cho", "voi", "duoc", "nay", "theo", "khi", "nhu", "mot",
            "the", "and", "for", "with", "that", "this", "from", "have", "what", "when", "where", "which",
            "lam", "sao", "de", "nhung", "hay", "viet", "cau", "bai", "phan", "muc", "bang", "sau", "day",
            "khong", "nhieu", "hon", "hoac", "tai", "vao", "tren", "duoi", "den", "tu", "neu"
    );

    private boolean isStopWord(String normalizedWord) {
        return STOP_WORDS.contains(normalizedWord);
    }

    private double calculateConfidence(String text) {
        if (text == null || text.isBlank()) return 0.0;
        int len = text.trim().length();
        if (len > 80) return 96.0;
        if (len > 30) return 91.5;
        if (len > 10) return 86.0;
        return 78.0;
    }

    private String generateTitleFromText(String text, String fileName) {
        if (text != null && !text.isBlank()) {
            String firstLine = text.trim().split("\n")[0].trim();
            if (firstLine.length() > 60) return firstLine.substring(0, 57) + "...";
            if (!firstLine.isEmpty()) return firstLine;
        }
        return fileName;
    }

    List<Map<String, Object>> findMatchingPosts(String queryText, String subjectCode) {
        if (postRepository == null || queryText == null || queryText.isBlank()) return List.of();

        List<Post> allPosts = postRepository.findAllByOrderByIsPinnedDescCreatedAtDesc();
        if (allPosts.isEmpty()) return List.of();

        String normQuery = normalizeVietnamese(queryText);
        List<String> queryWords = Arrays.stream(TOKEN_SPLIT.split(normQuery))
                .map(String::trim)
                .filter(w -> w.length() >= 2 && !w.matches("^\\d+$") && !isStopWord(w))
                .distinct()
                .toList();

        List<Map<String, Object>> results = new ArrayList<>();

        for (Post p : allPosts) {
            if ("rejected".equalsIgnoreCase(p.getStatus())) continue;

            String title = normalizeVietnamese(p.getTitle());
            String content = normalizeVietnamese(p.getContent());
            String tags = normalizeVietnamese(p.getTags());
            String postSubject = normalizeVietnamese(p.getSubjectCode());

            int keywordScore = 0;
            int matchedTerms = 0;
            for (String qw : queryWords) {
                boolean matchedHere = false;
                if (title.contains(qw)) {
                    keywordScore += 4;
                    matchedHere = true;
                }
                if (tags.contains(qw) || postSubject.equals(qw)) {
                    keywordScore += 3;
                    matchedHere = true;
                }
                if (content.contains(qw)) {
                    keywordScore += 1;
                    matchedHere = true;
                }
                if (matchedHere) matchedTerms++;
            }

            boolean subjectMatch = subjectCode != null && !subjectCode.isBlank()
                    && subjectCode.equalsIgnoreCase(p.getSubjectCode());
            if (keywordScore == 0 && !subjectMatch) {
                continue;
            }

            int matchScore = keywordScore;
            if (subjectMatch) {
                matchScore += 5;
            }
            if (Boolean.TRUE.equals(p.getHasVerifiedAnswer())) {
                matchScore += 8;
            }

            double ratio = queryWords.isEmpty() ? 0.5 : ((double) matchedTerms / queryWords.size());
            int pct = Math.min(99, Math.max(55,
                    (int) Math.round(52.0 + ratio * 38.0 + (subjectMatch ? 5.0 : 0.0) + (Boolean.TRUE.equals(p.getHasVerifiedAnswer()) ? 4.0 : 0.0))));

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("similarity", pct + "%");
            item.put("score", (double) matchScore);

            Map<String, Object> postDto = new LinkedHashMap<>();
            postDto.put("id", p.getId());
            postDto.put("type", p.getType() != null ? p.getType() : "question");
            postDto.put("title", p.getTitle());
            postDto.put("content", p.getContent());
            postDto.put("subjectCode", p.getSubjectCode());
            postDto.put("imageUrl", p.getImageUrl());
            postDto.put("createdAt", p.getCreatedAt() != null ? p.getCreatedAt().toString() : "");
            postDto.put("tags", p.getTags() != null && !p.getTags().isBlank()
                    ? Arrays.stream(p.getTags().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList()
                    : List.of());
            postDto.put("hasVerifiedAnswer", Boolean.TRUE.equals(p.getHasVerifiedAnswer()));

            Map<String, Object> stats = new LinkedHashMap<>();
            stats.put("upvotes", p.getUpvotesCount() != null ? p.getUpvotesCount() : 0);
            stats.put("comments", p.getCommentsCount() != null ? p.getCommentsCount() : 0);
            stats.put("shares", p.getSharesCount() != null ? p.getSharesCount() : 0);
            stats.put("isUpvoted", false);
            postDto.put("stats", stats);

            Map<String, Object> author = new LinkedHashMap<>();
            author.put("id", p.getAuthorId());
            author.put("name", p.getAuthorName());
            author.put("role", p.getAuthorRole());
            author.put("cohort", p.getAuthorCohort());
            author.put("avatar", p.getAuthorAvatar());
            postDto.put("author", author);

            if (verifiedAnswerRepository != null) {
                Optional<VerifiedAnswer> vaOpt = verifiedAnswerRepository.findByPostId(p.getId());
                if (vaOpt.isPresent()) {
                    VerifiedAnswer va = vaOpt.get();
                    Map<String, Object> vaMap = new LinkedHashMap<>();
                    vaMap.put("badgeText", va.getBadgeText() != null ? va.getBadgeText() : "Đáp án được bảo chứng bởi " + va.getLecturerName());
                    vaMap.put("summary", va.getSummary());
                    vaMap.put("verifiedBy", va.getLecturerName());
                    postDto.put("verifiedAnswer", vaMap);
                } else {
                    postDto.put("verifiedAnswer", null);
                }
            } else {
                postDto.put("verifiedAnswer", null);
            }

            item.put("post", postDto);
            results.add(item);
        }

        results.sort((a, b) -> Double.compare((Double) b.get("score"), (Double) a.get("score")));
        return results.stream().limit(5).toList();
    }

    private List<Map<String, Object>> findRelatedDocuments(String queryText, String subjectCode) {
        if (resourceDocumentRepository == null || queryText == null || queryText.isBlank()) {
            return List.of();
        }

        String normQuery = normalizeVietnamese(queryText);
        List<String> queryWords = Arrays.stream(TOKEN_SPLIT.split(normQuery))
                .map(String::trim)
                .filter(w -> w.length() >= 2 && !w.matches("^\\d+$") && !isStopWord(w))
                .distinct()
                .toList();

        List<Map<String, Object>> results = new ArrayList<>();
        List<ResourceDocument> allDocs = resourceDocumentRepository.findAll();

        for (ResourceDocument doc : allDocs) {
            if (Boolean.TRUE.equals(doc.hidden)) continue;

            int score = 0;
            if (subjectCode != null && !subjectCode.isBlank() && subjectCode.equalsIgnoreCase(doc.subjectCode)) {
                score += 6;
            }
            String docText = normalizeVietnamese(
                    (doc.title != null ? doc.title : "") + " "
                            + (doc.description != null ? doc.description : "") + " "
                            + (doc.tags != null ? doc.tags : "") + " "
                            + (doc.subjectCode != null ? doc.subjectCode : "")
            );
            for (String qw : queryWords) {
                if (docText.contains(qw)) {
                    score += 3;
                }
            }

            if (score > 0) {
                String originalFileName = doc.fileName != null ? doc.fileName : "";
                String ext = originalFileName.contains(".")
                        ? originalFileName.substring(originalFileName.lastIndexOf('.') + 1).toUpperCase(Locale.ROOT)
                        : "PDF";
                String sizeText = doc.sizeMb != null
                        ? doc.sizeMb + " MB"
                        : (doc.fileSize != null && doc.fileSize > 0
                            ? String.format(Locale.US, "%.2f MB", doc.fileSize / (1024.0 * 1024.0))
                            : "");

                Map<String, Object> map = new LinkedHashMap<>();
                map.put("id", doc.id);
                map.put("title", doc.title);
                map.put("subjectCode", doc.subjectCode);
                map.put("teacher", doc.teacher);
                map.put("author", doc.teacher);
                map.put("fileName", originalFileName);
                map.put("originalFileName", originalFileName);
                map.put("format", ext);
                map.put("size", sizeText);
                map.put("sizeMb", sizeText);
                map.put("category", doc.category != null ? doc.category : "Tài liệu học tập");
                map.put("description", doc.description != null ? doc.description : "");
                map.put("downloads", doc.downloads);
                map.put("available", doc.storageKey != null && !doc.storageKey.isBlank());
                map.put("score", score);
                results.add(map);
            }
        }

        results.sort((a, b) -> Integer.compare((Integer) b.getOrDefault("score", 0), (Integer) a.getOrDefault("score", 0)));
        return results.stream().limit(4).toList();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseSavedSearchBundle(String json) {
        if (json == null || json.isBlank()) {
            return Map.of("matchedResults", List.of(), "relatedDocuments", List.of());
        }
        try {
            if (json.trim().startsWith("{")) {
                Map<String, Object> map = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
                List<Map<String, Object>> matches = map.get("matchedResults") instanceof List
                        ? (List<Map<String, Object>>) map.get("matchedResults") : List.of();
                List<Map<String, Object>> docs = map.get("relatedDocuments") instanceof List
                        ? (List<Map<String, Object>>) map.get("relatedDocuments") : List.of();
                return Map.of("matchedResults", matches, "relatedDocuments", docs);
            } else if (json.trim().startsWith("[")) {
                List<Map<String, Object>> matches = objectMapper.readValue(json, new TypeReference<List<Map<String, Object>>>() {});
                return Map.of("matchedResults", matches, "relatedDocuments", List.of());
            }
        } catch (Exception ignored) {}
        return Map.of("matchedResults", List.of(), "relatedDocuments", List.of());
    }
}
