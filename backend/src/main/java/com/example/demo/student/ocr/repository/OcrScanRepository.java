package com.example.demo.student.ocr.repository;

import com.example.demo.student.ocr.model.OcrScan;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface OcrScanRepository extends JpaRepository<OcrScan, Long> {

    List<OcrScan> findTop10ByStudentIdAndIsDeletedFalseOrderByIsFavoriteDescCreatedAtDesc(String studentId);

    List<OcrScan> findTop20ByStudentIdAndIsDeletedFalseOrderByIsFavoriteDescCreatedAtDesc(String studentId);

    long countByStudentIdAndIsDeletedFalse(String studentId);

    Optional<OcrScan> findByIdAndStudentId(Long id, String studentId);

    @Modifying
    @Transactional
    @Query("update OcrScan scan set scan.isDeleted = true, scan.updatedAt = CURRENT_TIMESTAMP "
            + "where scan.studentId = :studentId and scan.isDeleted = false")
    int clearAllByStudentId(@Param("studentId") String studentId);
}