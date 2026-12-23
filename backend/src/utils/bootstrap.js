const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const { MAJOR_GROUPS, MAJORS_56, REMOVED_LEGACY_MAJOR_MAP } = require('../data/majors59');

const DEFAULT_ROUNDS = [
  {
    roundNumber: 1,
    code: 'ROUND_1_INTRO',
    name: 'Vòng 1: Làm quen & Khám phá',
    shortLabel: 'V1 · Làm quen',
    targetConversionPct: 65,
    minPassScore: 60,
    description: 'Tiếp nhận data nóng 2k9, tìm hiểu tính cách, sở thích, điểm dự kiến, vùng miền và gia đình.',
  },
  {
    roundNumber: 2,
    code: 'ROUND_2_THREE_ANALYSIS',
    name: 'Vòng 2: 3 Phân (Ngành – Điểm – Học bổng)',
    shortLabel: 'V2 · 3 Phân',
    targetConversionPct: 50,
    minPassScore: 70,
    description: 'Phân tích 3 trụ cột: phù hợp ngành học, ngưỡng điểm Bộ GD&ĐT & ĐH Đại Nam, và chính sách học bổng.',
  },
  {
    roundNumber: 3,
    code: 'ROUND_3_SEVEN_CLOSE',
    name: 'Vòng 3: 7 Chốt & Nộp hồ sơ',
    shortLabel: 'V3 · 7 Chốt',
    targetConversionPct: 30,
    minPassScore: 75,
    description: 'Xử lý băn khoăn của thí sinh/phụ huynh bằng 7 bước chốt để đạt mục tiêu tối thiểu 30% nộp hồ sơ.',
  },
  {
    roundNumber: 4,
    code: 'ROUND_4_ENROLL',
    name: 'Vòng 4: Duyệt & Nhập học',
    shortLabel: 'V4 · Nhập học',
    targetConversionPct: 75,
    minPassScore: 80,
    description: 'Kiểm duyệt đầy đủ ảnh hồ sơ online, hoàn thiện giấy tờ và xác nhận nhập học chính thức.',
  },
];

/**
 * Tự động đồng bộ cấu trúc phòng ban 3 cấp khối ngành, 56 ngành học và cấu hình 4 vòng CRM
 * một cách an toàn (idempotent - không xóa dữ liệu thí sinh đang có).
 */
async function bootstrapSystemData() {
  try {
    // 1. Upsert 4 Khối ngành
    const groupMap = {};
    for (const g of MAJOR_GROUPS) {
      const saved = await prisma.majorGroup.upsert({
        where: { code: g.code },
        update: {
          name: g.name,
          parentLevel2: g.parentLevel2,
          parentLevel2Name: g.parentLevel2Name,
        },
        create: g,
      });
      groupMap[g.code] = saved;
    }

    // 2. Upsert đủ 56 ngành học kèm tổ hợp, điểm sàn Bộ GD&ĐT, điểm ĐH Đại Nam & học bổng
    for (const m of MAJORS_56) {
      const groupId = groupMap[m.groupCode]?.id || null;
      await prisma.major.upsert({
        where: { code: m.code },
        update: {
          name: m.name,
          faculty: m.faculty,
          quota: m.quota,
          groupId,
          combinations: m.combinations,
          minScoreMoet: m.minScoreMoet,
          minScoreDnu: m.minScoreDnu,
          minHocBaDnu: m.minHocBaDnu,
          tuitionPerTerm: m.tuitionPerTerm,
          scholarshipPolicy: m.scholarshipPolicy,
          personalityTags: m.personalityTags,
        },
        create: {
          code: m.code,
          name: m.name,
          faculty: m.faculty,
          quota: m.quota,
          groupId,
          combinations: m.combinations,
          minScoreMoet: m.minScoreMoet,
          minScoreDnu: m.minScoreDnu,
          minHocBaDnu: m.minHocBaDnu,
          tuitionPerTerm: m.tuitionPerTerm,
          scholarshipPolicy: m.scholarshipPolicy,
          personalityTags: m.personalityTags,
        },
      });
    }

    // 2b. Dọn 3 mã chuyên ngành tách lẻ cũ về đúng 56 ngành ĐH Đại Nam (không làm mất hồ sơ thí sinh)
    for (const [oldCode, targetCode] of Object.entries(REMOVED_LEGACY_MAJOR_MAP)) {
      const oldMajor = await prisma.major.findUnique({ where: { code: oldCode } });
      if (oldMajor) {
        const targetMajor = await prisma.major.findUnique({ where: { code: targetCode } });
        if (targetMajor) {
          await prisma.applicant.updateMany({
            where: { majorId: oldMajor.id },
            data: { majorId: targetMajor.id },
          });
        }
        await prisma.major.delete({ where: { id: oldMajor.id } }).catch(() => {});
      }
    }

    // 3. Khởi tạo cấu hình 4 vòng CRM nếu chưa có (giữ nguyên giá trị ngưỡng quản lý đã tự chỉnh)
    for (const r of DEFAULT_ROUNDS) {
      await prisma.roundConfig.upsert({
        where: { roundNumber: r.roundNumber },
        update: {},
        create: r,
      });
    }

    // 4. Đồng bộ tài khoản phân cấp 3 tầng khối ngành + Phòng ban Trung tâm Tuyển sinh ĐH Đại Nam
    const passwordHash = await bcrypt.hash('Password@123', 10);
    const orgUsers = [
      {
        email: 'admin@dainam.edu.vn',
        fullName: 'Đinh Ngọc Chính (IT Hệ thống)',
        phone: '0901000001',
        role: 'ADMIN',
        department: 'Phòng IT & Hạ tầng AI',
        majorGroupId: null,
        managedGroupCodes: ['KHOI_SUCKHOE', 'KHOI_CONGNGHE', 'KHOI_KINHTE', 'KHOI_XAHOI'],
      },
      {
        email: 'quanly@dainam.edu.vn',
        fullName: 'Nguyễn Thị Quỳnh (QL Cấp 3 – Chung)',
        phone: '0901000002',
        role: 'MANAGER_L3',
        department: 'Ban Quản lý Chung – Phòng Tuyển sinh (Cấp 3)',
        majorGroupId: null,
        managedGroupCodes: ['KHOI_SUCKHOE', 'KHOI_CONGNGHE', 'KHOI_KINHTE', 'KHOI_XAHOI'],
      },
      {
        email: 'ql.cap2.khoia@dainam.edu.vn',
        fullName: 'Lê Minh Khôi (QL Cấp 2 – Sức khỏe & Công nghệ)',
        phone: '0901000011',
        role: 'MANAGER_L2',
        department: 'Quản lý Liên khối Sức khỏe & Công nghệ (Cấp 2)',
        majorGroupId: groupMap.KHOI_CONGNGHE?.id || null,
        managedGroupCodes: ['KHOI_SUCKHOE', 'KHOI_CONGNGHE'],
      },
      {
        email: 'ql.cap2.khoib@dainam.edu.vn',
        fullName: 'Phạm Thị Thu Hà (QL Cấp 2 – Kinh tế & Xã hội)',
        phone: '0901000012',
        role: 'MANAGER_L2',
        department: 'Quản lý Liên khối Kinh tế & Ngôn ngữ (Cấp 2)',
        majorGroupId: groupMap.KHOI_KINHTE?.id || null,
        managedGroupCodes: ['KHOI_KINHTE', 'KHOI_XAHOI'],
      },
      {
        email: 'ql.cap1.suckhoe@dainam.edu.vn',
        fullName: 'Bùi Đức Thắng (QL Cấp 1 – Khối Sức khỏe)',
        phone: '0901000021',
        role: 'MANAGER_L1',
        department: 'Nhóm Quản lý Khối Sức khỏe (Cấp 1)',
        majorGroupId: groupMap.KHOI_SUCKHOE?.id || null,
        managedGroupCodes: ['KHOI_SUCKHOE'],
      },
      {
        email: 'ql.cap1.congnghe@dainam.edu.vn',
        fullName: 'Ngô Quốc Hưng (QL Cấp 1 – Khối Công nghệ)',
        phone: '0901000022',
        role: 'MANAGER_L1',
        department: 'Nhóm Quản lý Khối Kỹ thuật – Công nghệ (Cấp 1)',
        majorGroupId: groupMap.KHOI_CONGNGHE?.id || null,
        managedGroupCodes: ['KHOI_CONGNGHE'],
      },
      {
        email: 'ql.cap1.kinhte@dainam.edu.vn',
        fullName: 'Đỗ Hải Yến (QL Cấp 1 – Khối Kinh tế)',
        phone: '0901000023',
        role: 'MANAGER_L1',
        department: 'Nhóm Quản lý Khối Kinh tế – Kinh doanh (Cấp 1)',
        majorGroupId: groupMap.KHOI_KINHTE?.id || null,
        managedGroupCodes: ['KHOI_KINHTE'],
      },
      {
        email: 'tuvan1@dainam.edu.vn',
        fullName: 'Trần Văn Việt (TVT 01 – Công nghệ)',
        phone: '0901000003',
        role: 'CONSULTANT',
        department: 'Bộ phận Tư vấn Tuyển sinh (TVT)',
        majorGroupId: groupMap.KHOI_CONGNGHE?.id || null,
        managedGroupCodes: ['KHOI_CONGNGHE'],
      },
      {
        email: 'tuvan2@dainam.edu.vn',
        fullName: 'Lê Thu Hương (TVT 02 – Kinh tế)',
        phone: '0901000004',
        role: 'CONSULTANT',
        department: 'Bộ phận Tư vấn Tuyển sinh (TVT)',
        majorGroupId: groupMap.KHOI_KINHTE?.id || null,
        managedGroupCodes: ['KHOI_KINHTE'],
      },
      {
        email: 'tuvan3@dainam.edu.vn',
        fullName: 'Phạm Minh Tuấn (TVT 03 – Sức khỏe)',
        phone: '0901000005',
        role: 'CONSULTANT',
        department: 'Bộ phận Tư vấn Tuyển sinh (TVT)',
        majorGroupId: groupMap.KHOI_SUCKHOE?.id || null,
        managedGroupCodes: ['KHOI_SUCKHOE'],
      },
      {
        email: 'duyethoso@dainam.edu.vn',
        fullName: 'Hoàng Lan Anh (Bộ phận QC & Kiểm duyệt)',
        phone: '0901000006',
        role: 'REVIEWER',
        department: 'Bộ phận QC AI & Kiểm duyệt Hồ sơ',
        majorGroupId: null,
        managedGroupCodes: ['KHOI_SUCKHOE', 'KHOI_CONGNGHE', 'KHOI_KINHTE', 'KHOI_XAHOI'],
      },
    ];

    for (const u of orgUsers) {
      await prisma.user.upsert({
        where: { email: u.email },
        update: {
          department: u.department,
          majorGroupId: u.majorGroupId,
          managedGroupCodes: u.managedGroupCodes,
          ...(u.email === 'quanly@dainam.edu.vn' ? { role: 'MANAGER_L3', fullName: u.fullName } : {}),
        },
        create: {
          ...u,
          passwordHash,
        },
      });
    }

    console.log(`[Bootstrap] Đã đồng bộ ${MAJOR_GROUPS.length} khối ngành, ${MAJORS_56.length} ngành, 4 vòng CRM & cơ cấu 3 cấp QL.`);
  } catch (err) {
    console.error('[Bootstrap] Lỗi đồng bộ danh mục khởi tạo:', err.message);
  }
}

module.exports = { bootstrapSystemData, DEFAULT_ROUNDS };
