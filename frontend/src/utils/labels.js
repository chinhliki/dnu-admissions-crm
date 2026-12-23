export const ROLE_META = {
  ADMIN: { label: 'IT – Quản trị hệ thống', short: 'IT Hệ thống' },
  MANAGER_L3: { label: 'QL Cấp 3 – Quản lý chung', short: 'QL Cấp 3' },
  MANAGER_L2: { label: 'QL Cấp 2 – Liên khối ngành', short: 'QL Cấp 2' },
  MANAGER_L1: { label: 'QL Cấp 1 – Khối ngành', short: 'QL Cấp 1' },
  MANAGER: { label: 'QL Cấp 3 – Quản lý chung', short: 'QL Cấp 3' },
  CONSULTANT: { label: 'TVT – Tư vấn tuyển sinh', short: 'Tư vấn (TVT)' },
  REVIEWER: { label: 'QC – Kiểm duyệt & Chất lượng', short: 'QC & Duyệt' },
};

export const ALL_MANAGER_ROLES = ['ADMIN', 'MANAGER', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1'];
export const TOP_MANAGER_ROLES = ['ADMIN', 'MANAGER', 'MANAGER_L3'];
export const REVIEW_ALLOWED_ROLES = ['ADMIN', 'MANAGER', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1', 'REVIEWER'];

export function isAnyManager(role) {
  return ALL_MANAGER_ROLES.includes(role);
}

export function isTopManager(role) {
  return TOP_MANAGER_ROLES.includes(role);
}

export function canReviewRole(role) {
  return REVIEW_ALLOWED_ROLES.includes(role);
}

export const ROUND_META = {
  1: { short: 'V1 · Làm quen', label: 'Vòng 1: Làm quen & Khám phá', cls: 'bg-slate-100 text-slate-700' },
  2: { short: 'V2 · 3 Phân', label: 'Vòng 2: 3 Phân (Ngành – Điểm – Học bổng)', cls: 'bg-blue-50 text-dnu-navy' },
  3: { short: 'V3 · 7 Chốt', label: 'Vòng 3: 7 Chốt & Nộp hồ sơ', cls: 'bg-amber-50 text-amber-800' },
  4: { short: 'V4 · Nhập học', label: 'Vòng 4: Duyệt & Nhập học', cls: 'bg-emerald-50 text-emerald-700' },
};

export const QC_LABEL_META = {
  OK_DAT_CHUAN: { label: 'Đạt chuẩn QC', cls: 'bg-emerald-50 text-emerald-700' },
  LO_HOC_PHI: { label: 'Lo học phí', cls: 'bg-amber-50 text-amber-800' },
  PHU_HUYNH_PHAN_DOI: { label: 'Phụ huynh băn khoăn', cls: 'bg-orange-50 text-orange-800' },
  THIEU_DIEM_SAN_BO: { label: 'Thiếu sàn Bộ GD&ĐT', cls: 'bg-rose-50 text-rose-700' },
  TVT_THIEU_3_PHAN: { label: 'TVT thiếu 3 Phân', cls: 'bg-rose-50 text-rose-700' },
  CHUA_CHOT_DUOC_HO_SO: { label: 'Chưa chốt nộp HS', cls: 'bg-slate-100 text-slate-700' },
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
  HOT: { label: 'Cao', cls: 'text-rose-700 bg-rose-50' },
  WARM: { label: 'Trung bình', cls: 'text-amber-700 bg-amber-50' },
  COLD: { label: 'Thấp', cls: 'text-slate-600 bg-slate-100' },
};

export const CHANNEL_META = {
  CALL: 'Gọi điện (Voice)',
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
  'Landing Page ĐH Đại Nam',
  'Cổng trực tuyến',
  'Facebook Ads',
  'TikTok Ads',
  'Tư vấn THPT',
  'Hotline',
  'Zalo OA',
  'Import Excel',
  'Trực tiếp',
  'Nhập trực tiếp',
  'Giới thiệu',
];

export const REGIONS = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];
export const PRIORITY_AREAS = ['KV1', 'KV2-NT', 'KV2', 'KV3'];
export const PRIORITY_OBJECTS = ['Không', 'UT1', 'UT2'];
export const PERSONALITY_STYLES = [
  'Hướng ngoại - Năng động',
  'Logic - Phân tích',
  'Sáng tạo - Công nghệ',
  'Sáng tạo - Truyền thông',
  'Tận tâm - Chăm sóc',
  'Quản lý - Dẫn dắt',
  'Kỷ luật - Chính xác',
  'Giao tiếp - Thấu hiểu',
  'Lập luận - Tranh biện',
];

export const DOC_CHECKLIST_ITEMS = [
  { key: 'phieuDangKy', label: 'Phiếu đăng ký thông tin thí sinh', short: 'Phiếu ĐK' },
  { key: 'hocBa', label: 'Bản sao học bạ THPT', short: 'Học bạ' },
  { key: 'cccd', label: 'Bản sao CCCD (2 mặt)', short: 'CCCD' },
  { key: 'anhThe', label: 'Ảnh thẻ cá nhân', short: 'Ảnh thẻ' },
  { key: 'giayToKhac', label: 'Giấy tờ bổ sung khác (nếu có)', short: 'Giấy tờ khác' },
];

export function getDocProgress(docChecklist, uploadedDocTypes = []) {
  const ck = docChecklist && typeof docChecklist === 'object' ? docChecklist : {};
  const uploadedSet = new Set(Array.isArray(uploadedDocTypes) ? uploadedDocTypes : []);
  const submittedItems = DOC_CHECKLIST_ITEMS.filter((item) => uploadedSet.has(item.key));
  const verifiedItems = DOC_CHECKLIST_ITEMS.filter(
    (item) => uploadedSet.has(item.key) && Boolean(ck[item.key])
  );
  const missingItems = DOC_CHECKLIST_ITEMS.filter((item) => !uploadedSet.has(item.key));
  const total = DOC_CHECKLIST_ITEMS.length;
  const submitted = submittedItems.length;
  return {
    submitted,
    verified: verifiedItems.length,
    uploaded: submitted,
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
