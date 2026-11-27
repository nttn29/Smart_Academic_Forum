# Frontend

Chat nhóm realtime: xem [hướng dẫn backend và kiểm thử](../backend/docs/CHAT_REALTIME.md).

Ứng dụng React và Vite. Chạy trong thư mục `frontend`:

```powershell
npm.cmd install
npm.cmd run dev
```

```text
src/
├── main.jsx                 # Chọn ứng dụng theo đường dẫn
├── App.jsx                  # Diễn đàn và đăng nhập sinh viên
├── pages/
│   ├── Login/              # Màn hình đăng nhập và components riêng
│   ├── Student/            # Các trang, thành phần, modal và dữ liệu sinh viên
│   ├── GiangVien/          # Không gian giảng viên và dữ liệu liên quan
│   └── admin/              # Không gian quản trị
├── components/              # Thành phần dùng ngoài một trang cụ thể
├── services/                # Lời gọi API admin và OCR sinh viên
├── data/                    # Tài khoản demo dùng chung
├── layouts/                 # Bố cục dùng chung
├── styles/                  # CSS của từng khu vực
└── utils/                   # Tiện ích dùng chung
```

Các đường dẫn chính: `/` cho diễn đàn, `/login` cho đăng nhập, `/giang-vien` cho giảng viên và `/admin` cho quản trị.
