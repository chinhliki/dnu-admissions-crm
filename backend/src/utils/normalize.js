/**
 * Chuẩn hóa số điện thoại Việt Nam phục vụ phát hiện & xử lý trùng lặp:
 * - Loại bỏ khoảng trắng, dấu chấm, dấu gạch ngang, ngoặc đơn
 * - Chuyển đầu +84 hoặc 84 (khi độ dài >= 11) sang đầu 0
 */
function normalizePhone(raw) {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 11) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

/**
 * Chuẩn hóa số CCCD / CMND: chỉ giữ lại chữ số và chữ cái in hoa, bỏ khoảng trắng
 */
function normalizeCccd(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/[^0-9A-Za-z]/g, '').toUpperCase().trim();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Chuẩn hóa Email: cắt khoảng trắng và chuyển chữ thường
 */
function normalizeEmail(raw) {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Chuẩn hóa họ tên: bỏ khoảng trắng thừa
 */
function normalizeName(raw) {
  if (!raw) return '';
  return String(raw).trim().replace(/\s+/g, ' ');
}

/**
 * Sinh mã hồ sơ duy nhất dạng HS-2026-0001
 */
async function generateNextApplicantCode(prisma) {
  const year = new Date().getFullYear();
  const prefix = `HS-${year}-`;
  const last = await prisma.applicant.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: 'desc' },
    select: { code: true },
  });
  let nextNum = 1;
  if (last && last.code) {
    const suffix = parseInt(last.code.slice(prefix.length), 10);
    if (!Number.isNaN(suffix)) nextNum = suffix + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

module.exports = {
  normalizePhone,
  normalizeCccd,
  normalizeEmail,
  normalizeName,
  generateNextApplicantCode,
};
