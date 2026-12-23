const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

const JWT_SECRET = process.env.JWT_SECRET || 'dnu-crm-secret-key-2026';

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập để truy cập hệ thống.' });
    }
    const token = authHeader.slice(7).trim();
    const payload = jwt.verify(token, JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        department: true,
        majorGroupId: true,
        majorGroup: { select: { id: true, code: true, name: true } },
        managedGroupCodes: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Tài khoản không tồn tại hoặc đã bị khóa.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
}

function authorize(...allowedRoles) {
  const flatRoles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Chưa xác thực người dùng.' });
    }
    if (!flatRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Bạn không có quyền thực hiện chức năng này.',
        requiredRoles: flatRoles,
        currentRole: req.user.role,
      });
    }
    next();
  };
}

module.exports = { authenticate, authorize, JWT_SECRET };
