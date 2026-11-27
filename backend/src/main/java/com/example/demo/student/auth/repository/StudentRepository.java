package com.example.demo.student.auth.repository;

import com.example.demo.student.auth.model.Student;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {
    // Tìm sinh viên theo mã sinh viên
    Optional<Student> findByStudentId(String studentId);
}
