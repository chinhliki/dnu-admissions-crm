# Hệ thống CRM Quản lý Hồ sơ Thí sinh – Phòng Tuyển sinh ĐH Đại Nam

Đồ án tốt nghiệp ngành Công nghệ thông tin – Trường Đại học Đại Nam.  
- **Sinh viên thực hiện:** Đinh Ngọc Chính (MSV: `1771020103` – Lớp `CNTT 17 - 12`)
- **Giảng viên hướng dẫn:** TS. Lê Trung Hiếu

## 1. Kiến trúc & Công nghệ
- **Frontend (`frontend/`):** ReactJS (Vite), Tailwind CSS, Axios, Chart.js, React Router.
- **Backend (`backend/`):** Node.js, Express.js, Prisma ORM, JWT, Bcrypt, Multer, ExcelJS.
- **Cơ sở dữ liệu:** PostgreSQL (5 thực thể cốt lõi: `User`, `Major`, `Applicant`, `CareLog`, `StatusHistory`).

## 2. Các nhóm chức năng cốt lõi
1. **Quản lý tập trung hồ sơ thí sinh:** Thêm/sửa/xóa, tìm kiếm đa trường, lọc theo trạng thái/ngành/cán bộ/quá hạn gọi, Import từ tệp Excel (kèm file mẫu) và Export báo cáo Excel.
2. **Phát hiện & Xử lý dữ liệu trùng lặp:** Chuẩn hóa SĐT (`+84`/`84` → `0`), CCCD, Email; cảnh báo trùng ngay khi nhập mới; gom cụm hồ sơ trùng lặp bằng Union-Find và gộp hồ sơ an toàn trong Transaction bảo toàn 100% thông tin và lịch sử chăm sóc.
3. **Phân công cán bộ tư vấn:** Phân công thủ công theo lô hoặc tự động chia đều cân bằng tải (Round-Robin) và ghi nhận lịch sử điều chuyển.
4. **Lưu lịch sử chăm sóc thí sinh:** Ghi nhận kênh liên hệ (Gọi điện, Zalo, SMS, Email, Trực tiếp), kết quả, nội dung, mức độ quan tâm (`Hot/Warm/Cold`) và lịch hẹn chăm sóc tiếp theo.
5. **Kiểm duyệt trạng thái, Phân quyền RBAC & Thống kê báo cáo:** Rà soát checklist giấy tờ hồ sơ, chuyển trạng thái có lý do bắt buộc, lưu vết thay đổi bất biến; kiểm soát quyền chặt chẽ 04 vai trò nội bộ (`ADMIN`, `MANAGER`, `CONSULTANT`, `REVIEWER`) và Dashboard biểu đồ Chart.js.

## 3. Tài khoản kiểm thử mặc định (Mật khẩu chung: `Password@123`)
| Vai trò | Email | Quyền chính |
|---|---|---|
| Quản trị viên (`ADMIN`) | `admin@dainam.edu.vn` | Toàn quyền hệ thống, quản lý tài khoản & ngành |
| Quản lý tuyển sinh (`MANAGER`) | `quanly@dainam.edu.vn` | Xem toàn bộ hồ sơ, phân công, gộp trùng, kiểm duyệt, thống kê & Excel |
| Cán bộ tư vấn (`CONSULTANT`) | `tuvan1@dainam.edu.vn` (`tuvan2`, `tuvan3`) | Chỉ xem/chăm sóc hồ sơ được phân công cho mình |
| Cán bộ kiểm duyệt (`REVIEWER`) | `duyethoso@dainam.edu.vn` | Kiểm duyệt hồ sơ, rà soát checklist, xử lý trùng lặp, xuất báo cáo |

## 4. Hướng dẫn chạy cục bộ (Local)
### Bước 1: Cấu hình Backend & CSDL PostgreSQL
```bash
cd backend
copy .env.example .env
# Sửa DATABASE_URL trong .env trỏ tới PostgreSQL cục bộ hoặc Supabase
npm install
npx prisma db push
npm run db:seed
npm run dev
```
Backend chạy tại: `http://localhost:4000` (kiểm tra `http://localhost:4000/api/health`).

### Bước 2: Chạy Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend chạy tại: `http://localhost:5173`.

## 5. Triển khai trực tuyến (Deploy miễn phí)
Xem hướng dẫn từng bước chi tiết (thao tác khoảng 10 phút) tại tệp [DEPLOY.md](./DEPLOY.md) trên bộ 03 nền tảng gói **Free lâu dài (0 VNĐ, không cần thẻ tín dụng)**:

- **Vercel (Frontend):** Miễn phí cho dự án cá nhân, hoạt động 24/7, tự động cấp chứng chỉ HTTPS.
- **Render (Backend Free):** Miễn phí lâu dài; lưu ý máy chủ sẽ tạm ngủ nếu **15 phút không có truy cập** và cần khoảng **20–30 giây** ở lần mở lại đầu tiên để khởi động. Trước khi demo cho giảng viên hoặc Hội đồng, nên mở trước link `/api/health` khoảng 1 phút.
- **Supabase (PostgreSQL Free):** Miễn phí dung lượng **500 MB**; lưu ý nếu **7 ngày liên tục không có truy cập**, dự án sẽ tự tạm dừng (Pause) — chỉ cần đăng nhập trang quản trị Supabase bấm **Restore** để bật lại mà không mất dữ liệu.
