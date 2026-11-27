# Chat nhóm realtime

## Nhóm do giảng viên tạo

Giảng viên có thể tạo nhóm trong tab **Nhóm học tập** hoặc trên diễn đàn. `POST /api/chat/lecturer-groups` nhận `name`, `code`, `description`, `faculty`, `isPublic` và trả nhóm cùng `inviteToken` để tạo mã QR. `GET /api/chat/lecturer-groups/{id}/invite` chỉ cho giảng viên tạo nhóm lấy lại mã mời. Sinh viên quét QR mở `/?invite=<token>` và gọi `POST /api/groups/join-invite`; API kiểm tra tài khoản sinh viên rồi thêm thành viên. Nhóm công khai có trong danh sách diễn đàn. Nhóm riêng tư chỉ hiện sau khi sinh viên tham gia bằng QR. Mã mời là chuỗi ngẫu nhiên, không dùng mã nhóm dễ đoán.

Schema SQL Server được mở rộng tự động khi backend khởi động. Với `JPA_DDL_AUTO=validate`, áp dụng [chat_lecturer_owned_groups.sql](../src/main/resources/db/chat_lecturer_owned_groups.sql) trước khi khởi động.

Kết quả tích hợp ngày 06/11/2026 được cập nhật tại [POST_MERGE_INTEGRATION_REPORT.md](../../docs/POST_MERGE_INTEGRATION_REPORT.md). Báo cáo đó ghi các lượt kiểm thử SQL Server, restart và trình duyệt đã chạy sau tài liệu ban đầu bên dưới. Admin, giảng viên và sinh viên hiện dùng chung JWT. Chat nhóm vẫn áp dụng membership sinh viên theo schema hiện có. Tầng lưu tệp hiện được dùng chung với Resource Hub.

## Phân tích dự án

Backend dùng Java 21, Spring Boot 4.1.2, JPA/Hibernate và SQL Server. Frontend dùng React 19, Vite và Tailwind CSS. Trước thay đổi này, nhóm và tin nhắn trong `frontend/src/pages/Student/Nhom` chỉ là dữ liệu mẫu; backend chưa có Group API, JWT hoặc WebSocket. Đăng nhập sinh viên đọc bảng `students` bằng `student_id` và mật khẩu hiện có. Module chat dùng chính danh tính sinh viên đã xác thực, không nhận `senderId` từ client. Admin và giảng viên vẫn đi theo luồng đăng nhập riêng hiện có.

Ba tài liệu Proposal, Project Plan và User Story được nhắc trong yêu cầu không có trong workspace. Theo mô tả được cung cấp, Proposal V1 dùng Node.js/Socket.IO, Project Plan mới dùng Spring WebSocket/STOMP và vài chỗ nhắc SignalR. Implementation này dùng Spring WebSocket/STOMP phù hợp backend thực tế; không sửa các tài liệu đó.

## Database

Áp dụng [chat_workspace.sql](../src/main/resources/db/chat_workspace.sql) vào `SmartAcademicForumDB` **trước khi khởi động backend mới**. Script chỉ tạo bốn bảng `chat_groups`, `chat_members`, `chat_messages`, `chat_attachments` nếu chưa có. FK tham chiếu `dbo.students(id)` và các bảng chat. Unique `(group_id, student_id)` và `(group_id, sender_id, client_message_id)` chặn trùng. Index `(group_id, id DESC)` phục vụ phân trang lịch sử. Không có DROP/TRUNCATE.

Trong SSMS, chọn database `SmartAcademicForumDB`, mở script và Execute. Nếu có `sqlcmd`, từ thư mục `backend` chạy:

```powershell
sqlcmd -S 127.0.0.1,1433 -d SmartAcademicForumDB -U saf_app -i .\src\main\resources\db\chat_workspace.sql
```

`sqlcmd` sẽ hỏi mật khẩu SQL. Tài khoản phải có quyền tạo bảng, FK và index. Hãy kiểm tra schema `dbo` và tên bảng `students` trên SQL Server thực trước khi chạy. Script chưa được chạy trên SQL Server trong môi trường phát triển này vì thiếu mật khẩu DB.

`spring.jpa.hibernate.ddl-auto` hiện mặc định `update` theo dự án cũ. Sau khi schema của toàn bộ ứng dụng đã khớp migration, có thể đặt `JPA_DDL_AUTO=validate`. Không đặt `create` hoặc `create-drop` trên DB có dữ liệu.

## Chạy local

Tại PowerShell trong `backend`:

```powershell
$env:DB_PASSWORD = '<mật khẩu SQL của saf_app>'
$env:CHAT_JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
.\mvnw.cmd spring-boot:run
```

Giữ `CHAT_JWT_SECRET` ổn định giữa các lần khởi động nếu muốn phiên chat còn hiệu lực. Giá trị phải dài ít nhất 32 byte và lưu ngoài Git. `CHAT_STORAGE_PATH` mặc định là `backend/chat-uploads`; chỉ backend được quyền đọc thư mục này. `CHAT_ALLOWED_ORIGINS` mặc định cho `localhost:5173` và `127.0.0.1:5173`; cấu hình đúng origin khi deploy.

Trong PowerShell khác, tại `frontend`:

```powershell
npm.cmd install
npm.cmd run dev
```

Vào `http://localhost:5173/login`. Đăng nhập bằng hai tài khoản sinh viên **có thật trong bảng `students`** trên hai trình duyệt hoặc cửa sổ riêng. Tài khoản A tạo nhóm công khai; tài khoản B tham gia. Mở cùng nhóm ở cả hai bên rồi gửi tin. Sau refresh, lịch sử được tải lại từ SQL Server. Chọn PDF/PNG/JPG/JPEG/DOCX để gửi tệp. Nhóm riêng tư chỉ trưởng nhóm thêm thành viên qua phần “Thành viên”. Tài khoản bị xóa sẽ ngừng nhận tin.

Nếu đăng nhập được nhưng trang nhóm báo thiếu phiên chat, hãy kiểm tra `CHAT_JWT_SECRET` và đăng nhập lại. JWT chat tồn tại 8 giờ. Tài khoản demo trong frontend đã được gỡ vì không xác thực với database.

## API và realtime

- `POST /api/groups`: tạo nhóm, người tạo thành OWNER.
- `GET /api/groups`, `GET /api/groups/{id}`: danh sách/thông tin nhóm được xem.
- `POST /api/groups/{id}/join`, `POST /api/groups/{id}/leave`: tham gia/rời nhóm.
- `GET /api/groups/{id}/members`: thành viên; `POST`/`DELETE /api/groups/{id}/members/{studentCode}`: trưởng nhóm thêm/xóa.
- `GET /api/groups/{id}/messages?limit=30&beforeId=...`: lịch sử theo cursor, tối đa 50/tải.
- `POST /api/groups/{id}/messages`: gửi nội dung tối đa 2.000 ký tự với `clientMessageId` và tối đa 5 `attachmentIds`.
- `POST /api/groups/{id}/attachments`: multipart `file` tối đa 8 MB; `GET /api/groups/{id}/attachments`: danh sách; `GET /api/groups/{id}/attachments/{attachmentId}`: tải qua API có Bearer token.
- WebSocket `/ws-chat`: STOMP CONNECT với `Authorization: Bearer <chatToken>`; subscribe `/user/queue/groups/{id}`, `/typing`, `/revoked`; typing SEND `/app/groups/{id}/typing`.

Server kiểm tra chữ ký và hạn JWT, trạng thái sinh viên, quyền thành viên ở REST và mỗi STOMP SUBSCRIBE/SEND. Tin nhắn được phát sau khi transaction commit. Broker chỉ phát theo user destination cho các thành viên còn trong nhóm, nên kết nối đã subscribe không nhận tin mới sau khi bị xóa. Nội dung chat React hiển thị như text được escape. File có chữ ký định dạng hợp lệ mới được lưu; file riêng tư không nằm trong thư mục public.

## Kiểm thử và giới hạn

### File được thêm và chỉnh sửa

| Khu vực | File | Mục đích |
| --- | --- | --- |
| Backend mới | `chat/auth/ChatTokenService.java` | Ký và xác minh JWT chat |
| Backend mới | `chat/model/*`, `chat/repository/*` | Entity và truy vấn nhóm, thành viên, tin nhắn, tệp |
| Backend mới | `chat/service/*` | Nghiệp vụ và lưu tệp |
| Backend mới | `chat/api/*`, `chat/ws/*` | REST, CORS, STOMP, phân phối sau commit |
| Backend mới | `src/main/resources/db/chat_workspace.sql` | Migration cộng thêm cho SQL Server |
| Backend sửa | `pom.xml`, `application.properties`, `StudentAuthController.java`, `LoginDto.java`, `.gitignore` | Dependency, cấu hình, cấp JWT khi đăng nhập, bỏ qua thư mục upload |
| Frontend mới | `services/chatApi.js`, `Nhom/useGroupChat.js`, `Nhom/chatMessages.js` | REST upload/download, kết nối STOMP, đồng bộ và chống trùng |
| Frontend sửa | `Nhom/*`, `TrangChu/*`, `Components/GroupMiniList.jsx`, `Components/SidebarLeft.jsx` | Dùng nhóm và tin nhắn thật trong giao diện cũ |
| Frontend sửa | `LoginForm.jsx`, `App.jsx`, `vite.config.js`, `package.json` | Lưu/xóa token chat, gỡ demo login, WebSocket proxy và dependency |
| Test mới | `backend/src/test/java/com/example/demo/chat/*`, `frontend/src/pages/Student/Nhom/chatMessages.test.js` | JWT, quyền, JPA, REST, WebSocket, upload và dedupe |

Các đường dẫn Java trong bảng tính từ `backend/src/main/java/com/example/demo`. Các file nhóm React tính từ `frontend/src/pages/Student`.

### Kết quả test

| TC | Trạng thái | Phạm vi đã xác minh |
| --- | --- | --- |
| TC01 tạo nhóm | PASSED | REST tạo nhóm và JPA lưu trên H2 |
| TC02 tham gia | PASSED | Public join, private join bị chặn trên H2 |
| TC03 gửi tin | PASSED | REST lưu và trả ID thật trên H2 |
| TC04 realtime | PASSED | WebSocket client B nhận tin từ A qua STOMP |
| TC05 phân tách nhóm | PASSED | REST từ chối người ngoài; interceptor từ chối SUBSCRIBE trái phép |
| TC06 lịch sử sau refresh | NOT RUN | API lịch sử đã chạy đạt; chưa thao tác refresh trên trình duyệt |
| TC07 JWT không hợp lệ | PASSED | Chữ ký giả, hết hạn, thiếu token REST/CONNECT bị từ chối trong test |
| TC08 SUBSCRIBE trái phép | PASSED | Unit test interceptor từ chối group khác và destination lạ |
| TC09 typing | PASSED | Sự kiện typing truyền qua hai WebSocket; tự ẩn trên trình duyệt chưa kiểm tra |
| TC10 upload | PASSED | PDF hợp lệ, metadata, gắn message và download có quyền trên H2 |
| TC11 file trái phép | PASSED | File PDF giả bị từ chối; giới hạn kích thước chưa kiểm tra tích hợp |
| TC12 reconnect | NOT RUN | Chưa mô phỏng mất mạng trong trình duyệt |
| TC13 chống duplicate UI | PASSED | Hai unit test frontend cho REST + WebSocket và lịch sử |
| TC14 chống gửi trùng | PASSED | Retry cùng `clientMessageId` trả ID cũ, không thêm bản ghi |
| TC15 responsive | NOT RUN | Chưa kiểm tra trực quan desktop/mobile |
| TC16 chức năng cũ | PASSED | Toàn bộ 28 backend tests, frontend build và lint phần chat; luồng trình duyệt cũ chưa kiểm tra |
| TC17 thu hồi quyền | PASSED | Xóa B, B bị chặn lịch sử và không nhận tin mới qua socket cũ |

SQL Server thật, migration trên SQL Server và hai trình duyệt đăng nhập thật: **NOT RUN** do thiếu mật khẩu `saf_app` trong môi trường này. Không có test nào được ghi PASSED cho các phần đó.

`backend`: chạy `.\mvnw.cmd test` (28 test đạt) và `.\mvnw.cmd package -DskipTests`. `frontend`: chạy `npm.cmd run test:chat` (2 test đạt) và `npm.cmd run build`. Kiểm thử tích hợp dùng H2 riêng, khởi động server thật với hai WebSocket client và REST; không thay thế việc xác minh trên SQL Server thật hoặc chạy bằng hai trình duyệt thật. `spring-boot-starter-websocket` dùng Simple Broker trong một process; khi chạy nhiều backend instance cần broker relay và cơ chế phân phối thành viên chung. Attachment upload chưa gắn vào tin nhắn có thể còn lưu nếu người dùng bỏ dở; cần job dọn tệp tạm cho vận hành lâu dài. Mật khẩu tài khoản sinh viên hiện vẫn là plaintext theo module đăng nhập cũ và cần kế hoạch nâng cấp riêng.
