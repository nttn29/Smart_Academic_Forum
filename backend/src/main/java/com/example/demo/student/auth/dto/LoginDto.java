package com.example.demo.student.auth.dto;

import com.example.demo.student.auth.model.Student;

import com.example.demo.giangvien.model.Lecturer;

public class LoginDto {

    public static class Request {
        private String studentId;
        private String password;
        private boolean rememberMe;

        public String getStudentId() { return studentId; }
        public String getPassword() { return password; }
        public boolean isRememberMe() { return rememberMe; }

        public void setStudentId(String studentId) { this.studentId = studentId; }
        public void setPassword(String password) { this.password = password; }
        public void setRememberMe(boolean rememberMe) { this.rememberMe = rememberMe; }
    }

    public static class Response {
        private boolean success;
        private String message;
        private String role; // 'student' hoặc 'lecturer'
        private String studentId;
        private String fullName;
        private String faculty;
        private String cohort;
        private String avatarUrl;
        private String chatToken;
        private Long userId;

        public Response(boolean success, String message) {
            this.success = success;
            this.message = message;
        }

        public Response(com.example.demo.auth.UserAccountService.Login account) {
            this.success = true;
            this.role = account.role();
            this.studentId = account.studentId();
            this.fullName = account.fullName();
            this.faculty = account.faculty();
            this.avatarUrl = account.avatarUrl();
            this.userId = account.userId();
            this.chatToken = account.token();
        }

        // Khởi tạo cho Sinh viên
        public Response(boolean success, String message, Student student) {
            this.success = success;
            this.message = message;
            this.role = "student";
            if (student != null) {
                this.userId = student.getId();
                this.studentId = student.getStudentId();
                this.fullName = student.getFullName();
                this.faculty = student.getFaculty();
                this.cohort = student.getCohort();
                this.avatarUrl = student.getAvatarUrl();
            }
        }

        // Khởi tạo cho Giảng viên
        public Response(boolean success, String message, Lecturer lecturer) {
            this.success = success;
            this.message = message;
            this.role = "lecturer";
            if (lecturer != null) {
                this.studentId = lecturer.getLecturerCode();
                this.fullName = (lecturer.getDegree() != null ? lecturer.getDegree() + " " : "") + lecturer.getFullName();
                this.faculty = lecturer.getFaculty();
                this.cohort = lecturer.getDepartment() != null ? lecturer.getDepartment() : "Giảng viên hướng dẫn";
                this.avatarUrl = lecturer.getAvatarUrl();
            }
        }

        public boolean isSuccess() { return success; }
        public String getMessage() { return message; }
        public String getRole() { return role; }
        public String getStudentId() { return studentId; }
        public String getFullName() { return fullName; }
        public String getFaculty() { return faculty; }
        public String getCohort() { return cohort; }
        public String getAvatarUrl() { return avatarUrl; }
        public String getChatToken() { return chatToken; }
        public Long getUserId() { return userId; }
        public void setChatToken(String chatToken) { this.chatToken = chatToken; }
    }
}
