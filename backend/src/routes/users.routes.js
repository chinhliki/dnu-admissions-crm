const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/users - Admin & Manager xem danh sách cán bộ (kèm số hồ sơ đang phụ trách)
router.get('/', authorize('ADMIN', 'MANAGER', 'REVIEWER'), async (req, res, next) => {
  try {
    const { role, activeOnly } = req.query;
    const where = {};
    if (role) where.role = role;
    if (activeOnly === 'true') where.isActive = true;

    const users = await prisma.user.findMany({
      where,
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        lastAssignedAt: true,
        createdAt: true,
        _count: {
          select: {
            assignedApplicants: { where: { isMerged: false } },
          },
        },
      },
    });

    res.json({
      data: users.map((u) => ({
        ...u,
        assignedCount: u._count.assignedApplicants,
        _count: undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/users - Chỉ ADMIN được tạo tài khoản mới
router.post('/', authorize('ADMIN'), async (req, res, next) => {
  try {
    const { email, password, fullName, phone, role } = req.body || {};
    if (!email || !password || !fullName || !role) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ Email, mật khẩu, họ tên và vai trò.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ message: 'Email tài khoản đã tồn tại trong hệ thống.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash,
        fullName: String(fullName).trim(),
        phone: phone ? String(phone).trim() : null,
        role,
      },
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true },
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id - Chỉ ADMIN được sửa tài khoản / đổi vai trò / khóa mở
router.put('/:id', authorize('ADMIN'), async (req, res, next) => {
  try {
    const { fullName, phone, role, isActive, newPassword } = req.body || {};
    const updateData = {};
    if (fullName !== undefined) updateData.fullName = String(fullName).trim();
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
    if (role !== undefined) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (newPassword && String(newPassword).length >= 6) {
      updateData.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
