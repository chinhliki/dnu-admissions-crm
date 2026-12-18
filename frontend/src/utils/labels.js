export const ROLE_META = {
  ADMIN: { label: 'Quản trị viên', short: 'Quản trị' },
  MANAGER: { label: 'Quản lý tuyển sinh', short: 'Quản lý' },
  CONSULTANT: { label: 'Cán bộ tư vấn', short: 'Tư vấn' },
  REVIEWER: { label: 'Cán bộ kiểm duyệt', short: 'Kiểm duyệt' },
};

export const STATUS_META = {
  NEW: { label: 'Mới tiếp nhận', dot: 'bg-slate-400', text: 'text-slate-700', hex: '#94a3b8' },
  CONTACTING: { label: 'Đang tư vấn', dot: 'bg-blue-500', text: 'text-slate-800', hex: '#3b82f6' },
  INTERESTED: { label: 'Tiềm năng', dot: 'bg-sky-500', text: 'text-slate-800', hex: '#0ea5e9' },
  DOCS_SUBMITTED: { label: 'Đã nộp hồ sơ', dot: 'bg-indigo-500', text: 'text-slate-800', hex: '#6366f1' },
  NEEDS_SUPPLEMENT: { label: 'Cần bổ sung', dot: 'bg-amber-500', text: 'text-amber-800', hex: '#d97706' },
  APPROVED: { label: 'Đã duyệt', dot: 'bg-emerald-500', text: 'text-emerald-800', hex: '#10b981' },
  ENROLLED: { label: 'Đã nhập học', dot: 'bg-green-700', text: 'text-green-800', hex: '#15803d' },
  CLOSED: { label: 'Đã đóng', dot: 'bg-rose-500', text: 'text-rose-700', hex: '#e11d48' },
};

export const INTEREST_META = {
  HOT: { label: 'Cao (Nóng)', cls: 'text-rose-700 bg-rose-50' },
  WARM: { label: 'Trung bình', cls: 'text-amber-700 bg-amber-50' },
  COLD: { label: 'Thấp', cls: 'text-slate-600 bg-slate-100' },
};

export const CHANNEL_META = {
  CALL: 'Gọi điện',
  ZALO: 'Zalo',
  SMS: 'SMS',
  EMAIL: 'Email',
  DIRECT: 'Trực tiếp',
  OTHER: 'Khác',
};

export const ACTION_META = {
  CREATE: 'Tạo hồ sơ',
  IMPORT: 'Nhập Excel',
  ASSIGN: 'Phân công',
  CARE_LOG: 'Chăm sóc',
  STATUS_CHANGE: 'Đổi trạng thái',
  REVIEW: 'Kiểm duyệt',
  MERGE: 'Gộp hồ sơ',
  UPDATE: 'Cập nhật',
  UPLOAD_DOC: 'Tải ảnh hồ sơ',
  DELETE_DOC: 'Xóa ảnh hồ sơ',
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
  { key: 'phieuDangKy', label: 'Phiếu đăng ký thông tin thí sinh', short: 'Phiếu ĐK' },
  { key: 'hocBa', label: 'Bản sao học bạ THPT', short: 'Học bạ' },
  { key: 'cccd', label: 'Bản sao CCCD (2 mặt)', short: 'CCCD' },
  { key: 'anhThe', label: 'Ảnh thẻ cá nhân', short: 'Ảnh thẻ' },
  { key: 'giayToKhac', label: 'Giấy tờ bổ sung khác (nếu có)', short: 'Giấy tờ khác' },
];

export function getDocProgress(docChecklist, uploadedDocTypes = null) {
  const ck = docChecklist && typeof docChecklist === 'object' ? docChecklist : {};
  const uploadedSet = Array.isArray(uploadedDocTypes) ? new Set(uploadedDocTypes) : null;
  const submittedItems = DOC_CHECKLIST_ITEMS.filter(
    (item) => (uploadedSet ? uploadedSet.has(item.key) : false) || Boolean(ck[item.key])
  );
  const verifiedItems = DOC_CHECKLIST_ITEMS.filter(
    (item) => Boolean(ck[item.key]) && (uploadedSet ? uploadedSet.has(item.key) : true)
  );
  const uploadedItems = uploadedSet
    ? DOC_CHECKLIST_ITEMS.filter((item) => uploadedSet.has(item.key))
    : [];
  const missingItems = DOC_CHECKLIST_ITEMS.filter(
    (item) => !((uploadedSet ? uploadedSet.has(item.key) : false) || Boolean(ck[item.key]))
  );
  const total = DOC_CHECKLIST_ITEMS.length;
  const submitted = submittedItems.length;
  return {
    submitted,
    verified: verifiedItems.length,
    uploaded: uploadedItems.length,
    total,
    pct: total > 0 ? Math.round((submitted / total) * 100) : 0,
    verifiedPct: total > 0 ? Math.round((verifiedItems.length / total) * 100) : 0,
    submittedLabels: submittedItems.map((i) => i.short),
    missingLabels: missingItems.map((i) => i.short),
  };
}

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
  return `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · ${d.toLocaleDateString('vi-VN')}`;
}
