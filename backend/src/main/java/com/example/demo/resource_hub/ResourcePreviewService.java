package com.example.demo.resource_hub;

import com.example.demo.storage.FileStorageService;
import com.example.demo.storage.FileStorageService.Area;
import java.io.IOException;
import java.nio.file.*;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResourcePreviewService {
    private static final Set<String> OFFICE = Set.of("doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt");
    private final FileStorageService storage;
    private final Path cacheRoot;
    private final String converter;
    private final ConcurrentHashMap<String, Object> locks = new ConcurrentHashMap<>();

    public ResourcePreviewService(FileStorageService storage,
            @Value("${resource.storage-path:./uploads}") String storagePath,
            @Value("${resource.converter-path:}") String converterPath) {
        this.storage = storage;
        this.cacheRoot = Path.of(storagePath).toAbsolutePath().normalize().resolve("preview-cache");
        this.converter = converterPath.isBlank() ? defaultConverter() : converterPath;
    }

    public byte[] pdf(String key, String name, String type) {
        byte[] original = storage.read(Area.RESOURCE, key);
        if (original.length > 8L * 1024 * 1024) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Tệp vượt quá 8 MB.");
        String detected = storage.detect(original, name);
        if (detected == null || !detected.equals(type)) throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Nội dung tệp không khớp định dạng.");
        if ("application/pdf".equals(type)) {
            validatePdf(original);
            return original;
        }
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        if (!OFFICE.contains(ext)) throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Định dạng này chưa hỗ trợ xem trước.");
        String hash = sha256(original);
        Path cached = cacheRoot.resolve(hash + ".pdf");
        Object lock = locks.computeIfAbsent(hash, ignored -> new Object());
        synchronized (lock) {
            try {
                if (Files.isRegularFile(cached)) {
                    if (Files.size(cached) > 64L * 1024 * 1024) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "PDF xem trước vượt quá 64 MB.");
                    return Files.readAllBytes(cached);
                }
                Files.createDirectories(cacheRoot);
                Path work = Files.createTempDirectory(cacheRoot, "convert-");
                try {
                    Path source = work.resolve("source." + ext);
                    Path output = work.resolve("source.pdf");
                    Files.write(source, original);
                    Process process;
                    try {
                        process = new ProcessBuilder(converter, "-env:UserInstallation=" + work.resolve("profile").toUri(),
                                "--headless", "--convert-to", "pdf", "--outdir", work.toString(), source.toString())
                                .redirectErrorStream(true).redirectOutput(work.resolve("converter.log").toFile()).start();
                    } catch (IOException error) {
                        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                                "Chưa cài LibreOffice hoặc RESOURCE_CONVERTER_PATH không hợp lệ.");
                    }
                    boolean finished = process.waitFor(Duration.ofSeconds(60).toMillis(), TimeUnit.MILLISECONDS);
                    if (!finished) {
                        process.destroyForcibly();
                        throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "Chuyển đổi tài liệu quá thời gian 60 giây.");
                    }
                    if (process.exitValue() != 0 || !Files.isRegularFile(output))
                        throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Không thể chuyển đổi tài liệu sang PDF.");
                    if (Files.size(output) > 64L * 1024 * 1024)
                        throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "PDF sau chuyển đổi vượt quá 64 MB.");
                    byte[] pdf = Files.readAllBytes(output);
                    validatePdf(pdf);
                    Path temporary = Files.createTempFile(cacheRoot, hash, ".tmp");
                    try {
                        Files.write(temporary, pdf);
                        Files.move(temporary, cached, StandardCopyOption.REPLACE_EXISTING);
                    } finally { Files.deleteIfExists(temporary); }
                    return pdf;
                } finally { deleteTree(work); }
            } catch (InterruptedException error) {
                Thread.currentThread().interrupt();
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chuyển đổi bị gián đoạn.");
            } catch (IOException error) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không đọc được bản xem trước.");
            } finally { locks.remove(hash, lock); }
        }
    }

    public java.util.List<String> pages(String key, String name, String type) {
        return pages(key, name, type, Integer.MAX_VALUE);
    }

    java.util.List<String> pages(String key, String name, String type, int maxCharacters) {
        byte[] pdf = pdf(key, name, type);
        try (var document = Loader.loadPDF(pdf)) {
            if (document.getNumberOfPages() > 300) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Tài liệu vượt quá 300 trang để AI xử lý.");
            PDFTextStripper stripper = new PDFTextStripper();
            java.util.List<String> pages = new java.util.ArrayList<>();
            long characters = 0;
            for (int page = 1; page <= document.getNumberOfPages(); page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                String text = stripper.getText(document).trim();
                characters += text.length();
                if (characters > maxCharacters) {
                    throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE,
                            "Văn bản trong tài liệu vượt giới hạn để Copilot xử lý.");
                }
                pages.add(text);
            }
            return pages;
        } catch (IOException error) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Không đọc được chữ trong tài liệu PDF.");
        }
    }

    private static String sha256(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (Exception error) { throw new IllegalStateException(error); }
    }
    private static void validatePdf(byte[] bytes) {
        try (var document = Loader.loadPDF(bytes)) {
            if (document.getNumberOfPages() == 0) throw new IOException("PDF không có trang.");
        } catch (IOException error) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                    "PDF không hợp lệ hoặc đã được bảo vệ bằng mật khẩu.");
        }
    }
    private static String defaultConverter() {
        Path console = Path.of("C:/Program Files/LibreOffice/program/soffice.com");
        if (Files.isRegularFile(console)) return console.toString();
        Path windows = Path.of("C:/Program Files/LibreOffice/program/soffice.exe");
        return Files.isRegularFile(windows) ? windows.toString() : "soffice";
    }
    private static void deleteTree(Path path) throws IOException {
        try (var paths = Files.walk(path)) {
            for (Path item : paths.sorted(java.util.Comparator.reverseOrder()).toList()) Files.deleteIfExists(item);
        }
    }
}
