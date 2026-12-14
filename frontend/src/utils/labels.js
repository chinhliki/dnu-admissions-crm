export const ROLE_META = {
  ADMIN: { label: 'Quản trị viên', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  MANAGER: { label: 'Quản lý tuyển sinh', badge: 'bg-teal-100 text-teal-800 border-teal-200' },
  CONSULTANT: { label: 'Cán bộ tư vấn', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  REVIEWER: { label: 'Cán bộ kiểm duyệt', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
};

export const STATUS_META = {
  NEW: { label: 'Hồ sơ mới', color: 'bg-slate-100 text-slate-700 border-slate-200', hex: '#64748b' },
  CONTACTING: { label: 'Đang tư vấn', color: 'bg-blue-100 text-blue-700 border-blue-200', hex: '#2563eb' },
  INTERESTED: { label: 'Tiềm năng cao', color: 'bg-cyan-100 text-cyan-800 border-cyan-200', hex: '#0891b2' },
  DOCS_SUBMITTED: { label: 'Đã nộp hồ sơ', color: 'bg-indigo-100 text-indigo-700 border-indigo-200', hex: '#4f46e5' },
  NEEDS_SUPPLEMENT: { label: 'Cần bổ sung', color: 'bg-amber-100 text-amber-800 border-amber-200', hex: '#d97706' },
  APPROVED: { label: 'Đã duyệt hợp lệ', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', hex: '#059669' },
  ENROLLED: { label: 'Đã nhập học', color: 'bg-green-100 text-green-800 border-green-300', hex: '#15803d' },
  CLOSED: { label: 'Đóng hồ sơ', color: 'bg-rose-100 text-rose-700 border-rose-200', hex: '#dc2626' },
};

export const INTEREST_META = {
  HOT: { label: 'Hot', color: 'bg-rose-100 text-rose-700 border-rose-200' },
  WARM: { label: 'Warm', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  COLD: { label: 'Cold', color: 'bg-sky-100 text-sky-700 border-sky-200' },
};

export const CHANNEL_META = {
  CALL: 'Gọi điện',
  ZALO: 'Zalo',
  SMS: 'Tin nhắn SMS',
  EMAIL: 'Email',
  DIRECT: 'Tư vấn trực tiếp',
  OTHER: 'Khác',
};

export const SOURCES = [
  'Cổng trực tuyến',
  'Facebook Ads',
  'Tư vấn THPT',
  'Hotline',
  'Import Excel',
  'Trực tiếp',
  'Nhập trực tiếp',
];

export const DOC_CHECKLIST_ITEMS = [
  { key: 'phieuDangKy', label: 'Phiếu đăng ký thông tin thí sinh' },
  { key: 'hocBa', label: 'Bản sao học bạ THPT' },
  { key: 'cccd', label: 'Bản sao CCCD (2 mặt)' },
  { key: 'anhThe', label: 'Ảnh thẻ cá nhân' },
  { key: 'giayToKhac', label: 'Giấy tờ bổ sung khác (nếu có)' },
];

export function formatDate(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
}

export function formatDateTime(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${d.toLocaleDateString('vi-VN')}`;
}
