# Hướng dẫn Deploy miễn phí lên Supabase + Render + Vercel (có sẵn HTTPS)

Hệ thống đã được cấu hình sẵn `render.yaml` và `frontend/vercel.json` để triển khai trực tuyến trong khoảng **10 phút** với chi phí **0 VNĐ**.

---

## Bước 1: Đưa mã nguồn lên GitHub
1. Tạo 01 kho lưu trữ (Repository) mới trên GitHub, ví dụ `dnu-admissions-crm`.
2. Mở terminal tại `d:\Đồ án\crm-tuyensinh` và chạy:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: DNU Admissions CRM"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/dnu-admissions-crm.git
   git push -u origin main
   ```

---

## Bước 2: Tạo CSDL PostgreSQL miễn phí trên Supabase
1. Truy cập https://supabase.com → đăng nhập bằng GitHub → **New Project** (đặt tên `dnu-crm`, chọn Region **Singapore** cho tốc độ nhanh tại Việt Nam, lưu lại mật khẩu DB).
2. Vào **Connect** (phía trên màn hình Project) → chọn mục **Session Pooler** (hỗ trợ tốt IPv4 cho Render) và sao chép chuỗi `postgresql://...` (thay `[YOUR-PASSWORD]` bằng mật khẩu DB bạn vừa đặt).
3. Đây chính là giá trị của biến **`DATABASE_URL`**.

---

## Bước 3: Deploy Backend API lên Render
1. Truy cập https://render.com → đăng nhập bằng GitHub → **New +** → **Web Service** → chọn repo `dnu-admissions-crm`.
2. Điền các thông số sau:
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm install && npx prisma db push`
   - **Start Command:** `node src/server.js`
   - **Instance Type:** `Free`
3. Trong mục **Environment Variables**, thêm:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(dán chuỗi PostgreSQL từ Supabase ở Bước 2)*
   - `JWT_SECRET` = *(chuỗi bí mật bất kỳ dài >= 32 ký tự)*
   - `CORS_ORIGINS` = `*` *(sau khi có link Vercel ở Bước 4, có thể cập nhật thành đúng link `https://...vercel.app`)*
4. Bấm **Create Web Service** và đợi build xong.
5. Mở `https://<ten-service-cua-ban>.onrender.com/api/health` thấy `{"status":"ok","database":"connected"}` là thành công!
6. **Nạp dữ liệu mẫu (chỉ chạy 1 lần):** Trên máy cá nhân, mở terminal tại `d:\Đồ án\crm-tuyensinh\backend`, chạy:
   ```powershell
   $env:DATABASE_URL="chuoi_ket_noi_supabase_cua_ban"
   npm run db:seed
   ```
   *(Ngay lập tức CSDL Supabase sẽ có sẵn 6 tài khoản cán bộ, 8 ngành ĐH Đại Nam, 26 hồ sơ mẫu gồm 4 cụm trùng lặp & 11 nhật ký chăm sóc).*

---

## Bước 4: Deploy Frontend lên Vercel
1. Truy cập https://vercel.com → đăng nhập bằng GitHub → **Add New... → Project** → chọn repo `dnu-admissions-crm`.
2. Thiết lập cấu hình:
   - **Root Directory:** bấm Edit → chọn `frontend`
   - **Framework Preset:** `Vite` (Vercel tự nhận diện)
3. Mở mục **Environment Variables**, thêm 01 biến duy nhất:
   - `VITE_API_URL` = `https://<ten-service-cua-ban>.onrender.com/api` *(nhớ có `/api` ở cuối, không có dấu `/` thừa)*
4. Bấm **Deploy**. Sau ~1 phút bạn sẽ có link chính thức `https://<ten-du-an>.vercel.app` hoạt động đầy đủ HTTPS để gửi **TS. Lê Trung Hiếu** và trình diễn bảo vệ!

> **Lưu ý khi sử dụng gói Free lâu dài (0 VNĐ, không cần thẻ tín dụng):**
> - **Vercel (Frontend):** Hoạt động 24/7, tự động có HTTPS.
> - **Render (Backend Free):** Nếu hơn **15 phút** không có truy cập, máy chủ sẽ tạm ngủ và cần khoảng **20–30 giây** ở lần mở đầu tiên để khởi động lại. Trước khi demo cho Thầy hoặc Hội đồng, hãy mở trước link `/api/health` 1 lần để đánh thức máy chủ.
> - **Supabase (PostgreSQL Free – 500 MB):** Nếu **7 ngày liên tục** không có bất kỳ truy cập nào, dự án sẽ tự tạm dừng (Pause) — chỉ cần đăng nhập Supabase bấm **Restore** là bật lại ngay không mất dữ liệu.
