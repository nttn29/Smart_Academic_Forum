package com.example.demo.ai.service;

import com.example.demo.ai.dto.ChatResponse.MatchedResource;
import com.example.demo.resource_hub.ResourceDocument;
import com.example.demo.resource_hub.ResourceDocumentRepository;
import com.example.demo.resource_hub.ResourceHubService.FileResult;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import javax.imageio.ImageIO;
import net.sourceforge.tess4j.Tesseract;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Đọc nội dung tệp/ảnh người dùng đính kèm vào AI Copilot và tìm tài liệu phù hợp trong Kho tài liệu.
 */
@Service
public class AiAttachmentResourceService {

    private static final Logger log = LoggerFactory.getLogger(AiAttachmentResourceService.class);
    private static final long MAX_FILE_BYTES = 8L * 1024 * 1024;
    private static final int MAX_EXTRACTED_CHARS = 24_000;
    private static final int MAX_SEARCH_CANDIDATES = 100;
    private static final int MAX_VISION_DIMENSION = 1600;
    private static final int MAX_SCANNED_PDF_PAGES = 3;
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
    private static final Pattern TOKEN_SPLIT = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern XML_TAGS = Pattern.compile("<[^>]+>");
    private static final Set<String> IMAGE_EXTS = Set.of("png", "jpg", "jpeg", "webp");
    private static final Set<String> TEXT_EXTS = Set.of("txt", "md", "csv", "json", "sql", "java", "js", "jsx", "ts", "tsx", "py", "html", "css", "xml");
    private static final Set<String> OOXML_EXTS = Set.of("docx", "pptx", "xlsx");
    private static final Set<String> STOP_WORDS = Set.of(
            "cua", "cho", "voi", "cac", "nhung", "mot", "trong", "nay", "kia", "hay", "hoac",
            "nhu", "the", "nao", "sao", "tai", "lieu", "file", "anh", "tep", "tim", "giup",
            "toi", "minh", "ban", "xem", "doc", "noi", "dung", "phan", "tich", "lien", "quan",
            "kho", "and", "for", "with", "from", "this", "that", "pdf", "docx", "png", "jpg"
    );

    private final ResourceDocumentRepository documentRepository;

    @Value("${student.ocr.tessdata-path:./tessdata}")
    private String tessdataPath = "./tessdata";

    @Value("${student.ocr.language:vie+eng}")
    private String ocrLanguage = "vie+eng";

    public AiAttachmentResourceService(ResourceDocumentRepository documentRepository) {
        this.documentRepository = documentRepository;
    }

    public record AttachmentSearchResult(
            String fileName,
            String attachmentType,
            String extractedText,
            List<String> imageDataUrls,
            List<MatchedResource> matchedResources
    ) {}

    public AttachmentSearchResult inspectAndSearch(MultipartFile file, String userMessage) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn tệp hoặc ảnh đính kèm.");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Tệp đính kèm vượt quá 8 MB.");
        }

        String fileName = file.getOriginalFilename() == null || file.getOriginalFilename().isBlank()
                ? "attachment"
                : file.getOriginalFilename().trim();
        String ext = extensionOf(fileName);
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể đọc tệp đính kèm.");
        }

        String attachmentType;
        String extractedText;
        List<String> imageDataUrls = new ArrayList<>();

        if (contentType.startsWith("image/") || IMAGE_EXTS.contains(ext)) {
            attachmentType = "image";
            String encodedImage = encodeImageForVision(bytes, ext);
            if (encodedImage != null) {
                imageDataUrls.add(encodedImage);
            }
            extractedText = extractImageText(bytes);
        } else if ("pdf".equals(ext) || "application/pdf".equals(contentType)) {
            attachmentType = "document";
            extractedText = extractPdfText(bytes);
            if (extractedText.length() < 80) {
                // PDF scan (chủ yếu là ảnh): render tối đa 3 trang đầu cho Vision + OCR
                List<BufferedImage> renderedPages = renderPdfPages(bytes, MAX_SCANNED_PDF_PAGES);
                StringBuilder ocrBuilder = new StringBuilder(extractedText);
                for (BufferedImage pageImg : renderedPages) {
                    String dataUrl = encodeBufferedImageAsJpegDataUrl(pageImg);
                    if (dataUrl != null) imageDataUrls.add(dataUrl);
                    String pageOcr = ocrBufferedImage(pageImg);
                    if (!pageOcr.isBlank()) {
                        if (!ocrBuilder.isEmpty()) ocrBuilder.append('\n');
                        ocrBuilder.append(pageOcr);
                    }
                }
                extractedText = clamp(ocrBuilder.toString().trim(), MAX_EXTRACTED_CHARS);
            }
        } else if (OOXML_EXTS.contains(ext)) {
            attachmentType = "document";
            extractedText = extractOoxmlText(bytes, ext);
        } else if (TEXT_EXTS.contains(ext) || contentType.startsWith("text/")) {
            attachmentType = "document";
            extractedText = clamp(new String(bytes, StandardCharsets.UTF_8).trim(), MAX_EXTRACTED_CHARS);
        } else {
            throw new ResponseStatusException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Chỉ hỗ trợ ảnh (PNG, JPG, WEBP) và tài liệu (PDF, DOCX, PPTX, XLSX, TXT)."
            );
        }

        String combinedQuery = buildSearchInput(userMessage, fileName, extractedText);
        List<ResourceDocument> rankedDocs = findMatchingDocuments(combinedQuery, 5);

        List<MatchedResource> matchedResources = rankedDocs.stream()
                .map(d -> new MatchedResource(
                        d.id,
                        d.title,
                        d.subjectCode,
                        d.category,
                        d.fileName,
                        d.teacher,
                        d.storageKey != null && !d.storageKey.isBlank()
                ))
                .toList();

        return new AttachmentSearchResult(
                fileName,
                attachmentType,
                extractedText,
                List.copyOf(imageDataUrls),
                matchedResources
        );
    }

    public List<ResourceDocument> findMatchingDocuments(String queryText, int limit) {
        if (documentRepository == null || queryText == null || queryText.isBlank()) {
            return List.of();
        }
        String normalizedQuery = normalizeText(queryText);
        Set<String> tokens = extractTokens(normalizedQuery);
        if (tokens.isEmpty()) {
            return List.of();
        }

        List<ResourceDocument> allDocs = documentRepository.findByHiddenFalseAndStorageKeyIsNotNull(
                PageRequest.of(0, MAX_SEARCH_CANDIDATES, Sort.by("id").descending()));
        List<ScoredDocument> scored = new ArrayList<>();
        for (ResourceDocument doc : allDocs) {
            if (doc == null || doc.hidden || doc.storageKey == null || doc.storageKey.isBlank()) continue;
            int score = scoreDocument(doc, normalizedQuery, tokens);
            if (score > 0) {
                scored.add(new ScoredDocument(doc, score));
            }
        }

        if (scored.isEmpty()) {
            return List.of();
        }

        scored.sort(Comparator
                .comparingInt(ScoredDocument::score).reversed()
                .thenComparing(sd -> sd.document().downloads, Comparator.reverseOrder())
                .thenComparing(sd -> sd.document().id == null ? 0L : sd.document().id, Comparator.reverseOrder()));

        int topScore = scored.getFirst().score();
        int minScore = topScore >= 20 ? Math.max(6, topScore / 3) : 1;

        return scored.stream()
                .filter(sd -> sd.score() >= minScore)
                .limit(Math.clamp(limit, 1, 5))
                .map(ScoredDocument::document)
                .toList();
    }

    boolean canReadLibraryFile(String fileName) {
        String extension = extensionOf(fileName == null ? "" : fileName);
        return "pdf".equals(extension) || "txt".equals(extension) || OOXML_EXTS.contains(extension);
    }

    String extractLibraryText(FileResult file) {
        if (file.bytes().length > MAX_FILE_BYTES) return "";
        String extension = extensionOf(file.name() == null ? "" : file.name());
        if ("pdf".equals(extension)) return extractPdfText(file.bytes());
        if (OOXML_EXTS.contains(extension)) return extractOoxmlText(file.bytes(), extension);
        if ("txt".equals(extension)) return clamp(new String(file.bytes(), StandardCharsets.UTF_8), MAX_EXTRACTED_CHARS);
        return "";
    }

    String extractPdfText(byte[] bytes) {
        try (var document = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(Math.min(document.getNumberOfPages(), 40));
            return clamp(stripper.getText(document).trim(), MAX_EXTRACTED_CHARS);
        } catch (IOException error) {
            log.warn("Không thể trích xuất chữ từ PDF đính kèm.");
            return "";
        }
    }

    private List<BufferedImage> renderPdfPages(byte[] bytes, int maxPages) {
        List<BufferedImage> images = new ArrayList<>();
        try (var document = Loader.loadPDF(bytes)) {
            PDFRenderer renderer = new PDFRenderer(document);
            int count = Math.min(document.getNumberOfPages(), maxPages);
            for (int i = 0; i < count; i++) {
                images.add(renderer.renderImageWithDPI(i, 150));
            }
        } catch (Exception error) {
            log.warn("Không thể render trang PDF sang ảnh.");
        }
        return images;
    }

    private String encodeImageForVision(byte[] bytes, String ext) {
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(bytes));
            if (image != null) {
                return encodeBufferedImageAsJpegDataUrl(image);
            }
        } catch (Exception error) {
            log.debug("Không thể chuẩn hóa ảnh qua ImageIO, dùng raw base64.");
        }
        String mime = "png".equals(ext) ? "image/png" : "webp".equals(ext) ? "image/webp" : "image/jpeg";
        return "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(bytes);
    }

    private String encodeBufferedImageAsJpegDataUrl(BufferedImage source) {
        try {
            int w = source.getWidth();
            int h = source.getHeight();
            int maxDim = Math.max(w, h);
            double scale = maxDim > MAX_VISION_DIMENSION ? (double) MAX_VISION_DIMENSION / maxDim : 1.0;
            int targetW = Math.max(1, (int) Math.round(w * scale));
            int targetH = Math.max(1, (int) Math.round(h * scale));

            BufferedImage rgb = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = rgb.createGraphics();
            try {
                g.setColor(Color.WHITE);
                g.fillRect(0, 0, targetW, targetH);
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.drawImage(source, 0, 0, targetW, targetH, null);
            } finally {
                g.dispose();
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(rgb, "jpg", out);
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (Exception error) {
            log.warn("Không thể mã hóa ảnh sang base64 JPEG.");
            return null;
        }
    }

    String extractOoxmlText(byte[] bytes, String ext) {
        StringBuilder text = new StringBuilder();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null && text.length() < MAX_EXTRACTED_CHARS) {
                String name = entry.getName();
                boolean relevant = ("docx".equals(ext) && name.equals("word/document.xml"))
                        || ("pptx".equals(ext) && name.startsWith("ppt/slides/slide") && name.endsWith(".xml"))
                        || ("xlsx".equals(ext) && name.equals("xl/sharedStrings.xml"));
                if (!relevant) continue;

                byte[] entryBytes = zis.readNBytes(512 * 1024);
                String xml = new String(entryBytes, StandardCharsets.UTF_8);
                String plain = XML_TAGS.matcher(xml).replaceAll(" ")
                        .replace("&amp;", "&")
                        .replace("&lt;", "<")
                        .replace("&gt;", ">")
                        .replace("&quot;", "\"")
                        .replace("&#39;", "'")
                        .replaceAll("\\s+", " ")
                        .trim();
                if (!plain.isEmpty()) {
                    if (!text.isEmpty()) text.append('\n');
                    text.append(plain);
                }
            }
        } catch (IOException error) {
            log.warn("Không thể đọc tệp đính kèm.");
        }
        return clamp(text.toString().trim(), MAX_EXTRACTED_CHARS);
    }

    private String extractImageText(byte[] bytes) {
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(bytes));
            if (image == null) return "";
            return ocrBufferedImage(image);
        } catch (Throwable error) {
            log.warn("OCR ảnh đính kèm AI Copilot không thành công.");
            return "";
        }
    }

    private String ocrBufferedImage(BufferedImage image) {
        try {
            File tessDir = resolveTessdataDir();
            if (tessDir == null) {
                log.warn("Không tìm thấy thư mục tessdata, bỏ qua OCR ảnh.");
                return "";
            }

            BufferedImage prepared = preprocessForOcr(image);
            Tesseract tesseract = new Tesseract();
            tesseract.setDatapath(tessDir.getAbsolutePath());
            tesseract.setLanguage(ocrLanguage);
            String result = tesseract.doOCR(prepared);
            return result == null ? "" : clamp(result.trim(), MAX_EXTRACTED_CHARS);
        } catch (Throwable error) {
            log.warn("OCR ảnh không thành công.");
            return "";
        }
    }

    private BufferedImage preprocessForOcr(BufferedImage source) {
        int width = source.getWidth();
        int height = source.getHeight();
        double scale = Math.max(width, height) < 1000 ? 1.5 : 1.0;
        int targetW = Math.max(1, (int) Math.round(width * scale));
        int targetH = Math.max(1, (int) Math.round(height * scale));
        BufferedImage gray = new BufferedImage(targetW, targetH, BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g = gray.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, targetW, targetH);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.drawImage(source, 0, 0, targetW, targetH, null);
        } finally {
            g.dispose();
        }
        return gray;
    }

    private File resolveTessdataDir() {
        List<File> candidates = List.of(
                new File(tessdataPath),
                new File("./tessdata"),
                new File("./backend/tessdata")
        );
        for (File dir : candidates) {
            if (dir.isDirectory() && new File(dir, "eng.traineddata").isFile()) {
                return dir;
            }
        }
        return null;
    }

    private int scoreDocument(ResourceDocument doc, String normalizedQuery, Set<String> tokens) {
        int score = 0;
        String subject = normalizeText(doc.subjectCode);
        String subjectCompact = subject.replace(" ", "");
        String queryCompact = normalizedQuery.replace(" ", "");

        if (!subject.isBlank() && (normalizedQuery.contains(subject) || (subjectCompact.length() >= 3 && queryCompact.contains(subjectCompact)))) {
            score += 20;
        }

        Set<String> titleTokens = extractTokens(normalizeText(doc.title));
        Set<String> subjectTokens = extractTokens(subject);
        Set<String> tagTokens = extractTokens(normalizeText(doc.tags));
        Set<String> descTokens = extractTokens(normalizeText(doc.description));
        Set<String> fileTokens = extractTokens(normalizeText(doc.fileName));
        Set<String> categoryTokens = extractTokens(normalizeText(doc.category));

        int matchedDistinct = 0;
        for (String token : tokens) {
            int tokenScore = 0;
            if (titleTokens.contains(token)) tokenScore += 6;
            if (subjectTokens.contains(token)) tokenScore += 5;
            if (tagTokens.contains(token)) tokenScore += 5;
            if (descTokens.contains(token)) tokenScore += 3;
            if (fileTokens.contains(token)) tokenScore += 3;
            if (categoryTokens.contains(token)) tokenScore += 2;
            if (tokenScore > 0) {
                matchedDistinct++;
                score += tokenScore;
            }
        }
        // Require either a subject code match or at least 2 matching keywords (or 1 strong title/tag match when query is short)
        if (score < 20 && matchedDistinct < 2 && tokens.size() >= 3) {
            return 0;
        }
        return score;
    }

    private static String buildSearchInput(String userMessage, String fileName, String extractedText) {
        StringBuilder sb = new StringBuilder();
        if (userMessage != null && !userMessage.isBlank()) sb.append(userMessage).append('\n');
        if (fileName != null && !fileName.isBlank()) {
            String baseName = fileName.replaceFirst("\\.[^.]+$", "");
            sb.append(baseName).append('\n');
        }
        if (extractedText != null && !extractedText.isBlank()) {
            sb.append(clamp(extractedText, 4000));
        }
        return sb.toString();
    }

    static String normalizeText(String raw) {
        if (raw == null) return "";
        String lower = raw.toLowerCase(Locale.ROOT).replace('đ', 'd');
        String decomposed = Normalizer.normalize(lower, Normalizer.Form.NFD);
        return COMBINING_MARKS.matcher(decomposed).replaceAll("").replaceAll("\\s+", " ").trim();
    }

    private static Set<String> extractTokens(String normalizedText) {
        Set<String> tokens = new LinkedHashSet<>();
        for (String part : TOKEN_SPLIT.split(normalizedText)) {
            if (part.length() < 2) continue;
            if (STOP_WORDS.contains(part)) continue;
            tokens.add(part);
            if (tokens.size() >= 40) break;
        }
        return tokens;
    }

    private static String extensionOf(String fileName) {
        int dot = fileName.lastIndexOf('.');
        return dot >= 0 ? fileName.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
    }

    private static String clamp(String value, int maxLen) {
        if (value == null) return "";
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }

    private record ScoredDocument(ResourceDocument document, int score) {}
}
