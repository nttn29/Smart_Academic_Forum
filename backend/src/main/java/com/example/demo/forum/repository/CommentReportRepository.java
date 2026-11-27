package com.example.demo.forum.repository;

import com.example.demo.forum.model.CommentReport;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommentReportRepository extends JpaRepository<CommentReport, Long> {
}
