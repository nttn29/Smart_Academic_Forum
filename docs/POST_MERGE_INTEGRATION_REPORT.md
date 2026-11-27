# Báo cáo tích hợp sau merge

**Cập nhật ngày 08/11/2026:** Sinh viên đăng nhập bằng MSSV, giảng viên bằng email, admin bằng email đặt trong `ADMIN_USERNAME`. Các ví dụ dùng tên `admin` hoặc mã giảng viên để đăng nhập trong báo cáo ngày 06/11 là trạng thái trước cập nhật này.

Sau đó, chức năng tạo dữ liệu admin minh họa và các bộ dữ liệu mẫu trong giao diện đã được dọn. `ADMIN_SEED_DEMO_DATA` trong báo cáo lịch sử bên dưới không còn được sử dụng. Những bản ghi đã có trong database được giữ lại.

Ngày thực hiện 06/11/2026. Workspace `D:\Capstone1\Code\Smart_Academic_Forum`.

Resource Hub, forum, quản trị dữ liệu chung và chat sinh viên đã được tích hợp và kiểm thử trong phạm vi dưới đây. Những mục còn thiếu nằm ở phần G. Toàn bộ hệ thống chưa đạt trạng thái hoàn thiện mọi chức năng của MASTER PROMPT V3.

## A. Git Status

- Branch `Nguyen`, HEAD `055b073`, merge `origin/An_FE_sinh_vien` đã được xác minh.
- Các lệnh kiểm tra status, log, show merge, diff, cached diff và stash đã chạy trước khi sửa. Baseline backend đạt 33 test và frontend build đạt.
- Working tree có nhiều thay đổi unstaged và file untracked từ các lượt refactor, auth, admin và chat trước đó. Những file Java ở đường dẫn cũ hiện mang trạng thái deleted do đã chuyển sang các package `api`, `model`, `repository`. Các thay đổi này được giữ cùng các file ở vị trí mới.
- Staging area rỗng. Các thay đổi của lượt tích hợp này nằm trong working tree. HEAD giữ nguyên. Lượt làm việc này thực hiện các thao tác Git chỉ đọc.
- Hai stash vẫn còn nguyên tên `codex-before-merge-An_FE_sinh_vien-20261106` và `codex: preserve pages refactor before merging origin/An`.
- Lượt làm việc này chưa commit hoặc push. Trạng thái remote được đọc từ tracking refs sẵn có trên máy.

### Những nhóm file của lượt V3

Các đường dẫn Java sau đây tính từ `backend/src/main/java/com/example/demo/`.

| Nhóm | File mới hoặc được chỉnh tiếp trong lượt V3 |
| --- | --- |
| Resource Hub mới | `resource_hub/ResourceDocument.java`, `ResourceDocumentRepository.java` |
| Resource Hub sửa | `resource_hub/ResourceHubService.java`, `ResourceHubController.java`, `ResourceDocumentDTO.java` |
| Storage mới | `storage/FileStorageService.java` |
| Subjects mới | `subject/Subject.java`, `SubjectRepository.java`, `SubjectController.java` |
| Votes mới | `forum/model/ForumVote.java`, `forum/repository/ForumVoteRepository.java`, `forum/service/ForumVoteService.java` |
| Auth và quản trị sửa | `auth/Account.java`, `AccountFilter.java`, `admin/auth/AdminAuthService.java`, `admin/data/AdminStore.java`, `giangvien/api/LecturerAuthController.java` |
| Forum sửa | `forum/api/ForumController.java`, `forum/model/CommentReport.java` |
| Chat sửa | `chat/auth/ChatTokenService.java`, `chat/repository/ChatMemberRepository.java`, `chat/service/ChatService.java`, `ChatAttachmentService.java`, `chat/ws/ChatStompInterceptor.java`, `ChatSocketConfig.java` |
| OCR sửa | `student/ocr/api/StudentOcrController.java` |
| SQL mới | `backend/src/main/resources/db/post_merge_resources.sql` |
| Cấu hình sửa | `backend/.gitignore`, `backend/src/main/resources/application.properties` |
| Frontend API mới | `frontend/src/services/apiFetch.js` |
| Frontend tài liệu sửa | `Student/TaiLieu/TaiLieu.jsx`, `DocumentCard.jsx`, `admin/Tailieu/TaiLieu.jsx`, `GiangVien/WorkspacePages.jsx` |
| Frontend forum sửa | `Student/Modals/PostComposerForm.jsx`, `CommentThread.jsx`, `PostDetailModal.jsx`, `Student/TrangChu/ForumMainContent.jsx`, `Student/BaiViet/BaiViet.jsx`, `GiangVien/LecturerWorkspace.jsx` |
| Frontend chat sửa | `Student/Nhom/useGroupChat.js`, `GroupRoom.jsx`, `Nhom.jsx` |
| Frontend dữ liệu chung sửa | `GiangVien/Dashboard.jsx`, `frontend/src/components/GiangVien/LecturerShell.jsx`, `admin/Monhoc/MonHoc.jsx`, `admin/SmartAdmin.jsx`, `Student/Components/SidebarRight.jsx`, `MessageMenu.jsx`, `NotificationMenu.jsx`, `StudentProfileCard.jsx`, `Student/Modals/AiCopilotModal.jsx` |
| Kiểm thử | `backend/src/test/java/com/example/demo/ResourceHubTest.java`, `SqlServerRoleIntegrationTest.java`, các test auth/chat điều chỉnh theo constructor và kiểm tra token mới |
| Browser E2E mới | `frontend/tests/chat.e2e.cjs`, `frontend/tests/resources.e2e.cjs` |
| Tài liệu | Báo cáo này, `backend/README.md`, `backend/docs/CHAT_REALTIME.md` |

Các đường dẫn frontend rút gọn trong bảng tính từ `frontend/src/pages/`. Danh sách này mô tả lượt V3. `git status` còn chứa các thay đổi có sẵn của những lượt trước, gồm các lần chuyển package, trang Login, auth chung và chat ban đầu.

## B. Merge Integration Findings

- Merge mang vào Resource Hub và giao diện Student. Resource Hub dùng danh sách Java trong RAM và metadata minh họa khởi tạo sẵn. File storage và metadata thiếu liên kết bền vững với admin.
- Các trang ba role có nguồn dữ liệu rời nhau. Admin đọc `admin_users`, `admin_posts`, `admin_reports`, còn forum và đăng nhập đọc bảng nghiệp vụ khác.
- Frontend có thao tác tạo comment, like, AI và OCR trả dữ liệu minh họa hoặc cập nhật state trước kết quả API. Một số trang phụ của giảng viên vẫn dùng dữ liệu mẫu.
- Upload chưa thể hiện đầy đủ ownership và quyền đọc file. Download ở Resource Hub dùng hành vi mở file chung, thiếu lượt tải thực.
- Auth chung và chat đã có trong working tree trước lượt V3. Implementation tiếp tục dùng chúng và giữ React routes, layout, CSS đã merge.
- Dependency hiện có gồm Spring Data JPA, SQL Server JDBC, Spring WebSocket, React, Vite và `@stomp/stompjs`. Lượt V3 tái sử dụng dependency này. Playwright phục vụ kiểm thử được cài riêng trong thư mục build được ignore.

## C. Resource Hub Fix

### Database và migration

- SQL Server tiếp tục là datasource runtime. URL, username mặc định và cơ chế nhận `DB_PASSWORD` được giữ.
- Entity `ResourceDocument` tái sử dụng bảng `admin_documents`. Repository truy vấn database, hỗ trợ keyword theo tiêu đề hoặc mã môn, category, subject và page. Page size từ 1 đến 50.
- `admin_subjects` được tái sử dụng cho cả Forum và Resource Hub. Upload chỉ chấp nhận môn tồn tại.
- Migration `post_merge_resources.sql` thêm metadata file, uploader, description, category và tags. Unique index có điều kiện chỉ áp dụng storage key khác NULL để giữ metadata cũ. Script thêm quan hệ môn học khi dữ liệu cũ thỏa ràng buộc.
- Script cũng bổ sung trạng thái và liên kết tài liệu của report, cho phép `post_id` và `comment_id` NULL với report tài liệu, cùng bảng votes chống tăng đếm khi retry.
- Script đã chạy lặp trên SQL Server thật và database test. Database chính vẫn có đủ 6 bản ghi `admin_documents` trước đó.
- Tại lúc kiểm tra, database chính ban đầu chỉ có 7 bảng admin. Sau migration có thêm `forum_votes`. Các bảng sinh viên, giảng viên, forum và chat cần được tạo từ mapping hiện tại khi backend khởi động thành công với `JPA_DDL_AUTO=update`.

### Storage và phân quyền

- `FileStorageService` phục vụ cả Resource Hub và chat với hai vùng lưu riêng. File chat giữ quan hệ nhóm và quyền riêng của nhóm.
- Hỗ trợ PDF, PNG, JPEG và DOCX, tối đa 8 MB. Kiểm tra đuôi và chữ ký nội dung, giới hạn giải nén DOCX, tên gốc và storage key an toàn. File được ghi tạm trước khi chuyển sang tên cuối.
- Metadata lưu sau khi ghi file. Transaction rollback có cleanup file. Lỗi đọc file trả lỗi thực.
- Uploader lấy từ tài khoản đã xác thực. Chủ tài liệu và admin có quyền sửa hoặc soft hide. Student và Lecturer cùng đọc các tài liệu đang hiện, có storage key hợp lệ.
- GET file kiểm tra tài khoản và visibility. Response có content type, filename UTF-8, `nosniff` và `no-store`. Download trả attachment và tăng lượt tải qua câu UPDATE nguyên tử. Preview giữ dạng inline.
- Frontend upload thật, có loading/error, tìm kiếm và lọc trên server. Download tạo tệp với tên gốc. Chủ tài liệu có thể sửa tên hoặc ẩn. Báo cáo tài liệu được lưu và xuất hiện trong admin.

### Persistence và dữ liệu cũ

- Test SQL Server đã upload PDF, kiểm tra bản ghi, đọc byte file bằng role khác và đọc lại trong JVM mới. Metadata và file còn nguyên.
- Các bản ghi admin cũ thiếu storage key được giữ, admin hiện trạng thái thiếu liên kết file. Những bản ghi này chưa đủ dữ liệu để công bố trong Resource Hub.
- Các file cũ trong `backend/uploads` được giữ. Metadata RAM của tiến trình cũ chưa có bản export để đối chiếu, vì vậy việc khôi phục cần mapping file với uploader và môn học được rà soát thủ công.

## D. Cross-role Integration

| Chức năng | Kết quả |
| --- | --- |
| Authentication | Student, Lecturer và Admin nhận JWT từ cùng bộ ký HS256. Backend kiểm tra quyền bằng Account chung. Admin giữ danh sách session để logout và hết hạn |
| Users | Admin đọc tài khoản thật từ students và lecturers. ID giảng viên trong admin có dấu âm để phân biệt. Đổi trạng thái ghi vào tài khoản thật và có hiệu lực ở lần xác thực tiếp theo |
| Subjects | Admin tạo/cập nhật môn. Student và Lecturer lấy danh sách qua `/api/subjects`. Forum và Resource Hub dùng cùng mã môn |
| Forum | Danh tính bài viết và trả lời lấy từ token. Student tạo bài, Lecturer trả lời, Student đọc được câu trả lời |
| Verified Answer | Backend giới hạn role có quyền, lưu verified vào database và trả badge từ dữ liệu thật |
| Moderation | Report bài viết, bình luận và tài liệu đi vào `comment_reports`. Admin resolve lưu trạng thái và reject bài hoặc hide tài liệu. Bài rejected được loại khỏi feed/detail và luồng xác minh |
| Votes | Lưu theo role và mã tài khoản. Like/unlike có tính idempotent, aggregate được cập nhật trong transaction có khóa bản ghi |
| Documents | Admin đọc cùng `admin_documents` mà Student/Lecturer upload. Hành động hide phản ánh ở API danh sách và file |
| Dashboard | Admin đếm tài khoản, bài, tài liệu có liên kết file và report thật. Widget Lecturer lấy danh sách tài liệu thật và hiển thị rõ phạm vi tối đa 50 tài liệu gần nhất |

Header/sidebar giảng viên dùng mã tài khoản thật và danh sách môn từ API. Các số câu trả lời, xác minh và theo dõi chưa có API đếm cá nhân được hiển thị bằng dấu `—`. Bộ lọc câu hỏi dùng đúng mã môn thay cho phép đoán môn từ chuỗi mã.

Schema tài khoản Student/Lecturer hiện có được giữ để bảo toàn các khóa ngoại. Danh tính và RBAC thống nhất qua Account. Quy trình đổi role giữa hai bảng tài khoản chưa triển khai.

## E. Real-time Group Chat

- Tạo nhóm lưu SQL Server và tự thêm OWNER trong cùng transaction. Frontend chặn gửi tạo nhóm lặp trong lúc request đang chạy.
- Public join, private membership do OWNER quản lý, leave, xem và xóa thành viên dùng database. Unique membership và client message ID xử lý trùng.
- REST gửi tin lấy sender từ JWT, kiểm tra thành viên và trạng thái tài khoản. Tin được lưu trước, sự kiện phát sau commit.
- STOMP kiểm tra JWT ở CONNECT, SUBSCRIBE, SEND và outbound delivery. Destination được allowlist. User queue chỉ phân phối cho thành viên còn hoạt động.
- Người bị xóa khỏi nhóm mất quyền đọc lịch sử, tải tệp và nhận nội dung mới. UI nhận sự kiện thu hồi quyền.
- Lịch sử phân trang bằng cursor, merge theo message ID. Draft được giữ khi offline, reconnect đồng bộ tin bị bỏ lỡ.
- Typing có giới hạn tần suất. UI có trạng thái kết nối và typing từ tài khoản khác.
- Upload REST dùng storage chung, lưu attachment metadata và liên kết message. Frontend có chọn/hủy tệp, preview ảnh, dung lượng, progress và lỗi. Download kiểm tra membership.
- Chat hiện dành cho tài khoản sinh viên theo mapping `student_id` có sẵn. Trang chat giảng viên hiện thông báo phạm vi chưa được tích hợp.

## F. Test Results

### Các lượt đã thực thi

| Lượt | Kết quả |
| --- | --- |
| Baseline backend trước V3 | PASSED, 33 test |
| Baseline frontend trước V3 | PASSED |
| Backend `mvnw.cmd -q package` sau sửa | PASSED, 39 test được phát hiện, 36 đạt, 3 SQL test bỏ qua có điều kiện, 0 failure/error |
| Frontend `npm.cmd run build` | PASSED |
| Frontend `npm.cmd run test:chat` | PASSED, 2 test |
| Oxlint cho Resource Hub, chat và API helper | PASSED |
| SQL Server phase initial | PASSED, auth ba role, môn, forum, verified, tài liệu, report, nhóm, lịch sử, vô hiệu hóa tài khoản |
| SQL Server phase restart | PASSED, JVM mới đọc lại metadata, byte PDF và lịch sử chat |
| SQL Server phase additional | PASSED, votes retry, lọc môn/keyword, download, đếm lượt tải và xử lý report tài liệu |
| Chrome E2E chat, hai browser context | PASSED, tạo/join, typing, realtime, dedupe, offline/reconnect/draft, file thật, refresh, mobile và revoke |
| Chrome E2E tài liệu, ba browser context | PASSED, upload Student, tìm/lọc server, download đúng tên và byte, preview Lecturer, report, admin hide và Student refresh |

SQL Server test sử dụng database và SQL login riêng có tên tiền tố `SAF_CodeTest_` và `SAF_Test_`. Những tài khoản `SQL_S1`, `SQL_S2`, `SQL_L1` chỉ được tạo trong database kiểm thử đó. Các kịch bản trình duyệt chạy backend trên database test này.

Sau kiểm thử, backend/Vite do lượt này mở đã được dừng. Database test `SAF_CodeTest_cf49a28696`, login `SAF_Test_cf49a28696` và hai file cấu hình chứa credential test đã được dọn. Kiểm tra lại database chính vẫn có 6 bản ghi tài liệu. Muốn chạy lại E2E cần chuẩn bị database test theo phần H.

Chứng cứ cục bộ nằm trong thư mục build được ignore gồm `backend/target/final-package.log`, `sql-initial-result.xml`, `sql-restart-result.xml`, `sql-additional-result.xml` và ảnh ở `backend/target/ui-check/`. Các artifact này có thể bị mất khi clean build.

### TC01–TC22

| Test | Trạng thái | Phạm vi và bằng chứng |
| --- | --- | --- |
| TC01 Git Safety | PASSED | Branch/HEAD/staging/stash kiểm tra trước và sau |
| TC02 Frontend Build | PASSED | Vite production build |
| TC03 Backend Tests | PASSED | 36 test mặc định đạt, bảo vệ baseline 33 |
| TC04 Resource Persistence | PASSED | SQL Server kiểm tra metadata và byte file |
| TC05 Resource Restart | PASSED | JVM khác đọc tài liệu và file từ cùng database/storage |
| TC06 Cross-role Documents | PASSED | SQL API và Chrome ba role |
| TC07 Student → Lecturer Forum | PASSED | SQL Student tạo, Lecturer đọc danh tính thật |
| TC08 Lecturer → Student Answer | PASSED | SQL Lecturer trả lời, Student đọc |
| TC09 Verified Answer | PASSED | SQL lưu verified và trả badge, role Student bị chặn |
| TC10 Admin Moderation | PASSED | SQL report bài và tài liệu, resolve và kiểm tra API đọc bị chặn |
| TC11 Create Group | PASSED | SQL và Chrome tạo nhóm |
| TC12 Join Group | PASSED | SQL/Chrome public join, test quyền private |
| TC13 Realtime Messaging | PASSED | Hai WebSocket trong integration test và hai Chrome context |
| TC14 Chat Persistence | PASSED | SQL JVM mới và Chrome refresh |
| TC15 Chat Upload | PASSED | File PDF thật, JPA và Chrome |
| TC16 Chat Download | PASSED | Download có quyền, Chrome kiểm tra tên file |
| TC17 Unauthorized File | PASSED | Integration test từ chối tài khoản ngoài nhóm |
| TC18 Unauthorized Subscription | PASSED | Interceptor test từ chối group khác và destination lạ |
| TC19 Membership Revocation | PASSED | Integration test chặn lịch sử và socket, Chrome nhận revoke |
| TC20 Connection Recovery | PASSED | Chrome offline/online, draft còn và lịch sử bù đủ |
| TC21 Data Consistency | PASSED | Auth, môn, forum, reports và tài liệu trong các workflow SQL nêu trên |
| TC22 Regression | PASSED | Bộ backend, frontend build và các E2E nêu trên. Những màn hình ngoài phạm vi này chưa được kiểm thử toàn diện |

Các vòng test ban đầu phát hiện SQL Server giữ `post_id NOT NULL` ở bảng report cũ. Migration đã bổ sung ALTER phù hợp và test SQL chạy lại đạt. Lượt browser kiểm tra bộ lọc phát hiện thiếu accessible name ổn định, select đã được gắn nhãn và chạy lại.

## G. Remaining Issues

1. Database chính cần `DB_PASSWORD` hợp lệ để khởi động backend dưới tài khoản `saf_app`. Các lượt workflow thực chạy trên database test riêng. Đăng nhập Admin cần cả `ADMIN_PASSWORD` và `CHAT_JWT_SECRET`. Sau restart Admin đăng nhập lại do session quản trị nằm trong process.
2. Sáu tài liệu admin cũ chưa có storage key/uploader đầy đủ. Cần đối chiếu file thật để import metadata được xác nhận. Metadata RAM cũ chưa có nguồn phục hồi được kiểm chứng.
3. Trang lớp học, follow giảng viên, chat giảng viên, chỉnh sửa hồ sơ giảng viên và thông báo theo người nhận chưa có luồng backend hoàn chỉnh. Trang đang mở cho phần chưa tích hợp được ghi rõ trạng thái, dữ liệu mẫu khởi tạo trong message/notification menu đã được bỏ.
4. AI Copilot, tóm tắt tài liệu và tìm kiếm OCR chưa kết nối dịch vụ. UI thông báo chưa tích hợp, OCR search trả 501. OCR history giữ nghiệp vụ hiện có. Các luồng OCR/Azure phụ thuộc cấu hình dịch vụ thật chưa được kiểm thử end-to-end trong lượt này.
5. Đổi role giữa sinh viên và giảng viên, phân công môn và mô hình Users/Roles vật lý thống nhất cần thiết kế migration riêng. Lượt này hoàn thành trạng thái active và RBAC chung trên hai bảng hiện có.
6. STOMP simple broker và registry session chạy trong một instance backend. Multi-instance cần broker và session distribution tương ứng.
7. Tệp chat đã upload nhưng người dùng hủy gửi còn ở trạng thái chưa gắn message. Chưa có tác vụ dọn theo thời hạn. File rollback do transaction lỗi có cleanup.
8. Migration chat yêu cầu bảng `students` tồn tại. Database chính cần khởi tạo schema nền từ mapping hiện tại trước khi áp dụng script chat. Chỉ chuyển sang `JPA_DDL_AUTO=validate` sau khi schema khớp đầy đủ.
9. Kiểm thử regression bao phủ các lượt ở phần F. Toàn bộ màn hình phụ và mọi kịch bản lỗi storage/network chưa được kiểm thử thủ công đầy đủ.

## H. Run Instructions

### Migration SQL Server

Tại workspace root, dùng tài khoản Windows có quyền phù hợp hoặc kết nối SQL đã được cấp. Chạy trên database đã chọn đúng.

```powershell
sqlcmd -S '127.0.0.1,1433' -E -C -b -d SmartAcademicForumDB -i .\backend\src\main\resources\db\post_merge_resources.sql
```

Script Resource Hub đã được áp dụng trên database chính của máy này. Trên database khác hoặc schema cũ, chạy trước khi phục vụ request và chạy lại sau lần khởi tạo bảng nền để áp dụng phần report/FK nếu bảng trước đó chưa có.

Sau khi `dbo.students` tồn tại, áp dụng script chat nếu schema chat chưa có hoặc cần thêm index.

```powershell
sqlcmd -S '127.0.0.1,1433' -E -C -b -d SmartAcademicForumDB -i .\backend\src\main\resources\db\chat_workspace.sql
```

### Backend

Mở PowerShell tại `backend`, cung cấp các biến từ cấu hình local của bạn.

```powershell
$env:DB_PASSWORD = '<mật khẩu SQL của saf_app>'
$env:ADMIN_PASSWORD = '<mật khẩu admin bạn chọn>'
$env:CHAT_JWT_SECRET = '<secret đang dùng, ít nhất 32 byte>'
.\mvnw.cmd spring-boot:run
```

`ADMIN_USERNAME` mặc định `admin`. Backend mặc định cổng 8080. Cấu hình `DB_URL` và `DB_USERNAME` khi môi trường khác mặc định. Dùng secret ổn định qua restart. Tài khoản Student/Lecturer cần tồn tại và active trong database được kết nối.

`RESOURCE_STORAGE_PATH` mặc định `./uploads`, `CHAT_STORAGE_PATH` mặc định `./chat-uploads`, tính theo thư mục làm việc của backend. Giữ database và hai vùng storage cùng vòng đời để đọc lại tệp sau restart.

### Frontend và test mặc định

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
# Terminal kiểm thử frontend
npm.cmd run build
npm.cmd run test:chat
# Terminal tại backend
.\mvnw.cmd -q package
```

Truy cập `http://localhost:5173/login`. Admin dùng username/password môi trường đã đặt. Student/Lecturer dùng mã và mật khẩu trong database. Dùng hai browser context hoặc hai trình duyệt để kiểm tra chat. Upload PDF rồi mở Kho tài liệu ở Lecturer và Admin để đối chiếu. Hide trong admin phải làm Student mất quyền đọc file.

### SQL Server integration test riêng

Chuẩn bị một database SQL Server test rỗng và login riêng. Bộ test tạo dữ liệu `SQL_*`, chỉ chạy trong database kiểm thử. Cung cấp URL và tài khoản test qua các biến riêng.

```powershell
$env:SAF_SQL_TEST = 'true'
$env:SAF_SQL_TEST_URL = '<JDBC URL database test riêng>'
$env:SAF_SQL_TEST_USERNAME = '<SQL test login>'
$env:SAF_SQL_TEST_PASSWORD = '<SQL test password>'
$env:SAF_SQL_PHASE = 'initial'
.\mvnw.cmd '-Dtest=SqlServerRoleIntegrationTest' test
# Áp dụng post_merge_resources.sql trên database test để kiểm tra nâng cấp schema.
$env:SAF_SQL_PHASE = 'restart'
.\mvnw.cmd '-Dtest=SqlServerRoleIntegrationTest' test
$env:SAF_SQL_PHASE = 'additional'
.\mvnw.cmd '-Dtest=SqlServerRoleIntegrationTest' test
```

Phase initial tạo fixture và dự kiến database test rỗng. Phase restart và additional dùng lại database và storage của initial. Mỗi lệnh Maven khởi động JVM mới. Trở về test mặc định bằng `Remove-Item Env:SAF_SQL_TEST` trong terminal đó.

### Browser E2E

Cần Chrome tại đường dẫn trong hai script. Chuẩn bị database test bằng phase initial, chạy backend cổng 8080 trên database test đó với storage `target/sql-*`, mật khẩu admin test và secret test khai báo trong `SqlServerRoleIntegrationTest`. Chạy Vite cổng 5173.

```powershell
# Từ workspace root, cài công cụ vào thư mục build được ignore
npm.cmd install --prefix backend/target/ui-check --no-save --package-lock=false playwright
cd backend
$env:TEST_STUDENT_A = 'SQL_S1'
$env:TEST_STUDENT_B = 'SQL_S2'
$env:TEST_LECTURER = 'SQL_L1'
$env:TEST_ACCOUNT_PASSWORD = 'test-password'
$env:TEST_ADMIN_PASSWORD = 'integration-only-password'
node ../frontend/tests/chat.e2e.cjs
node ../frontend/tests/resources.e2e.cjs
```

Script chat kích hoạt lại fixture `SQL_S1` sau bài test vô hiệu hóa tài khoản. Script tạo nhóm và file thật trong môi trường test. Những giá trị mật khẩu ở mục này chỉ thuộc fixture kiểm thử.
