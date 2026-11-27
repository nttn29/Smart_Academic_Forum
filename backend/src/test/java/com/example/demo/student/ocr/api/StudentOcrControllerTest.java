package com.example.demo.student.ocr.api;

import com.example.demo.auth.Account;
import com.example.demo.forum.model.Post;
import com.example.demo.forum.repository.PostRepository;
import com.example.demo.student.ocr.model.OcrScan;
import com.example.demo.student.ocr.repository.OcrScanRepository;
import com.example.demo.subject.Subject;
import com.example.demo.subject.SubjectRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class StudentOcrControllerTest {
    @AfterEach
    void clearRequest() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void guestCanScanWithoutSavingToAnUnknownStudent() throws Exception {
        OcrScanRepository scans = mock(OcrScanRepository.class);
        setRequest(null);

        ResponseEntity<?> response = new StudentOcrController(scans).scanImage(image(), null);

        assertEquals(200, response.getStatusCode().value());
        assertNull(((Map<?, ?>) response.getBody()).get("scanId"));
        verifyNoInteractions(scans);
    }

    @Test
    void studentScanUsesAuthenticatedCode() throws Exception {
        OcrScanRepository scans = mock(OcrScanRepository.class);
        when(scans.save(any(OcrScan.class))).thenAnswer(invocation -> invocation.getArgument(0));
        setRequest(new Account(7L, "29201120656", "student", "Sinh viên", "", "CNTT"));

        ResponseEntity<?> response = new StudentOcrController(scans).scanImage(image(), null);

        assertEquals(200, response.getStatusCode().value());
        verify(scans).save(org.mockito.ArgumentMatchers.argThat(scan -> "29201120656".equals(scan.getStudentId())));
    }

    @Test
    void detectsRealDatabaseSubjectAndMatchesPostsAccentInsensitively() {
        OcrScanRepository scans = mock(OcrScanRepository.class);
        PostRepository posts = mock(PostRepository.class);
        SubjectRepository subjects = mock(SubjectRepository.class);

        Subject ec = new Subject();
        ec.code = "EC101";
        ec.title = "Kinh tế vi mô";
        when(subjects.findAll()).thenReturn(List.of(ec));

        Post post = new Post();
        post.setId(42L);
        post.setTitle("Bài tập cung cầu Kinh tế vi mô chương 2");
        post.setContent("Tính độ co giãn của cầu theo giá.");
        post.setSubjectCode("EC101");
        post.setStatus("approved");
        post.setAuthorName("Nguyễn Văn A");
        when(posts.findAllByOrderByIsPinnedDescCreatedAtDesc()).thenReturn(List.of(post));

        StudentOcrController controller = new StudentOcrController(scans, posts, null, null, subjects);

        String subject = controller.detectSubjectCode("Cau hoi kinh te vi mo co gian cau");
        assertEquals("EC101", subject);

        List<Map<String, Object>> matches = controller.findMatchingPosts("do co gian cua cau theo gia", subject);
        assertEquals(1, matches.size());
        Map<?, ?> matchedPost = (Map<?, ?>) matches.get(0).get("post");
        assertEquals(42L, matchedPost.get("id"));
        assertNotNull(matchedPost.get("stats"));
    }

    @Test
    void doesNotForceWrongSubjectWhenNoSubjectMatches() {
        OcrScanRepository scans = mock(OcrScanRepository.class);
        StudentOcrController controller = new StudentOcrController(scans);

        assertEquals("", controller.detectSubjectCode("Một câu hỏi tổng quát chưa rõ môn học"));
        assertEquals("kinh te vi mo", StudentOcrController.normalizeVietnamese("Kinh tế vi mô"));
        assertEquals("do co gian", StudentOcrController.normalizeVietnamese("Độ co giãn"));
    }

    @Test
    void preprocessesDarkModeImageToLightBackground() {
        BufferedImage dark = new BufferedImage(300, 100, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = dark.createGraphics();
        g.setColor(Color.BLACK);
        g.fillRect(0, 0, 300, 100);
        g.setColor(Color.WHITE);
        g.setFont(new Font("Arial", Font.BOLD, 24));
        g.drawString("EC101 Test", 20, 60);
        g.dispose();

        BufferedImage processed = StudentOcrController.preprocessImageForOcr(dark);
        assertTrue(processed.getWidth() > dark.getWidth());
        int cornerRgb = processed.getRGB(5, 5);
        assertEquals(Color.WHITE.getRGB(), cornerRgb);
        // Inner background was inverted from black to white
        int innerBg = processed.getRGB(25, 25);
        assertFalse(innerBg == Color.BLACK.getRGB());
    }

    @Test
    void stillReturnsOcrResultWhenHistoryPersistenceFails() throws Exception {
        OcrScanRepository scans = mock(OcrScanRepository.class);
        when(scans.save(any(OcrScan.class))).thenThrow(new RuntimeException("String or binary data would be truncated"));
        setRequest(new Account(7L, "29201120656", "student", "Sinh viên", "", "CNTT"));

        ResponseEntity<?> response = new StudentOcrController(scans).scanImage(image(), null);

        assertEquals(200, response.getStatusCode().value());
        assertNull(((Map<?, ?>) response.getBody()).get("scanId"));
    }

    private static void setRequest(Account account) {
        HttpServletRequest request = new MockHttpServletRequest();
        if (account != null) request.setAttribute("account", account);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    private static MockMultipartFile image() throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return new MockMultipartFile("image", "question.png", "image/png", bytes.toByteArray());
    }
}
