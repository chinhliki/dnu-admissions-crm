const ROLE_LABELS = {
  ADMIN: 'IT – Quản trị hệ thống',
  MANAGER_L3: 'QL Cấp 3 – Quản lý chung',
  MANAGER_L2: 'QL Cấp 2 – Liên khối ngành',
  MANAGER_L1: 'QL Cấp 1 – Khối ngành',
  MANAGER: 'QL Cấp 3 – Quản lý chung',
  CONSULTANT: 'TVT – Tư vấn tuyển sinh',
  REVIEWER: 'QC – Kiểm duyệt & Chất lượng',
};

const STATUS_LABELS = {
  NEW: 'Hồ sơ mới',
  CONTACTING: 'Đang tư vấn',
  INTERESTED: 'Tiềm năng cao',
  DOCS_SUBMITTED: 'Đã nộp hồ sơ',
  NEEDS_SUPPLEMENT: 'Cần bổ sung giấy tờ',
  APPROVED: 'Đã kiểm duyệt hợp lệ',
  ENROLLED: 'Đã xác nhận nhập học',
  CLOSED: 'Đóng / Không theo học',
};

const INTEREST_LABELS = {
  HOT: 'Cao (Data nóng)',
  WARM: 'Trung bình',
  COLD: 'Thấp',
};

const CHANNEL_LABELS = {
  CALL: 'Gọi điện',
  ZALO: 'Zalo',
  SMS: 'Tin nhắn SMS',
  EMAIL: 'Email',
  DIRECT: 'Tư vấn trực tiếp',
  OTHER: 'Khác',
};

const DEFAULT_DOC_CHECKLIST = {
  phieuDangKy: false,
  hocBa: false,
  cccd: false,
  anhThe: false,
  giayToKhac: false,
};

module.exports = {
  ROLE_LABELS,
  STATUS_LABELS,
  INTEREST_LABELS,
  CHANNEL_LABELS,
  DEFAULT_DOC_CHECKLIST,
};
