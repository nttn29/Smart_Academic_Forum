package com.example.demo.storage;

import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FileStorageService {
    public enum Area { CHAT, RESOURCE }
    public record StoredFile(String key, String originalName, String contentType, long size) {}
    private final Path chatRoot;
    private final Path resourceRoot;
    public FileStorageService(@Value("${chat.storage-path}") String chatPath,
            @Value("${resource.storage-path:./uploads}") String resourcePath) {
        chatRoot = Path.of(chatPath).toAbsolutePath().normalize();
        resourceRoot = Path.of(resourcePath).toAbsolutePath().normalize();
    }
    private Path root(Area area) { return area == Area.CHAT ? chatRoot : resourceRoot; }
    private Path path(Area area, String key) {
        if (key == null || !key.matches("[A-Za-z0-9_.-]{1,100}")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Path resolved = root(area).resolve(key).normalize();
        if (resolved.equals(root(area)) || !resolved.startsWith(root(area))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return resolved;
    }
    public StoredFile save(Area area, MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tệp rỗng.");
        if (file.getSize() > 8L * 1024 * 1024) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE);
        String name = Objects.requireNonNullElse(file.getOriginalFilename(), "").replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1);
        if (name.isBlank() || name.length() > 255 || name.chars().anyMatch(Character::isISOControl)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        byte[] bytes = file.getBytes(); String mime = detect(bytes, name);
        if (mime == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng tệp không được hỗ trợ hoặc nội dung không hợp lệ.");
        if (area == Area.CHAT && !Set.of(
                "application/pdf",
                "image/png",
                "image/jpeg",
                "text/plain",
                "application/msword",
                "application/vnd.ms-powerpoint",
                "application/vnd.ms-excel",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ).contains(mime))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng tệp đính kèm chat không được hỗ trợ.");
        String key = UUID.randomUUID() + name.substring(name.lastIndexOf('.')).toLowerCase(Locale.ROOT);
        Files.createDirectories(root(area));
        Path temporary = Files.createTempFile(root(area), "upload-", ".part");
        try {
            Files.write(temporary, bytes, StandardOpenOption.TRUNCATE_EXISTING);
            try { Files.move(temporary, path(area, key), StandardCopyOption.ATOMIC_MOVE); }
            catch (AtomicMoveNotSupportedException error) { Files.move(temporary, path(area, key)); }
        } finally { Files.deleteIfExists(temporary); }
        return new StoredFile(key, name, mime, bytes.length);
    }
    public byte[] read(Area area, String key) {
        try { return Files.readAllBytes(path(area, key)); }
        catch (IOException error) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tệp không còn trong storage."); }
    }
    public void remove(Area area, String key) throws IOException { Files.deleteIfExists(path(area, key)); }
    public String detect(byte[] bytes, String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf") && starts(bytes, new byte[]{37,80,68,70,45})) return "application/pdf";
        if (lower.endsWith(".png") && starts(bytes, new byte[]{(byte)137,80,78,71,13,10,26,10})) return "image/png";
        if ((lower.endsWith(".jpg") || lower.endsWith(".jpeg")) && starts(bytes, new byte[]{(byte)255,(byte)216,(byte)255})) return "image/jpeg";
        if (lower.endsWith(".txt")) {
            if (bytes.length > 0 && !starts(bytes, new byte[]{80,75,3,4}) && !starts(bytes, new byte[]{37,80,68,70,45})) {
                String text = new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
                if (!text.contains("\uFFFD") && text.chars().noneMatch(c -> Character.isISOControl(c)
                        && c != '\n' && c != '\r' && c != '\t')) return "text/plain";
            }
            return null;
        }
        if ((lower.endsWith(".doc") || lower.endsWith(".ppt") || lower.endsWith(".xls"))
                && starts(bytes, new byte[]{(byte)0xD0,(byte)0xCF,0x11,(byte)0xE0,(byte)0xA1,(byte)0xB1,0x1A,(byte)0xE1})) {
            return lower.endsWith(".doc") ? "application/msword" : lower.endsWith(".ppt")
                    ? "application/vnd.ms-powerpoint" : "application/vnd.ms-excel";
        }
        if ((lower.endsWith(".docx") || lower.endsWith(".pptx") || lower.endsWith(".xlsx")) && starts(bytes, new byte[]{80,75,3,4})) {
            try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
                boolean types = false, document = false;
                int entries = 0;
                long expandedSize = 0;
                byte[] buffer = new byte[8192];
                ZipEntry entry;
                while ((entry = zip.getNextEntry()) != null) {
                    if (++entries > 1024) return null;
                    if ("[Content_Types].xml".equals(entry.getName())) types = true;
                    if ((lower.endsWith(".docx") && "word/document.xml".equals(entry.getName()))
                            || (lower.endsWith(".pptx") && "ppt/presentation.xml".equals(entry.getName()))
                            || (lower.endsWith(".xlsx") && "xl/workbook.xml".equals(entry.getName()))) document = true;
                    int read;
                    while ((read = zip.read(buffer)) != -1) {
                        expandedSize += read;
                        if (expandedSize > 32L * 1024 * 1024) return null;
                    }
                }
                if (types && document) return lower.endsWith(".docx")
                        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        : lower.endsWith(".pptx") ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
                        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            } catch (IOException ignored) { return null; }
        }
        return null;
    }

    private boolean starts(byte[] bytes, byte[] signature) {
        if (bytes.length < signature.length) return false;
        for (int i = 0; i < signature.length; i++) if (bytes[i] != signature[i]) return false;
        return true;
    }
}
