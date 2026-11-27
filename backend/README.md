# Backend

Hướng dẫn chat nhóm realtime: [docs/CHAT_REALTIME.md](docs/CHAT_REALTIME.md).

Ứng dụng Spring Boot dùng Java 21 và Maven. Mã nguồn nằm trong `src/main/java/com/example/demo`; giữ `DemoApplication` ở gói gốc để Spring quét các gói con.

```text
backend/
├── docs/
│   └── ADMIN_API.md               # Hướng dẫn và danh sách API quản trị
├── src/
│   ├── main/
│   │   ├── java/com/example/demo/
│   │   │   ├── DemoApplication.java
│   │   │   ├── admin/
│   │   │   │   ├── api/            # HTTP endpoints và kiểu dữ liệu request
│   │   │   │   ├── auth/           # Đăng nhập, phiên và kiểm tra token
│   │   │   │   ├── config/         # Cấu hình CORS cho API quản trị
│   │   │   │   └── data/           # Truy cập SQL Server, tạo bảng và dữ liệu mẫu
│   │   │   ├── forum/             # api/, model/, repository/
│   │   │   ├── giangvien/         # api/, model/, repository/
│   │   │   ├── student/
│   │   │   │   ├── auth/          # api/, dto/, model/, repository/
│   │   │   │   ├── ocr/           # api/, model/, repository/
│   │   │   │   └── dto/           # DTO hồ sơ sinh viên
│   │   │   └── diagnostics/       # API kiểm tra kết nối cơ sở dữ liệu
│   │   └── resources/
│   │       └── application.properties
│   └── test/java/com/example/demo/
├── mvnw.cmd
└── pom.xml
```

Khi thêm chức năng, đặt mã liên quan trong gói tính năng tương ứng dưới `com.example.demo`. Trong các gói forum, giangvien và student, `api` chứa controller, `model` chứa entity, `repository` chứa truy cập JPA và `dto` chứa kiểu dữ liệu request/response. Xem [docs/ADMIN_API.md](docs/ADMIN_API.md) để chạy backend và tra cứu API quản trị.

## Chạy và kiểm tra

Backend dùng SQL Server. Đặt `DB_URL` khi máy chủ không chạy tại `127.0.0.1:1433`, `DB_USERNAME` nếu không dùng tài khoản `saf_app`, và `DB_PASSWORD` trước khi khởi động. Đăng nhập admin cần thêm `ADMIN_PASSWORD`; xem [docs/ADMIN_API.md](docs/ADMIN_API.md). Mật khẩu sinh viên và giảng viên phải khớp chính xác với giá trị lưu trong cơ sở dữ liệu. API báo cáo bình luận lưu vào bảng `comment_reports` do JPA tạo khi khởi động với `spring.jpa.hibernate.ddl-auto=update`.

Nếu DB hiện có chạy với `JPA_DDL_AUTO=none`, áp dụng [forum_post_attachment_columns.sql](src/main/resources/db/forum_post_attachment_columns.sql) để thêm các cột tệp đính kèm vào `posts` trước khi dùng diễn đàn và tìm câu hỏi bằng OCR.

```powershell
.\mvnw.cmd -DskipTests compile
.\mvnw.cmd '-Dtest=AdminAuthServiceTest,StudentAuthControllerTest,LecturerAuthControllerTest,StudentOcrControllerTest,ForumControllerTest' test
```

Bộ test mặc định dùng H2 riêng. `SqlServerRoleIntegrationTest` dùng SQL Server khi bật biến môi trường tương ứng. API OCR `/search` trả trạng thái chưa cấu hình dịch vụ tìm kiếm. Lịch sử OCR dùng cơ sở dữ liệu.

Xem [báo cáo tích hợp sau merge](../docs/POST_MERGE_INTEGRATION_REPORT.md) để chạy migration Resource Hub, cấu hình JWT chung và xem kết quả kiểm thử SQL Server, restart và trình duyệt.

## Xem trước tài liệu và AI Copilot

Kho tài liệu giữ nguyên bản gốc tại `GET /api/v1/resources/{id}/file?download=true`. `GET /api/v1/resources/{id}/preview` trả PDF cho PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX và TXT; ảnh PNG/JPEG vẫn xem trực tiếp. Tệp Office/TXT được chuyển bằng LibreOffice headless và cache theo SHA-256 trong `RESOURCE_STORAGE_PATH/preview-cache`. Cài LibreOffice trên máy chạy Backend; nếu `soffice` không nằm trên PATH hoặc `C:/Program Files/LibreOffice/program/soffice.exe`, đặt `RESOURCE_CONVERTER_PATH` thành đường dẫn executable. Upload tối đa 8 MB; AI đọc tối đa 300 trang có lớp chữ. PDF scan chỉ có ảnh chưa có OCR cho phần AI.

Đặt `GEMINI_API_KEY` trong môi trường Backend và `GEMINI_MODEL=gemini-3-flash-preview` (hoặc model `generateContent` mà key được cấp quyền). Không đưa key vào mã nguồn. `start-backend.ps1` nạp các biến Gemini và converter từ `.env` ở thư mục gốc nếu process chưa có giá trị. `POST /api/ai/summarize` với `{ "documentId": 123 }` đọc toàn bộ nội dung tài liệu theo trang, chia phần dài rồi tổng hợp. `POST /api/ai/chat` với `{ "message": "...", "documentId": 123, "history": ["Người dùng: ...", "AI: ..."] }` truy xuất đoạn liên quan và yêu cầu trích dẫn `[Trang N]`. `documentId` dùng cùng quyền truy cập như xem trước/tải file. Khi key hoặc chuyển đổi lỗi, API trả HTTP lỗi; FE hiển thị lỗi thay vì tạo nội dung giả.
