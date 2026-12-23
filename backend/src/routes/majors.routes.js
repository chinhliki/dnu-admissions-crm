const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middlewares/auth');
const { ALL_MANAGERS } = require('../utils/rbac');

const router = express.Router();
router.use(authenticate);

// GET /api/majors - Danh mục 56 ngành học kèm Khối ngành, tổ hợp, điểm Bộ GD&ĐT/ĐH Đại Nam & học bổng
router.get('/', async (req, res, next) => {
  try {
    const { groupCode, q } = req.query;
    const where = {};
    if (groupCode) where.group = { code: groupCode };
    if (q && String(q).trim()) {
      const term = String(q).trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { faculty: { contains: term, mode: 'insensitive' } },
        { combinations: { contains: term, mode: 'insensitive' } },
      ];
    }

    const majors = await prisma.major.findMany({
      where,
      orderBy: [{ groupId: 'asc' }, { code: 'asc' }],
      include: {
        group: { select: { id: true, code: true, name: true, parentLevel2: true, parentLevel2Name: true } },
        _count: {
          select: { applicants: { where: { isMerged: false } } },
        },
      },
    });
    res.json({
      total: majors.length,
      data: majors.map((m) => ({
        ...m,
        applicantCount: m._count.applicants,
        _count: undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/majors
router.post('/', authorize(ALL_MANAGERS), async (req, res, next) => {
  try {
    const {
      code,
      name,
      faculty,
      quota,
      groupId,
      combinations,
      minScoreMoet,
      minScoreDnu,
      minHocBaDnu,
      tuitionPerTerm,
      scholarshipPolicy,
      personalityTags,
    } = req.body || {};
    if (!code || !name || !faculty) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mã ngành, tên ngành và khoa quản lý.' });
    }
    const created = await prisma.major.create({
      data: {
        code: String(code).trim(),
        name: String(name).trim(),
        faculty: String(faculty).trim(),
        quota: Number(quota) || 0,
        groupId: groupId || null,
        combinations: combinations ? String(combinations).trim() : null,
        minScoreMoet: minScoreMoet !== undefined ? Number(minScoreMoet) : 15.0,
        minScoreDnu: minScoreDnu !== undefined ? Number(minScoreDnu) : 17.0,
        minHocBaDnu: minHocBaDnu !== undefined ? Number(minHocBaDnu) : 18.0,
        tuitionPerTerm: tuitionPerTerm !== undefined ? Number(tuitionPerTerm) : 14.0,
        scholarshipPolicy: scholarshipPolicy ? String(scholarshipPolicy).trim() : null,
        personalityTags: personalityTags ? String(personalityTags).trim() : null,
      },
    });
    res.status(201).json({ data: created });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Mã ngành đã tồn tại.' });
    }
    next(err);
  }
});

// PUT /api/majors/:id
router.put('/:id', authorize(ALL_MANAGERS), async (req, res, next) => {
  try {
    const {
      code,
      name,
      faculty,
      quota,
      groupId,
      combinations,
      minScoreMoet,
      minScoreDnu,
      minHocBaDnu,
      tuitionPerTerm,
      scholarshipPolicy,
      personalityTags,
      isActive,
    } = req.body || {};
    const updated = await prisma.major.update({
      where: { id: req.params.id },
      data: {
        ...(code !== undefined ? { code: String(code).trim() } : {}),
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(faculty !== undefined ? { faculty: String(faculty).trim() } : {}),
        ...(quota !== undefined ? { quota: Number(quota) || 0 } : {}),
        ...(groupId !== undefined ? { groupId: groupId || null } : {}),
        ...(combinations !== undefined ? { combinations: combinations ? String(combinations).trim() : null } : {}),
        ...(minScoreMoet !== undefined ? { minScoreMoet: Number(minScoreMoet) } : {}),
        ...(minScoreDnu !== undefined ? { minScoreDnu: Number(minScoreDnu) } : {}),
        ...(minHocBaDnu !== undefined ? { minHocBaDnu: Number(minHocBaDnu) } : {}),
        ...(tuitionPerTerm !== undefined ? { tuitionPerTerm: Number(tuitionPerTerm) } : {}),
        ...(scholarshipPolicy !== undefined ? { scholarshipPolicy: scholarshipPolicy ? String(scholarshipPolicy).trim() : null } : {}),
        ...(personalityTags !== undefined ? { personalityTags: personalityTags ? String(personalityTags).trim() : null } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/majors/:id
router.delete('/:id', authorize('ADMIN'), async (req, res, next) => {
  try {
    const linked = await prisma.applicant.count({ where: { majorId: req.params.id } });
    if (linked > 0) {
      return res.status(400).json({
        message: `Không thể xóa ngành học đang có ${linked} hồ sơ thí sinh liên kết.`,
      });
    }
    await prisma.major.delete({ where: { id: req.params.id } });
    res.json({ message: 'Đã xóa ngành học.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
