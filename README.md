# Smart Academic Forum

```text
backend/     Spring Boot API, cấu hình cơ sở dữ liệu và tài liệu API
frontend/    React/Vite, giao diện sinh viên, giảng viên và quản trị
```

Mỗi ứng dụng có hướng dẫn và cây mã nguồn riêng trong [backend/README.md](backend/README.md) và [frontend/README.md](frontend/README.md).

## Chạy bằng Docker

Cần Docker Desktop và SQL Server đang chạy với database `SmartAcademicForumDB`. Từ thư mục gốc trong PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Điền DB_PASSWORD, CHAT_JWT_SECRET dài ít nhất 32 byte,
# SMTP_USERNAME và SMTP_PASSWORD trong .env.
docker compose up --build -d
docker compose ps
```

Mở `http://localhost:5173/login`. Frontend chuyển tiếp `/api` và WebSocket `/ws-chat` đến backend. Backend cũng có tại `http://localhost:8080`. Xem log bằng `docker compose logs -f backend` và dừng bằng `docker compose down`.

Địa chỉ SQL mặc định `host.docker.internal:1433` dành cho Docker Desktop trên Windows. Sửa `DB_URL` trong `.env` nếu SQL Server dùng máy chủ hoặc cổng khác. `JPA_DDL_AUTO=none` giữ schema hiện có, vì vậy database cần được chuẩn bị theo hướng dẫn backend trước khi chạy.

Tài liệu và file chat dùng các thư mục `backend/uploads` và `backend/chat-uploads` hiện có. Chúng được mount vào container và tiếp tục tồn tại khi container dừng. OCR trong container có sẵn dữ liệu tiếng Việt và tiếng Anh. Điền cấu hình SMTP trong `.env` nếu sử dụng xác minh email.

Nếu đổi `FRONTEND_PORT`, đặt thêm `AUTH_PUBLIC_URL` và `CHAT_ALLOWED_ORIGINS` phù hợp trong `.env`. Nếu cổng 8080 đã được dùng, đặt `BACKEND_PORT` trong `.env`.

### Đăng ký OTP trên máy thành viên

Docker Compose truyền cấu hình từ `.env` ở thư mục gốc vào Backend. File credential Windows trong `%APPDATA%/SmartAcademicForum` thuộc riêng máy và tài khoản Windows đã tạo nó. Container dùng các biến SMTP trong `.env` hoặc môi trường shell khởi chạy Compose. Các giá trị môi trường shell có ưu tiên cao hơn `.env`.

1. Sao chép `.env.example` thành `.env` nếu chưa có. Điền `DB_PASSWORD`, một `CHAT_JWT_SECRET` riêng dài ít nhất 32 byte, `SMTP_USERNAME` và `SMTP_PASSWORD`. Với Gmail, dùng App Password của tài khoản gửi đã bật xác minh hai bước. `SMTP_FROM` có thể để trống để dùng địa chỉ `SMTP_USERNAME`.
2. Gmail dùng `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_STARTTLS_ENABLED=true`, `SMTP_STARTTLS_REQUIRED=true`, `SMTP_SSL_ENABLED=false`. Nhà cung cấp dùng SMTPS cổng 465 cần `SMTP_SSL_ENABLED=true` và tắt cả hai biến STARTTLS.
3. `AUTH_PUBLIC_URL` là URL Frontend mà người nhận email mở được. Compose mặc định dùng `http://localhost:<FRONTEND_PORT>` khi biến này trống. Nếu các thành viên truy cập một máy chung qua LAN, đặt URL như `http://192.168.1.20:5173` và thêm URL đó vào `CHAT_ALLOWED_ORIGINS`. Chế độ phát triển HTTP dùng `AUTH_REQUIRE_HTTPS=false`. Máy chủ dùng HTTPS đặt `AUTH_REQUIRE_HTTPS=true` cùng URL `https://...`.
4. Chạy `docker compose up --build -d`, kiểm tra `docker compose ps`, rồi xem `docker compose logs backend`. Log khởi động chỉ rõ tên biến OTP thiếu. Sau mỗi lần sửa `.env`, chạy `docker compose up -d --force-recreate backend` để container nhận biến mới. `docker compose restart` tiếp tục dùng môi trường cũ.
5. Mở `/register`, dùng email `@dtu.edu.vn`, nhận mã 6 chữ số và nhập tại `/verify-otp` trong 90 giây. Sau khi xác thực, tạo mật khẩu tại `/set-password`.

Compose dùng profile `docker`. Cấu hình SMTP chung nằm trong `backend/src/main/resources/application.properties` và được dùng cho mọi profile. Backend cung cấp mã lỗi `OTP_CONFIGURATION_MISSING` cùng tên biến cần bổ sung, `OTP_SMTP_AUTH_FAILED` khi SMTP từ chối đăng nhập và `OTP_SMTP_DELIVERY_FAILED` khi gửi thư thất bại. Mật khẩu và OTP không được ghi vào log ứng dụng.

FE trong Docker được Nginx phục vụ và proxy `/api` tới `backend:8080`. Khi chạy Vite trực tiếp, `DEV_BACKEND_URL` trong `.env` gốc điều khiển proxy, mặc định `http://localhost:8080`. Nếu publish Backend ở cổng khác, đặt biến này theo cổng đó rồi khởi động lại Vite. Lỗi HTTP 503 từ API cho biết yêu cầu đã tới Backend. Lỗi 502/504 cần kiểm tra kết nối proxy và trạng thái Backend.

Khi chạy Backend trực tiếp trên Windows, `backend/start-backend.ps1` đọc `.env` và có thể dùng credential Windows làm giá trị dự phòng. Script đổi host Docker `host.docker.internal` thành `127.0.0.1` trong môi trường process khi đọc `DB_URL` từ `.env`, phù hợp với SQL Server chạy cùng máy. URL trong `.env` tiếp tục dùng cho Docker. Để tạo secret ngẫu nhiên trong PowerShell, chạy `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))` rồi lưu kết quả riêng trong `.env`.
