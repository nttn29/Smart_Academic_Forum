# Backend quản trị

## Cập nhật cách đăng nhập

Sinh viên đăng nhập bằng MSSV. Giảng viên đăng nhập bằng email trong bảng `lecturers`. Quản trị viên chọn tab Quản trị viên và đăng nhập bằng email được cấu hình trong `ADMIN_USERNAME`. Phần hướng dẫn tài khoản `admin` ở bên dưới là mô tả cũ.

Trước khi chạy backend, đặt `ADMIN_USERNAME` thành email quản trị, cùng với `ADMIN_PASSWORD` và `CHAT_JWT_SECRET` dài ít nhất 32 byte. Ví dụ `$env:ADMIN_USERNAME = 'admin@example.com'` là giá trị minh họa, hãy thay bằng email muốn sử dụng. Tài khoản này lấy từ cấu hình môi trường.

Chạy trong thư mục `backend` bằng PowerShell:

```powershell
$env:DB_URL="jdbc:sqlserver://127.0.0.1:<cổng SQL Server>;databaseName=SmartAcademicForumDB;encrypt=true;trustServerCertificate=true"
$env:DB_USERNAME="saf_app"
$env:DB_PASSWORD="<mật khẩu SQL Server>"
$env:ADMIN_PASSWORD="<mật khẩu quản trị riêng>"
.\mvnw.cmd spring-boot:run
```

Điền cổng TCP thực tế của SQL Server vào `DB_URL`; nếu SQL Server đang dùng đúng cổng mặc định `1433` trong `application.properties` thì không cần đặt `DB_URL`. Tương tự, không cần đặt `DB_USERNAME` nếu tài khoản SQL là `saf_app`. Đặt các biến trong **cùng cửa sổ PowerShell** chạy Maven. `ADMIN_PASSWORD` là mật khẩu do bạn tự chọn cho tài khoản admin, không phải mật khẩu SQL Server. Khi backend khởi động, mở `http://127.0.0.1:8080/api/test-db` để kiểm tra kết nối database, rồi đăng nhập bằng tên `admin` và mật khẩu đã đặt.

Nếu trình duyệt báo không kết nối được API admin, kiểm tra backend có đang nghe cổng `8080` và SQL Server có bật TCP/IP trên cổng trong `DB_URL`. Nếu API trả `503`, kiểm tra `ADMIN_PASSWORD`; nếu trả `401`, kiểm tra tên và mật khẩu admin.

Tên đăng nhập quản trị mặc định là `admin`. Có thể đổi bằng `ADMIN_USERNAME`; khi đổi, đặt cùng giá trị vào `VITE_ADMIN_USERNAME` trước khi chạy frontend. Frontend dùng `VITE_API_BASE_URL` nếu backend không chạy tại `http://127.0.0.1:8080`.

Chạy frontend bằng `npm.cmd run dev` trong thư mục `frontend`, rồi mở `http://localhost:5173/admin`. Trang sẽ đưa về màn hình đăng nhập nếu chưa có phiên admin.

Backend tạo các bảng `admin_*` cần thiết khi khởi động. Danh sách người dùng và bài viết trong trang quản trị lấy từ các bảng nghiệp vụ. Hồ sơ và cài đặt quản trị được lưu trong `admin_preferences`.

Tất cả API dưới đây có tiền tố `/api/admin`. Trừ `/auth/login`, các API cần header `Authorization: Bearer <token>`. Token hết hạn sau 8 giờ hoặc khi đăng xuất; token cũ không còn hiệu lực sau khi khởi động lại backend.

| Phương thức | Đường dẫn | Chức năng |
| --- | --- | --- |
| POST | `/auth/login` | Đăng nhập với `{ "username": "admin", "password": "..." }` |
| GET | `/auth/me` | Kiểm tra phiên admin |
| POST | `/auth/logout` | Đăng xuất |
| GET | `/bootstrap` | Người dùng, môn học, bài viết, tài liệu, báo cáo, thông báo, hồ sơ, cài đặt và thống kê |
| PATCH | `/users/{id}/active` | Bật/tắt tài khoản với `{ "active": true }` |
| PUT | `/users/{id}` | Sửa `name`, `code`, `email`, `unit` và `cohort` (sinh viên) hoặc `degree`, `department` (giảng viên) |
| DELETE | `/users/{id}` | Xóa mềm tài khoản, chặn đăng nhập và ẩn khỏi danh sách; giữ dữ liệu nội dung liên quan |
| PATCH | `/posts/{id}/moderation` | Duyệt/từ chối với `{ "status": "approved", "note": "" }`; từ chối bắt buộc có ghi chú |
| PATCH | `/documents/{id}/hidden` | Ẩn/hiện tài liệu với `{ "hidden": true }` |
| POST | `/reports/{id}/resolve` | Bỏ qua hoặc gỡ nội dung với `{ "action": "dismiss" }` hoặc `"remove"` |
| PATCH | `/notifications/{id}/read` | Đánh dấu thông báo với `{ "read": true }` |
| POST | `/notifications/read-all` | Đánh dấu tất cả đã đọc |
| DELETE | `/notifications/read` | Xóa thông báo đã đọc |
| DELETE | `/notifications/{id}` | Xóa một thông báo |
| PUT | `/profile` | Lưu `name`, `phone`, `unit` |
| PUT | `/settings` | Lưu `teacher`, `hide`, `verify`, `email`, `push`, `ai`, `suggest`, `threshold` |

Các API thay đổi dữ liệu trả lại cùng cấu trúc với `/bootstrap` để giao diện cập nhật ngay.
