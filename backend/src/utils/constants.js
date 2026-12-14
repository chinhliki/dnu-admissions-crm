const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  MANAGER: 'Quản lý tuyển sinh',
  CONSULTANT: 'Cán bộ tư vấn',
  REVIEWER: 'Cán bộ kiểm duyệt',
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
  HOT: 'Nóng (Hot)',
  WARM: 'Ấm (Warm)',
  COLD: 'Lạnh (Cold)',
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
