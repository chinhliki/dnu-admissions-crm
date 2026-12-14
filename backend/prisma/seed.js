require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { normalizePhone, normalizeCccd, normalizeEmail } = require('../src/utils/normalize');

const prisma = new PrismaClient();

async function main() {
  console.log('Đang khởi tạo dữ liệu mẫu hệ thống CRM Tuyển sinh – ĐH Đại Nam...');

  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Tạo tài khoản cán bộ nội bộ Phòng Tuyển sinh (04 vai trò)
  const usersSpec = [
    { email: 'admin@dainam.edu.vn', fullName: 'Đinh Ngọc Chính (Quản trị)', phone: '0901000001', role: 'ADMIN' },
    { email: 'quanly@dainam.edu.vn', fullName: 'Nguyễn Thị Quỳnh (Quản lý TS)', phone: '0901000002', role: 'MANAGER' },
    { email: 'tuvan1@dainam.edu.vn', fullName: 'Trần Văn Việt (Tư vấn 01)', phone: '0901000003', role: 'CONSULTANT' },
    { email: 'tuvan2@dainam.edu.vn', fullName: 'Lê Thu Hương (Tư vấn 02)', phone: '0901000004', role: 'CONSULTANT' },
    { email: 'tuvan3@dainam.edu.vn', fullName: 'Phạm Minh Tuấn (Tư vấn 03)', phone: '0901000005', role: 'CONSULTANT' },
    { email: 'duyethoso@dainam.edu.vn', fullName: 'Hoàng Lan Anh (Kiểm duyệt)', phone: '0901000006', role: 'REVIEWER' },
  ];

  const users = {};
  for (const u of usersSpec) {
    users[u.email] = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, role: u.role, phone: u.phone, isActive: true },
      create: { ...u, passwordHash },
    });
  }

  // 2. Tạo danh mục ngành học tiêu biểu tại ĐH Đại Nam
  const majorsSpec = [
    { code: '7480201', name: 'Công nghệ thông tin', faculty: 'Khoa Công nghệ thông tin', quota: 450 },
    { code: '7720101', name: 'Y khoa', faculty: 'Khoa Y', quota: 350 },
    { code: '7720201', name: 'Dược học', faculty: 'Khoa Dược', quota: 300 },
    { code: '7340101', name: 'Quản trị kinh doanh', faculty: 'Khoa Quản trị kinh doanh', quota: 400 },
    { code: '7340115', name: 'Marketing', faculty: 'Khoa Marketing', quota: 280 },
    { code: '7510605', name: 'Logistics và Quản lý chuỗi cung ứng', faculty: 'Khoa Logistics & Kinh doanh quốc tế', quota: 250 },
    { code: '7220201', name: 'Ngôn ngữ Anh', faculty: 'Khoa Ngôn ngữ và Văn hóa Anh', quota: 220 },
    { code: '7340205', name: 'Công nghệ tài chính (Fintech)', faculty: 'Khoa Tài chính - Ngân hàng', quota: 180 },
  ];

  const majors = {};
  for (const m of majorsSpec) {
    majors[m.code] = await prisma.major.upsert({
      where: { code: m.code },
      update: { name: m.name, faculty: m.faculty, quota: m.quota },
      create: m,
    });
  }

  // Chỉ seed hồ sơ mẫu nếu bảng Applicant đang trống (tránh tạo lặp khi chạy lại)
  const existingCount = await prisma.applicant.count();
  if (existingCount > 0) {
    console.log(`CSDL đã có sẵn ${existingCount} hồ sơ thí sinh. Bỏ qua tạo hồ sơ mẫu.`);
    return;
  }

  const c1 = users['tuvan1@dainam.edu.vn'];
  const c2 = users['tuvan2@dainam.edu.vn'];
  const c3 = users['tuvan3@dainam.edu.vn'];
  const rev = users['duyethoso@dainam.edu.vn'];
  const mgr = users['quanly@dainam.edu.vn'];

  const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  const next3Days = new Date(Date.now() + 3 * 24 * 3600 * 1000);

  // 3. Danh sách 26 hồ sơ mẫu (gồm 04 cụm trùng lặp có chủ ý để demo tính năng gộp hồ sơ!)
  const sampleApplicants = [
    // --- CỤM TRÙNG 1: Trùng SĐT khác định dạng (+84 vs 0) ---
    { code: 'HS-2026-0001', fullName: 'Nguyễn Minh Anh', phone: '0981234501', cccd: '001208011101', email: 'minhanh.ng@gmail.com', province: 'Hà Nội', highSchool: 'THPT Lê Quý Đôn - Hà Đông', majorCode: '7480201', source: 'Cổng trực tuyến', status: 'INTERESTED', interestLevel: 'HOT', assignedToId: c1.id, nextFollowUpAt: tomorrow, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: false, giayToKhac: false } },
    { code: 'HS-2026-0002', fullName: 'Nguyễn Minh Anh', phone: '+84 981-234-501', cccd: null, email: 'minhanh.ng@gmail.com', province: 'Hà Nội', highSchool: 'THPT Lê Quý Đôn', majorCode: '7480201', source: 'Facebook Ads', status: 'NEW', interestLevel: 'WARM', assignedToId: c2.id, nextFollowUpAt: null, interestedNote: 'Hỏi thêm về học phí ngành CNTT' },

    // --- CỤM TRÙNG 2: Trùng số CCCD nhưng dùng SĐT phụ huynh ---
    { code: 'HS-2026-0003', fullName: 'Trần Quốc Bảo', phone: '0912345602', cccd: '036208022202', email: 'quocbao.tr@gmail.com', province: 'Nam Định', highSchool: 'THPT Lê Hồng Phong', majorCode: '7720101', source: 'Tư vấn THPT', status: 'DOCS_SUBMITTED', interestLevel: 'HOT', assignedToId: c1.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: false } },
    { code: 'HS-2026-0004', fullName: 'Trần Quốc Bảo (PH)', phone: '0988777602', cccd: '036208022202', email: null, province: 'Nam Định', highSchool: 'THPT Lê Hồng Phong', majorCode: '7720101', source: 'Hotline', status: 'CONTACTING', interestLevel: 'HOT', assignedToId: c3.id, interestedNote: 'Phụ huynh gọi hỏi lại hồ sơ Y khoa' },

    // --- CỤM TRÙNG 3: Trùng Email ---
    { code: 'HS-2026-0005', fullName: 'Lê Thu Hà', phone: '0973112203', cccd: '030308033303', email: 'thuha.le2008@gmail.com', province: 'Hải Dương', highSchool: 'THPT Hồng Quang', majorCode: '7340115', source: 'Facebook Ads', status: 'NEEDS_SUPPLEMENT', interestLevel: 'HOT', assignedToId: c2.id, reviewNote: 'Thiếu trang điểm học kỳ 2 lớp 12 trong bản sao học bạ', reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: false, cccd: true, anhThe: true, giayToKhac: false } },
    { code: 'HS-2026-0006', fullName: 'Lê Thu Hà', phone: '0973112299', cccd: null, email: 'THUHA.LE2008@gmail.com', province: 'Hải Dương', highSchool: 'THPT Hồng Quang', majorCode: '7340115', source: 'Import Excel', status: 'NEW', interestLevel: 'WARM', assignedToId: null },

    // --- CỤM TRÙNG 4: 3 hồ sơ trùng cùng 1 thí sinh (SĐT + CCCD) ---
    { code: 'HS-2026-0007', fullName: 'Phạm Đức Huy', phone: '0389123404', cccd: '024208044404', email: 'duchuy.pham@gmail.com', province: 'Bắc Giang', highSchool: 'THPT Ngô Sĩ Liên', majorCode: '7480201', source: 'Cổng trực tuyến', status: 'APPROVED', interestLevel: 'HOT', assignedToId: c1.id, reviewedById: rev.id, reviewNote: 'Hồ sơ đầy đủ, hợp lệ', docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: true } },
    { code: 'HS-2026-0008', fullName: 'Phạm Đức Huy', phone: '0389.123.404', cccd: null, email: null, province: 'Bắc Giang', highSchool: null, majorCode: '7480201', source: 'Tư vấn THPT', status: 'CONTACTING', interestLevel: 'WARM', assignedToId: c2.id },
    { code: 'HS-2026-0009', fullName: 'Phạm Đức Huy', phone: '0399000404', cccd: '024208044404', email: 'duchuy.pham@gmail.com', province: 'Bắc Giang', highSchool: 'THPT Ngô Sĩ Liên', majorCode: '7510605', source: 'Import Excel', status: 'NEW', interestLevel: 'WARM', assignedToId: null },

    // --- CÁC HỒ SƠ ĐA DẠNG TRẠNG THÁI & CHƯA PHÂN CÔNG (ĐỂ TEST ROUND-ROBIN) ---
    { code: 'HS-2026-0010', fullName: 'Hoàng Lan Chi', phone: '0961595010', cccd: '001308055510', email: 'lanchi.hoang@gmail.com', province: 'Hà Nội', highSchool: 'THPT Nguyễn Huệ', majorCode: '7510605', source: 'Cổng trực tuyến', status: 'ENROLLED', interestLevel: 'HOT', assignedToId: c1.id, reviewedById: rev.id, reviewNote: 'Đã hoàn tất xác nhận nhập học', docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: true } },
    { code: 'HS-2026-0011', fullName: 'Vũ Tuấn Kiệt', phone: '0934567011', cccd: '031208055511', email: 'tuankiet.vu@gmail.com', province: 'Hải Phòng', highSchool: 'THPT Thái Phiên', majorCode: '7480201', source: 'Tư vấn THPT', status: 'ENROLLED', interestLevel: 'HOT', assignedToId: c2.id, reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: false } },
    { code: 'HS-2026-0012', fullName: 'Đỗ Ngọc Mai', phone: '0945678012', cccd: '034308055512', email: 'ngocmai.do@gmail.com', province: 'Thái Bình', highSchool: 'THPT Chuyên Thái Bình', majorCode: '7720201', source: 'Facebook Ads', status: 'APPROVED', interestLevel: 'HOT', assignedToId: c3.id, reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: true } },
    { code: 'HS-2026-0013', fullName: 'Bùi Quang Minh', phone: '0918765013', cccd: '038208055513', email: 'quangminh.bui@gmail.com', province: 'Thanh Hóa', highSchool: 'THPT Đào Duy Từ', majorCode: '7340101', source: 'Hotline', status: 'DOCS_SUBMITTED', interestLevel: 'HOT', assignedToId: c1.id, nextFollowUpAt: yesterday, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: false, giayToKhac: false } },
    { code: 'HS-2026-0014', fullName: 'Ngô Phương Thảo', phone: '0979123014', cccd: '019308055514', email: 'phuongthao.ngo@gmail.com', province: 'Thái Nguyên', highSchool: 'THPT Lương Ngọc Quyến', majorCode: '7220201', source: 'Cổng trực tuyến', status: 'NEEDS_SUPPLEMENT', interestLevel: 'WARM', assignedToId: c2.id, nextFollowUpAt: yesterday, reviewNote: 'Ảnh CCCD mặt sau bị mờ, cần chụp lại rõ nét', reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: false, anhThe: true, giayToKhac: false } },
    { code: 'HS-2026-0015', fullName: 'Đặng Gia Huy', phone: '0868123015', cccd: '037208055515', email: 'giahuy.dang@gmail.com', province: 'Ninh Bình', highSchool: 'THPT Đinh Tiên Hoàng', majorCode: '7340205', source: 'Facebook Ads', status: 'CONTACTING', interestLevel: 'WARM', assignedToId: c3.id, nextFollowUpAt: yesterday },
    { code: 'HS-2026-0016', fullName: 'Lý Khánh Linh', phone: '0982345016', cccd: '027308055516', email: 'khanhlinh.ly@gmail.com', province: 'Bắc Ninh', highSchool: 'THPT Hàn Thuyên', majorCode: '7720201', source: 'Tư vấn THPT', status: 'INTERESTED', interestLevel: 'HOT', assignedToId: c1.id, nextFollowUpAt: tomorrow },
    { code: 'HS-2026-0017', fullName: 'Trịnh Văn Nam', phone: '0904567017', cccd: '040208055517', email: 'vannam.trinh@gmail.com', province: 'Nghệ An', highSchool: 'THPT Huỳnh Thúc Kháng', majorCode: '7480201', source: 'Import Excel', status: 'APPROVED', interestLevel: 'HOT', assignedToId: c2.id, reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: false } },
    { code: 'HS-2026-0018', fullName: 'Phan Thanh Trúc', phone: '0915678018', cccd: '033308055518', email: 'thanhtruc.phan@gmail.com', province: 'Hưng Yên', highSchool: 'THPT Hưng Yên', majorCode: '7340115', source: 'Trực tiếp', status: 'DOCS_SUBMITTED', interestLevel: 'HOT', assignedToId: c3.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: false, giayToKhac: false } },
    { code: 'HS-2026-0019', fullName: 'Tạ Hoàng Long', phone: '0967890019', cccd: '026208055519', email: 'hoanglong.ta@gmail.com', province: 'Vĩnh Phúc', highSchool: 'THPT Trần Phú', majorCode: '7340101', source: 'Hotline', status: 'CLOSED', interestLevel: 'COLD', assignedToId: c2.id, reviewNote: 'Thí sinh chọn học trường khác gần nhà' },
    { code: 'HS-2026-0020', fullName: 'Vương Thị Yến', phone: '0984111020', cccd: '025308055520', email: 'yen.vuong@gmail.com', province: 'Phú Thọ', highSchool: 'THPT Việt Trì', majorCode: '7720101', source: 'Cổng trực tuyến', status: 'ENROLLED', interestLevel: 'HOT', assignedToId: c3.id, reviewedById: rev.id, docChecklist: { phieuDangKy: true, hocBa: true, cccd: true, anhThe: true, giayToKhac: true } },

    // 6 hồ sơ mới CHƯA PHÂN CÔNG (để Quản lý test nút "Phân công tự động Round-Robin")
    { code: 'HS-2026-0021', fullName: 'Nguyễn Hải Đăng', phone: '0356111021', cccd: '001208066621', email: 'haidang.ng@gmail.com', province: 'Hà Nội', highSchool: 'THPT Chương Mỹ A', majorCode: '7480201', source: 'Cổng trực tuyến', status: 'NEW', interestLevel: 'WARM', assignedToId: null, nextFollowUpAt: next3Days },
    { code: 'HS-2026-0022', fullName: 'Phùng Ngọc Diệp', phone: '0367222022', cccd: '017308066622', email: 'ngocdiep.phung@gmail.com', province: 'Hòa Bình', highSchool: 'THPT Công Nghiệp', majorCode: '7340115', source: 'Facebook Ads', status: 'NEW', interestLevel: 'HOT', assignedToId: null },
    { code: 'HS-2026-0023', fullName: 'Chu Tiến Đạt', phone: '0378333023', cccd: '035208066623', email: 'tiendat.chu@gmail.com', province: 'Hà Nam', highSchool: 'THPT Biên Hòa', majorCode: '7510605', source: 'Import Excel', status: 'NEW', interestLevel: 'WARM', assignedToId: null },
    { code: 'HS-2026-0024', fullName: 'Mai Hương Giang', phone: '0389444024', cccd: '022308066624', email: 'huonggiang.mai@gmail.com', province: 'Quảng Ninh', highSchool: 'THPT Hòn Gai', majorCode: '7220201', source: 'Tư vấn THPT', status: 'NEW', interestLevel: 'WARM', assignedToId: null },
    { code: 'HS-2026-0025', fullName: 'Kiều Xuân Trường', phone: '0391555025', cccd: '001208066625', email: 'xuantruong.kieu@gmail.com', province: 'Hà Nội', highSchool: 'THPT Ứng Hòa A', majorCode: '7340205', source: 'Facebook Ads', status: 'NEW', interestLevel: 'HOT', assignedToId: null },
    { code: 'HS-2026-0026', fullName: 'Lương Thảo Vy', phone: '0345666026', cccd: '020308066626', email: 'thaovy.luong@gmail.com', province: 'Lạng Sơn', highSchool: 'THPT Việt Bắc', majorCode: '7720201', source: 'Cổng trực tuyến', status: 'NEW', interestLevel: 'WARM', assignedToId: null },
  ];

  const createdApps = {};
  for (const item of sampleApplicants) {
    const { majorCode, ...rest } = item;
    const np = normalizePhone(rest.phone);
    const nc = normalizeCccd(rest.cccd);
    const ne = normalizeEmail(rest.email);

    const app = await prisma.applicant.create({
      data: {
        ...rest,
        phone: np,
        normalizedPhone: np,
        cccd: nc,
        normalizedCccd: nc,
        email: ne,
        normalizedEmail: ne,
        majorId: majorCode ? majors[majorCode]?.id : null,
        assignedAt: rest.assignedToId ? new Date() : null,
        reviewedAt: rest.reviewedById ? new Date() : null,
        docChecklist: rest.docChecklist || { phieuDangKy: false, hocBa: false, cccd: false, anhThe: false, giayToKhac: false },
      },
    });
    createdApps[app.code] = app;

    await prisma.statusHistory.create({
      data: {
        applicantId: app.id,
        changedById: mgr.id,
        action: 'CREATE',
        toStatus: app.status,
        reason: 'Khởi tạo hồ sơ mẫu phục vụ thực nghiệm',
      },
    });
  }

  // 4. Tạo các nhật ký chăm sóc mẫu (gồm cả nhật ký trên hồ sơ phụ để test bảo toàn khi gộp!)
  const sampleCareLogs = [
    { code: 'HS-2026-0001', consultantId: c1.id, channel: 'CALL', outcome: 'Nghe máy - Quan tâm', note: 'Thí sinh quan tâm ngành CNTT, đã tư vấn chương trình đào tạo và học bổng.', nextFollowUpAt: tomorrow },
    { code: 'HS-2026-0002', consultantId: c2.id, channel: 'ZALO', outcome: 'Đã gửi tài liệu', note: 'Đã gửi brochure giới thiệu Khoa CNTT qua Zalo cho thí sinh.', nextFollowUpAt: null },
    { code: 'HS-2026-0003', consultantId: c1.id, channel: 'CALL', outcome: 'Đã nộp đủ hồ sơ', note: 'Thí sinh xác nhận đã gửi học bạ và bản sao CCCD về Phòng Tuyển sinh.' },
    { code: 'HS-2026-0004', consultantId: c3.id, channel: 'CALL', outcome: 'Phụ huynh liên hệ', note: 'Mẹ thí sinh hỏi xác nhận tình trạng hồ sơ ngành Y khoa.' },
    { code: 'HS-2026-0005', consultantId: c2.id, channel: 'CALL', outcome: 'Nhắc bổ sung giấy tờ', note: 'Đã gọi nhắc thí sinh bổ sung trang học kỳ 2 lớp 12 trong tuần này.' },
    { code: 'HS-2026-0007', consultantId: c1.id, channel: 'DIRECT', outcome: 'Tư vấn trực tiếp', note: 'Thí sinh đến trực tiếp Phòng Tuyển sinh tham quan cơ sở vật chất và nộp hồ sơ.' },
    { code: 'HS-2026-0008', consultantId: c2.id, channel: 'CALL', outcome: 'Hẹn gọi lại', note: 'Ghi nhận tại ngày hội tư vấn THPT Ngô Sĩ Liên, thí sinh đang cân nhắc CNTT.' },
    { code: 'HS-2026-0010', consultantId: c1.id, channel: 'CALL', outcome: 'Xác nhận nhập học', note: 'Thí sinh đã hoàn tất thủ tục nhập học ngành Logistics.' },
    { code: 'HS-2026-0013', consultantId: c1.id, channel: 'ZALO', outcome: 'Chờ phản hồi', note: 'Nhắc thí sinh gửi thêm ảnh thẻ 3x4 để hoàn thiện hồ sơ.', nextFollowUpAt: yesterday },
    { code: 'HS-2026-0014', consultantId: c2.id, channel: 'CALL', outcome: 'Không nghe máy', note: 'Đã gọi 2 lần chưa bắt máy, nhắn tin Zalo nhắc chụp lại CCCD mặt sau.', nextFollowUpAt: yesterday },
    { code: 'HS-2026-0015', consultantId: c3.id, channel: 'CALL', outcome: 'Hẹn gọi lại', note: 'Thí sinh hẹn tối thứ 5 trao đổi cùng gia đình về ngành Fintech.', nextFollowUpAt: yesterday },
  ];

  for (const log of sampleCareLogs) {
    const app = createdApps[log.code];
    if (!app) continue;
    await prisma.careLog.create({
      data: {
        applicantId: app.id,
        consultantId: log.consultantId,
        channel: log.channel,
        outcome: log.outcome,
        note: log.note,
        nextFollowUpAt: log.nextFollowUpAt || null,
      },
    });
  }

  console.log('Khởi tạo thành công: 6 tài khoản cán bộ, 8 ngành ĐH Đại Nam, 26 hồ sơ mẫu (gồm 4 cụm trùng lặp) & 11 nhật ký chăm sóc!');
}

main()
  .catch((e) => {
    console.error('Lỗi seed dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
