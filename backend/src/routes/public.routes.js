const express = require('express');
const prisma = require('../config/prisma');
const { MAJOR_GROUPS, MAJORS_56 } = require('../data/majors59');
const { normalizePhone, normalizeEmail } = require('../utils/normalize');
const { DEFAULT_DOC_CHECKLIST } = require('../utils/constants');

const router = express.Router();

// GET /api/public/majors - Danh mục công khai 4 Khối ngành & 56 ngành ĐH Đại Nam cho Landing Page
router.get('/majors', async (req, res, next) => {
  try {
    const [groups, majors] = await Promise.all([
      prisma.majorGroup.findMany({ orderBy: { id: 'asc' } }),
      prisma.major.findMany({
        where: { isActive: true },
        include: { group: true },
        orderBy: [{ groupId: 'asc' }, { code: 'asc' }],
      }),
    ]);

    if (!majors.length) {
      return res.json({
        data: {
          groups: MAJOR_GROUPS,
          majors: MAJORS_56,
          totalMajors: MAJORS_56.length,
        },
      });
    }

    return res.json({
      data: {
        groups,
        majors,
        totalMajors: majors.length,
      },
    });
  } catch (err) {
    // Fallback an toàn để Landing Page luôn hiển thị đủ 56 ngành
    return res.json({
      data: {
        groups: MAJOR_GROUPS,
        majors: MAJORS_56,
        totalMajors: MAJORS_56.length,
      },
    });
  }
});

// POST /api/public/register-lead - Thí sinh 2k9 đăng ký tư vấn từ Landing Page -> đẩy thẳng vào CRM
router.post('/register-lead', async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      email,
      province,
      highSchool,
      region,
      scoreTohop,
      gpaGrade12,
      majorCode,
      majorId,
      note,
    } = req.body;

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập họ và tên thí sinh.' });
    }
    const phoneNormalized = normalizePhone(phone);
    if (!phoneNormalized || phoneNormalized.length < 9) {
      return res.status(400).json({ message: 'Vui lòng nhập số điện thoại hợp lệ (10 số).' });
    }

    let resolvedMajor = null;
    if (majorId) {
      resolvedMajor = await prisma.major.findUnique({ where: { id: Number(majorId) } });
    } else if (majorCode) {
      resolvedMajor = await prisma.major.findUnique({ where: { code: String(majorCode) } });
    }

    const emailNormalized = normalizeEmail(email);

    // Tạo mã hồ sơ duy nhất
    const total = await prisma.applicant.count();
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const code = `HS-2026-${String(total + 1).padStart(4, '0')}-${randomSuffix}`;

    const existing = await prisma.applicant.findFirst({
      where: { phoneNormalized, isMerged: false },
      select: { id: true, code: true },
    });

    const created = await prisma.applicant.create({
      data: {
        code,
        fullName: String(fullName).trim(),
        phone: String(phone).trim(),
        phoneNormalized,
        email: email ? String(email).trim() : null,
        emailNormalized,
        province: province ? String(province).trim() : null,
        highSchool: highSchool ? String(highSchool).trim() : null,
        region: region || 'Miền Bắc',
        scoreTohop: scoreTohop !== undefined && scoreTohop !== '' ? Number(scoreTohop) : null,
        gpaGrade12: gpaGrade12 !== undefined && gpaGrade12 !== '' ? Number(gpaGrade12) : null,
        majorId: resolvedMajor?.id || null,
        source: 'Landing Page ĐH Đại Nam',
        status: 'NEW',
        interestLevel: 'HOT',
        currentRound: 1,
        interestedNote: note ? String(note).trim() : 'Đăng ký trực tuyến từ Landing Page Tuyển sinh ĐH Đại Nam',
        docChecklist: DEFAULT_DOC_CHECKLIST,
      },
      include: { major: true },
    });

    await prisma.activityLog.create({
      data: {
        applicantId: created.id,
        action: 'CREATE',
        detail: existing
          ? `Đăng ký từ Landing Page (cảnh báo trùng SĐT với hồ sơ ${existing.code})`
          : 'Thí sinh tự đăng ký tư vấn từ Landing Page Trường Đại học Đại Nam',
      },
    });

    return res.status(201).json({
      message: 'Đăng ký tư vấn thành công! Phòng Tuyển sinh Đại học Đại Nam sẽ liên hệ sớm nhất.',
      data: {
        code: created.code,
        fullName: created.fullName,
        majorName: created.major?.name || null,
        duplicateDetected: Boolean(existing),
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
