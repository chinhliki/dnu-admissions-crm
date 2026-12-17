const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/majors
router.get('/', async (req, res, next) => {
  try {
    const majors = await prisma.major.findMany({
      orderBy: [{ code: 'asc' }],
      include: {
        _count: {
          select: { applicants: { where: { isMerged: false } } },
        },
      },
    });
    res.json({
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
router.post('/', authorize('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const { code, name, faculty, quota } = req.body || {};
    if (!code || !name || !faculty) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mã ngành, tên ngành và khoa quản lý.' });
    }
    const created = await prisma.major.create({
      data: {
        code: String(code).trim(),
        name: String(name).trim(),
        faculty: String(faculty).trim(),
        quota: Number(quota) || 0,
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
router.put('/:id', authorize('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const { code, name, faculty, quota, isActive } = req.body || {};
    const updated = await prisma.major.update({
      where: { id: req.params.id },
      data: {
        ...(code !== undefined ? { code: String(code).trim() } : {}),
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(faculty !== undefined ? { faculty: String(faculty).trim() } : {}),
        ...(quota !== undefined ? { quota: Number(quota) || 0 } : {}),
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
