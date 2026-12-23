const express = require('express');
const multer = require('multer');
const ExcelJS = require('exceljs');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middlewares/auth');
const {
  normalizePhone,
  normalizeCccd,
  normalizeEmail,
  normalizeName,
  generateNextApplicantCode,
} = require('../utils/normalize');
const {
  STATUS_LABELS,
  INTEREST_LABELS,
  DEFAULT_DOC_CHECKLIST,
} = require('../utils/constants');
const {
  findPotentialDuplicates,
  findDuplicateClusters,
  mergeApplicants,
} = require('../services/duplicate.service');
const {
  ALL_MANAGERS,
  REVIEW_ROLES,
  buildApplicantScopeWhere,
  canAccessApplicant,
} = require('../utils/rbac');
const {
  analyzeConsultationQC,
  evaluateAdmissionEligibility,
  QC_CLASS_PROFILES,
} = require('../services/aiNlp.service');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // Giới hạn 5MB cho file Excel
});

const ALLOWED_DOC_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const DOC_TYPE_LABELS = {
  phieuDangKy: 'Phiếu đăng ký thông tin thí sinh',
  hocBa: 'Bản sao học bạ THPT',
  cccd: 'Bản sao CCCD (2 mặt)',
  anhThe: 'Ảnh thẻ cá nhân',
  giayToKhac: 'Giấy tờ bổ sung khác',
};

const uploadDocs = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 10 }, // Tối đa 3MB / tệp, tối đa 10 tệp / lượt
  fileFilter: (req, file, cb) => {
    if (ALLOWED_DOC_MIMES.has(file.mimetype)) return cb(null, true);
    const err = new Error('Chỉ hỗ trợ tệp ảnh (JPG, PNG, WebP) hoặc PDF.');
    err.status = 400;
    return cb(err);
  },
});

router.use(authenticate);

// =========================================================================
// 1. NHÓM API TRÙNG LẶP (đặt trước /:id để tránh xung đột route)
// =========================================================================

// GET /api/applicants/duplicates/groups
router.get('/duplicates/groups', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const scopeWhere = buildApplicantScopeWhere(req.user);
    const clusters = await findDuplicateClusters(scopeWhere);
    res.json({ totalGroups: clusters.length, data: clusters });
  } catch (err) {
    next(err);
  }
});

// GET /api/applicants/duplicates/merged - Xem danh sách hồ sơ đã gộp lưu vết (không xóa cứng)
router.get('/duplicates/merged', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const mergedList = await prisma.applicant.findMany({
      where: { isMerged: true },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        major: { select: { id: true, code: true, name: true } },
      },
    });
    const primaryIds = [...new Set(mergedList.map((m) => m.mergedIntoId).filter(Boolean))];
    const primaries = primaryIds.length
      ? await prisma.applicant.findMany({
          where: { id: { in: primaryIds } },
          select: { id: true, code: true, fullName: true, phone: true, status: true },
        })
      : [];
    const primaryMap = new Map(primaries.map((p) => [p.id, p]));
    const data = mergedList.map((m) => ({
      ...m,
      mergedInto: m.mergedIntoId ? primaryMap.get(m.mergedIntoId) || null : null,
    }));
    res.json({ total: data.length, data });
  } catch (err) {
    next(err);
  }
});

// POST /api/applicants/duplicates/merge
router.post('/duplicates/merge', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const { primaryId, duplicateIds, reason } = req.body || {};
    if (!primaryId || !Array.isArray(duplicateIds) || duplicateIds.length === 0) {
      return res.status(400).json({ message: 'Vui lòng chọn hồ sơ chính và ít nhất 01 hồ sơ cần gộp.' });
    }
    const result = await mergeApplicants({
      primaryId,
      duplicateIds,
      actorId: req.user.id,
      reason,
    });
    res.json({ message: 'Gộp hồ sơ trùng lặp thành công.', data: result });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
});

// =========================================================================
// 2. PHÂN CÔNG CÁN BỘ TƯ VẤN (THỦ CÔNG & TỰ ĐỘNG ROUND-ROBIN)
// =========================================================================

// POST /api/applicants/assign
router.post('/assign', authorize(ALL_MANAGERS), async (req, res, next) => {
  try {
    const { mode = 'manual', applicantIds = [], consultantId } = req.body || {};

    if (mode === 'manual') {
      if (!consultantId || !Array.isArray(applicantIds) || applicantIds.length === 0) {
        return res.status(400).json({ message: 'Vui lòng chọn danh sách hồ sơ và cán bộ tư vấn phụ trách.' });
      }
      const consultant = await prisma.user.findFirst({
        where: { id: consultantId, isActive: true, role: { in: ['CONSULTANT', 'MANAGER'] } },
      });
      if (!consultant) {
        return res.status(404).json({ message: 'Không tìm thấy cán bộ tư vấn đang hoạt động.' });
      }

      const beforeList = await prisma.applicant.findMany({
        where: { id: { in: applicantIds }, isMerged: false },
        select: { id: true, assignedToId: true, assignedTo: { select: { fullName: true } } },
      });

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await tx.applicant.updateMany({
          where: { id: { in: applicantIds }, isMerged: false },
          data: { assignedToId: consultant.id, assignedAt: now },
        });
        await tx.user.update({
          where: { id: consultant.id },
          data: { lastAssignedAt: now },
        });
        await tx.statusHistory.createMany({
          data: beforeList.map((item) => ({
            applicantId: item.id,
            changedById: req.user.id,
            action: 'ASSIGN',
            reason: item.assignedToId
              ? `Điều chuyển phụ trách từ ${item.assignedTo?.fullName || 'cán bộ cũ'} sang ${consultant.fullName}`
              : `Phân công thủ công cho cán bộ: ${consultant.fullName}`,
            metadata: {
              fromConsultantId: item.assignedToId || null,
              consultantId: consultant.id,
              mode: item.assignedToId ? 'reassign' : 'manual',
            },
          })),
        });
      });

      return res.json({
        message: `Đã phân công ${applicantIds.length} hồ sơ cho ${consultant.fullName}.`,
        assignedCount: applicantIds.length,
      });
    }

    // Chế độ tự động Round-Robin cân bằng tải
    if (mode === 'auto') {
      const consultants = await prisma.user.findMany({
        where: { role: 'CONSULTANT', isActive: true },
        include: {
          _count: { select: { assignedApplicants: { where: { isMerged: false } } } },
        },
      });
      if (consultants.length === 0) {
        return res.status(400).json({ message: 'Chưa có cán bộ tư vấn nào đang hoạt động để phân bổ.' });
      }

      const targetApplicants = await prisma.applicant.findMany({
        where: {
          isMerged: false,
          ...(applicantIds.length > 0 ? { id: { in: applicantIds } } : { assignedToId: null }),
        },
        orderBy: { createdAt: 'asc' },
        select: { id: true, code: true },
      });

      if (targetApplicants.length === 0) {
        return res.json({ message: 'Không có hồ sơ nào cần phân công tự động.', assignedCount: 0 });
      }

      // Sắp xếp cán bộ theo số hồ sơ hiện tại ít nhất → lastAssignedAt cũ nhất
      const pool = consultants.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        count: c._count.assignedApplicants,
        lastTime: c.lastAssignedAt ? c.lastAssignedAt.getTime() : 0,
      }));

      const assignments = [];
      for (const app of targetApplicants) {
        pool.sort((a, b) => (a.count - b.count) || (a.lastTime - b.lastTime));
        const chosen = pool[0];
        chosen.count += 1;
        chosen.lastTime = Date.now() + assignments.length;
        assignments.push({ applicantId: app.id, consultantId: chosen.id, consultantName: chosen.fullName });
      }

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        for (const item of assignments) {
          await tx.applicant.update({
            where: { id: item.applicantId },
            data: { assignedToId: item.consultantId, assignedAt: now },
          });
          await tx.statusHistory.create({
            data: {
              applicantId: item.applicantId,
              changedById: req.user.id,
              action: 'ASSIGN',
              reason: `Phân công tự động (Round-Robin) cho: ${item.consultantName}`,
              metadata: { consultantId: item.consultantId, mode: 'auto' },
            },
          });
        }
        const usedIds = [...new Set(assignments.map((a) => a.consultantId))];
        await tx.user.updateMany({
          where: { id: { in: usedIds } },
          data: { lastAssignedAt: now },
        });
      });

      const summary = {};
      assignments.forEach((a) => { summary[a.consultantName] = (summary[a.consultantName] || 0) + 1; });

      return res.json({
        message: `Đã phân bổ tự động ${assignments.length} hồ sơ đều cho ${Object.keys(summary).length} cán bộ tư vấn.`,
        assignedCount: assignments.length,
        distribution: summary,
      });
    }

    res.status(400).json({ message: 'Chế độ phân công không hợp lệ (chỉ hỗ trợ manual hoặc auto).' });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// 3. IMPORT / EXPORT EXCEL & TẢI FILE MẪU
// =========================================================================

// GET /api/applicants/excel/template - Tải file Excel mẫu nhập hồ sơ
router.get('/excel/template', async (req, res, next) => {
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Mau_Ho_So_Thi_Sinh');
    ws.columns = [
      { header: 'Ho_Ten', key: 'fullName', width: 26 },
      { header: 'So_Dien_Thoai', key: 'phone', width: 18 },
      { header: 'CCCD', key: 'cccd', width: 18 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Tinh_Thanh', key: 'province', width: 18 },
      { header: 'Truong_THPT', key: 'highSchool', width: 26 },
      { header: 'Ma_Nganh', key: 'majorCode', width: 14 },
      { header: 'Nguon', key: 'source', width: 18 },
      { header: 'Ghi_Chu', key: 'interestedNote', width: 28 },
    ];
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3A70' } };

    ws.addRow({
      fullName: 'Nguyễn Văn Mẫu',
      phone: '0987654321',
      cccd: '001208099999',
      email: 'mau.nguyen@gmail.com',
      province: 'Hà Nội',
      highSchool: 'THPT Quang Trung - Hà Đông',
      majorCode: '7480201',
      source: 'Import Excel',
      interestedNote: 'Quan tâm ngành CNTT',
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Mau_Import_Ho_So_Thi_Sinh_DNU.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

// POST /api/applicants/excel/import
router.post('/excel/import', authorize([...ALL_MANAGERS, 'CONSULTANT']), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Vui lòng chọn tệp Excel (.xlsx) để tải lên.' });
    }
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer);
    const ws = wb.worksheets[0];
    if (!ws) {
      return res.status(400).json({ message: 'Tệp Excel không có dữ liệu hợp lệ.' });
    }

    const majors = await prisma.major.findMany();
    const majorByCode = new Map(majors.map((m) => [m.code.toLowerCase(), m.id]));
    const majorByName = new Map(majors.map((m) => [m.name.toLowerCase(), m.id]));

    const skipDuplicates = req.body.skipDuplicates !== 'false';
    let createdCount = 0;
    let duplicateCount = 0;
    const errors = [];
    const duplicates = [];

    const rows = [];
    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // bỏ dòng tiêu đề
      const val = (idx) => {
        const cell = row.getCell(idx).value;
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'object' && cell.text) return String(cell.text).trim();
        return String(cell).trim();
      };
      rows.push({
        rowNumber,
        fullName: normalizeName(val(1)),
        phone: val(2),
        cccd: val(3),
        email: val(4),
        province: val(5),
        highSchool: val(6),
        majorRef: val(7),
        source: val(8) || 'Import Excel',
        interestedNote: val(9),
      });
    });

    for (const r of rows) {
      if (!r.fullName && !r.phone) continue;
      if (!r.fullName || !r.phone) {
        errors.push(`Dòng ${r.rowNumber}: Thiếu họ tên hoặc số điện thoại.`);
        continue;
      }

      const normalizedPhone = normalizePhone(r.phone);
      const normalizedCccd = normalizeCccd(r.cccd);
      const normalizedEmail = normalizeEmail(r.email);

      if (normalizedPhone.length < 9) {
        errors.push(`Dòng ${r.rowNumber} (${r.fullName}): Số điện thoại không hợp lệ (${r.phone}).`);
        continue;
      }

      const existing = await findPotentialDuplicates({ normalizedPhone, normalizedCccd, normalizedEmail });
      if (existing.length > 0) {
        duplicateCount += 1;
        duplicates.push({
          rowNumber: r.rowNumber,
          fullName: r.fullName,
          phone: normalizedPhone,
          matchedWith: existing.map((e) => e.code),
        });
        if (skipDuplicates) continue;
      }

      const majorId =
        majorByCode.get(r.majorRef.toLowerCase()) ||
        majorByName.get(r.majorRef.toLowerCase()) ||
        null;

      const code = await generateNextApplicantCode(prisma);
      const created = await prisma.applicant.create({
        data: {
          code,
          fullName: r.fullName,
          phone: normalizedPhone,
          normalizedPhone,
          cccd: normalizedCccd,
          normalizedCccd,
          email: normalizedEmail,
          normalizedEmail,
          province: r.province || null,
          highSchool: r.highSchool || null,
          majorId,
          source: r.source,
          interestLevel: 'HOT',
          interestedNote: r.interestedNote || null,
          assignedToId: req.user.role === 'CONSULTANT' ? req.user.id : null,
          assignedAt: req.user.role === 'CONSULTANT' ? new Date() : null,
          docChecklist: DEFAULT_DOC_CHECKLIST,
        },
      });

      await prisma.statusHistory.create({
        data: {
          applicantId: created.id,
          changedById: req.user.id,
          action: 'CREATE',
          toStatus: 'NEW',
          reason: 'Tạo hồ sơ qua Import Excel',
        },
      });
      createdCount += 1;
    }

    res.json({
      message: `Import hoàn tất: tạo mới ${createdCount} hồ sơ, phát hiện ${duplicateCount} dòng trùng lặp, ${errors.length} dòng lỗi.`,
      createdCount,
      duplicateCount,
      errorCount: errors.length,
      duplicates,
      errors,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/applicants/excel/export
router.get('/excel/export', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const { status, majorId, assignedToId, source, q } = req.query;
    const where = { isMerged: false };
    if (status) where.status = status;
    if (majorId) where.majorId = majorId;
    if (assignedToId) where.assignedToId = assignedToId;
    if (source) where.source = source;
    if (q) {
      const term = String(q).trim();
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { code: { contains: term, mode: 'insensitive' } },
        { normalizedPhone: { contains: normalizePhone(term) || term } },
      ];
    }

    const list = await prisma.applicant.findMany({
      where,
      include: {
        major: true,
        assignedTo: { select: { fullName: true } },
        documents: { select: { docType: true } },
        _count: { select: { careLogs: true, documents: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const checklistKeys = Object.keys(DEFAULT_DOC_CHECKLIST);

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Danh_Sach_Ho_So');
    ws.columns = [
      { header: 'STT', key: 'stt', width: 7 },
      { header: 'Mã hồ sơ', key: 'code', width: 15 },
      { header: 'Họ và tên', key: 'fullName', width: 25 },
      { header: 'Số điện thoại', key: 'phone', width: 15 },
      { header: 'Số CCCD', key: 'cccd', width: 16 },
      { header: 'Email', key: 'email', width: 24 },
      { header: 'Tỉnh / Thành', key: 'province', width: 16 },
      { header: 'Trường THPT', key: 'highSchool', width: 24 },
      { header: 'Ngành quan tâm', key: 'major', width: 24 },
      { header: 'Nguồn', key: 'source', width: 16 },
      { header: 'Mức độ', key: 'interest', width: 16 },
      { header: 'Trạng thái hồ sơ', key: 'status', width: 22 },
      { header: 'Mục HS đã nộp', key: 'docProgress', width: 15 },
      { header: 'Tệp ảnh HS', key: 'docFiles', width: 12 },
      { header: 'Cán bộ phụ trách', key: 'consultant', width: 22 },
      { header: 'Lượt chăm sóc', key: 'careCount', width: 14 },
      { header: 'Ngày tiếp nhận', key: 'createdAt', width: 16 },
    ];

    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3A70' } };

    list.forEach((a, idx) => {
      const uploadedSet = new Set((a.documents || []).map((d) => d.docType));
      const submittedCount = checklistKeys.filter((k) => uploadedSet.has(k)).length;
      ws.addRow({
        stt: idx + 1,
        code: a.code,
        fullName: a.fullName,
        phone: a.phone,
        cccd: a.cccd || '',
        email: a.email || '',
        province: a.province || '',
        highSchool: a.highSchool || '',
        major: a.major ? `${a.major.code} - ${a.major.name}` : '',
        source: a.source,
        interest: INTEREST_LABELS[a.interestLevel] || a.interestLevel,
        status: STATUS_LABELS[a.status] || a.status,
        docProgress: `${submittedCount}/${checklistKeys.length}`,
        docFiles: a._count.documents,
        consultant: a.assignedTo ? a.assignedTo.fullName : 'Chưa phân công',
        careCount: a._count.careLogs,
        createdAt: a.createdAt.toISOString().slice(0, 10),
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Bao_Cao_Ho_So_Thi_Sinh_DNU.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

// GET /api/applicants/excel/monthly-report - Báo cáo tổng hợp cuối tháng nhiều sheet (Vòng & Ngưỡng, 59 ngành, TVT & QC AI)
router.get('/excel/monthly-report', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const { month } = req.query;
    const scopeWhere = buildApplicantScopeWhere(req.user);
    if (month && /^\d{4}-\d{2}$/.test(String(month))) {
      const [y, m] = String(month).split('-').map(Number);
      scopeWhere.createdAt = { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
    }

    const [applicants, majors, roundConfigs, consultants] = await Promise.all([
      prisma.applicant.findMany({
        where: scopeWhere,
        include: {
          major: { include: { group: true } },
          assignedTo: { select: { id: true, fullName: true } },
          documents: { select: { docType: true } },
          _count: { select: { careLogs: true, documents: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.major.findMany({ include: { group: true }, orderBy: [{ groupId: 'asc' }, { code: 'asc' }] }),
      prisma.roundConfig.findMany({ orderBy: { roundNumber: 'asc' } }),
      prisma.user.findMany({
        where: { role: 'CONSULTANT', isActive: true },
        include: { majorGroup: true },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const total = applicants.length;
    const contacted = applicants.filter((a) => a.status !== 'NEW').length;
    const submitted = applicants.filter((a) =>
      ['DOCS_SUBMITTED', 'NEEDS_SUPPLEMENT', 'APPROVED', 'ENROLLED'].includes(a.status)
    ).length;
    const approved = applicants.filter((a) => ['APPROVED', 'ENROLLED'].includes(a.status)).length;
    const pct = (part, d = total) => (d > 0 ? Math.round((part / d) * 1000) / 10 : 0);

    const wb = new ExcelJS.Workbook();
    const styleHeader = (ws) => {
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123A6D' } };
    };

    // Sheet 1: Tổng hợp Vòng tư vấn & Ngưỡng KPI
    const ws1 = wb.addWorksheet('1_Tong_Hop_Vong_KPI');
    ws1.columns = [
      { header: 'Vòng', key: 'round', width: 10 },
      { header: 'Tên vòng nghiệp vụ', key: 'name', width: 34 },
      { header: 'Số hồ sơ đạt', key: 'count', width: 16 },
      { header: 'Tỷ lệ thực tế (%)', key: 'actualPct', width: 18 },
      { header: 'Ngưỡng mục tiêu (%)', key: 'targetPct', width: 20 },
      { header: 'Thang điểm đạt', key: 'minScore', width: 16 },
      { header: 'Đánh giá KPI', key: 'eval', width: 16 },
    ];
    styleHeader(ws1);
    roundConfigs.forEach((rc) => {
      let c = total;
      let aPct = 0;
      if (rc.roundNumber === 1) { c = contacted; aPct = pct(contacted); }
      else if (rc.roundNumber === 2) { c = applicants.filter((a) => (a.currentRound || 1) >= 2 || a.status !== 'NEW').length; aPct = pct(c); }
      else if (rc.roundNumber === 3) { c = submitted; aPct = pct(submitted); }
      else { c = approved; aPct = pct(approved, submitted || total); }
      ws1.addRow({
        round: `Vòng ${rc.roundNumber}`,
        name: rc.name,
        count: c,
        actualPct: aPct,
        targetPct: rc.targetConversionPct,
        minScore: rc.minPassScore,
        eval: aPct >= rc.targetConversionPct ? 'ĐẠT NGƯỠNG' : 'CHƯA ĐẠT',
      });
    });

    // Sheet 2: 59 Ngành theo Khối ngành
    const ws2 = wb.addWorksheet('2_Khoi_Nganh_59_Nganh');
    ws2.columns = [
      { header: 'Khối ngành', key: 'group', width: 28 },
      { header: 'Mã ngành', key: 'code', width: 14 },
      { header: 'Tên ngành', key: 'name', width: 34 },
      { header: 'Tổ hợp', key: 'comb', width: 20 },
      { header: 'Sàn Bộ GD&ĐT', key: 'moet', width: 14 },
      { header: 'Chuẩn ĐH Đại Nam', key: 'dnu', width: 16 },
      { header: 'Chỉ tiêu', key: 'quota', width: 12 },
      { header: 'Tổng HS', key: 'total', width: 12 },
      { header: 'Đã nộp HS', key: 'sub', width: 12 },
      { header: 'Đã nhập học', key: 'enr', width: 14 },
    ];
    styleHeader(ws2);
    majors.forEach((m) => {
      const mApps = applicants.filter((a) => a.majorId === m.id);
      ws2.addRow({
        group: m.group?.name || 'Chưa phân khối',
        code: m.code,
        name: m.name,
        comb: m.combinations || '',
        moet: m.minScoreMoet ?? 15,
        dnu: m.minScoreDnu ?? 17,
        quota: m.quota,
        total: mApps.length,
        sub: mApps.filter((a) => ['DOCS_SUBMITTED', 'NEEDS_SUPPLEMENT', 'APPROVED', 'ENROLLED'].includes(a.status)).length,
        enr: mApps.filter((a) => a.status === 'ENROLLED').length,
      });
    });

    // Sheet 3: Hiệu suất TVT & Điểm QC AI
    const ws3 = wb.addWorksheet('3_Hieu_Suat_TVT_QC_AI');
    ws3.columns = [
      { header: 'Cán bộ TVT', key: 'name', width: 26 },
      { header: 'Khối ngành', key: 'group', width: 24 },
      { header: 'HS được giao', key: 'assigned', width: 14 },
      { header: 'Đã tư vấn', key: 'contacted', width: 12 },
      { header: 'Đã nộp HS', key: 'sub', width: 12 },
      { header: 'Tỷ lệ nộp (%)', key: 'rate', width: 14 },
      { header: 'Đã nhập học', key: 'enr', width: 14 },
      { header: 'Điểm QC AI TB', key: 'qc', width: 16 },
    ];
    styleHeader(ws3);
    consultants.forEach((c) => {
      const cApps = applicants.filter((a) => a.assignedToId === c.id);
      const cSub = cApps.filter((a) => ['DOCS_SUBMITTED', 'NEEDS_SUPPLEMENT', 'APPROVED', 'ENROLLED'].includes(a.status)).length;
      const qcs = cApps.map((a) => a.qcScore).filter((v) => typeof v === 'number');
      ws3.addRow({
        name: c.fullName,
        group: c.majorGroup?.name || 'Toàn trường',
        assigned: cApps.length,
        contacted: cApps.filter((a) => a.status !== 'NEW').length,
        sub: cSub,
        rate: pct(cSub, cApps.length),
        enr: cApps.filter((a) => a.status === 'ENROLLED').length,
        qc: qcs.length ? Math.round((qcs.reduce((s, v) => s + v, 0) / qcs.length) * 10) / 10 : '—',
      });
    });

    // Sheet 4: Chi tiết hồ sơ 2k9
    const ws4 = wb.addWorksheet('4_Chi_Tiet_Ho_So_2k9');
    ws4.columns = [
      { header: 'Mã HS', key: 'code', width: 15 },
      { header: 'Họ tên', key: 'name', width: 24 },
      { header: 'SĐT', key: 'phone', width: 14 },
      { header: 'Vùng miền', key: 'region', width: 14 },
      { header: 'Tỉnh/TP', key: 'prov', width: 16 },
      { header: 'Điểm TH / GPA', key: 'score', width: 16 },
      { header: 'Bố / Mẹ', key: 'parents', width: 32 },
      { header: 'Ngành đăng ký', key: 'major', width: 26 },
      { header: 'Học bổng', key: 'scholar', width: 24 },
      { header: 'Vòng', key: 'round', width: 10 },
      { header: 'Trạng thái', key: 'status', width: 20 },
      { header: 'Điểm QC AI', key: 'qc', width: 12 },
      { header: 'Vấn đề QC AI', key: 'qcIssue', width: 28 },
    ];
    styleHeader(ws4);
    applicants.forEach((a) => {
      ws4.addRow({
        code: a.code,
        name: a.fullName,
        phone: a.phone,
        region: a.region || '',
        prov: a.province || '',
        score: `${a.scoreTohop ?? '—'} / ${a.gpaGrade12 ?? '—'}`,
        parents: [a.fatherName ? `Bố: ${a.fatherName}` : '', a.motherName ? `Mẹ: ${a.motherName}` : ''].filter(Boolean).join(' | '),
        major: a.major ? `${a.major.code} - ${a.major.name}` : '',
        scholar: a.scholarshipTier || '',
        round: `Vòng ${a.currentRound || 1}`,
        status: STATUS_LABELS[a.status] || a.status,
        qc: a.qcScore ?? '—',
        qcIssue: a.qcIssueLabel ? QC_CLASS_PROFILES[a.qcIssueLabel]?.title || a.qcIssueLabel : '—',
      });
    });

    const labelMonth = month && /^\d{4}-\d{2}$/.test(String(month)) ? month : 'Tong_Hop';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Bao_Cao_Thang_CRM_DNU_${labelMonth}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// 4. DANH SÁCH, TẠO MỚI, CHI TIẾT, CHĂM SÓC & KIỂM DUYỆT HỒ SƠ
// =========================================================================

// GET /api/applicants
router.get('/', async (req, res, next) => {
  try {
    const {
      q,
      status,
      majorId,
      majorGroupCode,
      currentRound,
      region,
      assignedToId,
      source,
      interestLevel,
      unassigned,
      assignedOnly,
      overdueFollowUp,
      sort = 'newest',
      page = 1,
      limit = 20,
    } = req.query;

    const where = buildApplicantScopeWhere(req.user);

    // Phân quyền dữ liệu nghiêm ngặt theo 3 cấp khối ngành & TVT
    if (req.user.role !== 'CONSULTANT') {
      if (unassigned === 'true') where.assignedToId = null;
      else if (assignedToId) where.assignedToId = assignedToId;
      else if (assignedOnly === 'true') where.assignedToId = { not: null };
    }

    if (status) {
      where.status = status;
    } else if (overdueFollowUp === 'true') {
      where.status = { notIn: ['ENROLLED', 'CLOSED'] };
    }
    if (majorId) where.majorId = majorId;
    if (majorGroupCode && ['ADMIN', 'MANAGER', 'MANAGER_L3', 'REVIEWER'].includes(req.user.role)) {
      where.major = { group: { code: majorGroupCode } };
    }
    if (currentRound) where.currentRound = parseInt(currentRound, 10) || 1;
    if (region) where.region = region;
    if (source) where.source = source;
    if (interestLevel) where.interestLevel = interestLevel;
    if (overdueFollowUp === 'true') {
      where.nextFollowUpAt = { lte: new Date() };
    }

    if (q && String(q).trim()) {
      const term = String(q).trim();
      const normPhone = normalizePhone(term);
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { code: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term } },
        ...(normPhone.length >= 4 ? [{ normalizedPhone: { contains: normPhone } }] : []),
        { cccd: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { highSchool: { contains: term, mode: 'insensitive' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    let orderBy = [{ createdAt: 'desc' }];
    if (sort === 'oldest') orderBy = [{ createdAt: 'asc' }];
    else if (sort === 'name') orderBy = [{ fullName: 'asc' }];
    else if (sort === 'followUp') orderBy = [{ nextFollowUpAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }];

    const [total, items] = await Promise.all([
      prisma.applicant.count({ where }),
      prisma.applicant.findMany({
        where,
        include: {
          major: { select: { id: true, code: true, name: true, group: { select: { code: true, name: true } } } },
          assignedTo: { select: { id: true, fullName: true, email: true } },
          documents: { select: { docType: true } },
          _count: { select: { careLogs: true, documents: true } },
        },
        orderBy,
        skip,
        take: limitNum,
      }),
    ]);

    res.json({
      data: items.map((a) => ({
        ...a,
        uploadedDocTypes: [...new Set((a.documents || []).map((d) => d.docType))],
        documents: undefined,
        careLogCount: a._count.careLogs,
        documentCount: a._count.documents,
        _count: undefined,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/applicants
router.post('/', authorize([...ALL_MANAGERS, 'CONSULTANT']), async (req, res, next) => {
  try {
    const {
      fullName,
      dob,
      birthYear = 2009,
      gender,
      phone,
      cccd,
      email,
      region,
      province,
      highSchool,
      priorityArea,
      priorityObject,
      examCombination,
      scoreTohop,
      gpaGrade12,
      fatherName,
      fatherPhone,
      fatherJob,
      motherName,
      motherPhone,
      motherJob,
      personalityStyle,
      hobbies,
      source = 'Nhập trực tiếp',
      majorId,
      interestedNote,
      interestLevel = 'HOT',
      assignedToId,
      allowDuplicate = false,
    } = req.body || {};

    if (!fullName || !phone) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ Họ và tên và Số điện thoại.' });
    }

    const normalizedPhone = normalizePhone(phone);
    if (normalizedPhone.length < 9) {
      return res.status(400).json({ message: 'Số điện thoại không hợp lệ (cần ít nhất 9-10 chữ số).' });
    }
    const normalizedCccd = normalizeCccd(cccd);
    const normalizedEmail = normalizeEmail(email);

    // Kiểm tra trùng lặp tự động trước khi tạo
    const duplicates = await findPotentialDuplicates({ normalizedPhone, normalizedCccd, normalizedEmail });
    if (duplicates.length > 0 && !allowDuplicate) {
      return res.status(409).json({
        message: 'Phát hiện hồ sơ thí sinh có thông tin định danh trùng lặp trong hệ thống!',
        duplicates,
      });
    }

    const code = await generateNextApplicantCode(prisma);
    const finalAssignedToId =
      req.user.role === 'CONSULTANT' ? req.user.id : assignedToId || null;

    let computedScholarship = null;
    if (majorId && (scoreTohop || gpaGrade12)) {
      const mObj = await prisma.major.findUnique({ where: { id: majorId }, include: { group: true } });
      if (mObj) {
        const elig = evaluateAdmissionEligibility({
          major: mObj,
          scoreTohop: Number(scoreTohop) || 0,
          gpaGrade12: Number(gpaGrade12) || 0,
          priorityArea: priorityArea || 'KV3',
          priorityObject: priorityObject || 'Không',
        });
        computedScholarship = elig.scholarshipTier;
      }
    }

    const created = await prisma.applicant.create({
      data: {
        code,
        fullName: normalizeName(fullName),
        dob: dob ? new Date(dob) : null,
        birthYear: birthYear ? Number(birthYear) : 2009,
        gender: gender || null,
        phone: normalizedPhone,
        normalizedPhone,
        cccd: normalizedCccd,
        normalizedCccd,
        email: normalizedEmail,
        normalizedEmail,
        region: region || null,
        province: province ? String(province).trim() : null,
        highSchool: highSchool ? String(highSchool).trim() : null,
        priorityArea: priorityArea || null,
        priorityObject: priorityObject || null,
        examCombination: examCombination || null,
        scoreTohop: scoreTohop !== undefined && scoreTohop !== '' ? Number(scoreTohop) : null,
        gpaGrade12: gpaGrade12 !== undefined && gpaGrade12 !== '' ? Number(gpaGrade12) : null,
        scholarshipTier: computedScholarship,
        fatherName: fatherName ? String(fatherName).trim() : null,
        fatherPhone: fatherPhone ? normalizePhone(fatherPhone) : null,
        fatherJob: fatherJob ? String(fatherJob).trim() : null,
        motherName: motherName ? String(motherName).trim() : null,
        motherPhone: motherPhone ? normalizePhone(motherPhone) : null,
        motherJob: motherJob ? String(motherJob).trim() : null,
        personalityStyle: personalityStyle ? String(personalityStyle).trim() : null,
        hobbies: hobbies ? String(hobbies).trim() : null,
        source,
        majorId: majorId || null,
        interestedNote: interestedNote ? String(interestedNote).trim() : null,
        interestLevel,
        currentRound: 1,
        assignedToId: finalAssignedToId,
        assignedAt: finalAssignedToId ? new Date() : null,
        docChecklist: DEFAULT_DOC_CHECKLIST,
      },
      include: {
        major: true,
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    await prisma.statusHistory.create({
      data: {
        applicantId: created.id,
        changedById: req.user.id,
        action: 'CREATE',
        toStatus: 'NEW',
        reason: duplicates.length > 0
          ? 'Tạo hồ sơ mới (được xác nhận bỏ qua cảnh báo trùng lặp để xử lý gộp sau)'
          : 'Tiếp nhận hồ sơ thí sinh mới',
      },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

// GET /api/applicants/:id
router.get('/:id', async (req, res, next) => {
  try {
    const applicant = await prisma.applicant.findUnique({
      where: { id: req.params.id },
      include: {
        major: { include: { group: true } },
        assignedTo: { select: { id: true, fullName: true, email: true, phone: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        careLogs: {
          include: { consultant: { select: { id: true, fullName: true, role: true } } },
          orderBy: { createdAt: 'desc' },
        },
        statusHistories: {
          include: { changedBy: { select: { id: true, fullName: true, role: true } } },
          orderBy: { createdAt: 'desc' },
        },
        documents: {
          select: {
            id: true,
            docType: true,
            fileName: true,
            mimeType: true,
            fileSize: true,
            note: true,
            createdAt: true,
            uploadedBy: { select: { id: true, fullName: true, role: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!applicant) {
      return res.status(404).json({ message: 'Không tìm thấy hồ sơ thí sinh.' });
    }

    // Kiểm tra quyền truy cập dữ liệu theo phân cấp 3 tầng & TVT
    if (!canAccessApplicant(req.user, applicant)) {
      return res.status(403).json({
        message: 'Bạn không thuộc phạm vi phân công / khối ngành để xem hồ sơ thí sinh này.',
      });
    }

    const potentialDuplicates = applicant.isMerged
      ? []
      : await findPotentialDuplicates({
          normalizedPhone: applicant.normalizedPhone,
          normalizedCccd: applicant.normalizedCccd,
          normalizedEmail: applicant.normalizedEmail,
          excludeId: applicant.id,
        });

    res.json({ data: applicant, potentialDuplicates });
  } catch (err) {
    next(err);
  }
});

// PUT /api/applicants/:id - IT, QL các cấp (theo phạm vi khối ngành) & CONSULTANT (hồ sơ được giao khi chưa duyệt/nhập học)
router.put('/:id', authorize([...ALL_MANAGERS, 'CONSULTANT']), async (req, res, next) => {
  try {
    const existing = await prisma.applicant.findUnique({
      where: { id: req.params.id },
      include: { major: { include: { group: true } } },
    });
    if (!existing) return res.status(404).json({ message: 'Không tìm thấy hồ sơ.' });

    if (!canAccessApplicant(req.user, existing)) {
      return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa hồ sơ ngoài phạm vi quản lý.' });
    }
    if (req.user.role === 'CONSULTANT' && ['APPROVED', 'ENROLLED'].includes(existing.status)) {
      return res.status(403).json({
        message: 'Hồ sơ đã kiểm duyệt hợp lệ hoặc đã nhập học. Vui lòng liên hệ Quản lý tuyển sinh nếu cần chỉnh sửa.',
      });
    }

    const {
      fullName,
      dob,
      birthYear,
      gender,
      phone,
      cccd,
      email,
      region,
      province,
      highSchool,
      priorityArea,
      priorityObject,
      examCombination,
      scoreTohop,
      gpaGrade12,
      fatherName,
      fatherPhone,
      fatherJob,
      motherName,
      motherPhone,
      motherJob,
      personalityStyle,
      hobbies,
      currentRound,
      roundScore,
      source,
      majorId,
      interestedNote,
      interestLevel,
      nextFollowUpAt,
      docChecklist,
      status,
    } = req.body || {};

    const updateData = {};
    const changedLabels = [];
    if (fullName !== undefined) {
      const cleaned = normalizeName(fullName);
      if (!cleaned) return res.status(400).json({ message: 'Họ và tên không được để trống.' });
      if (cleaned !== existing.fullName) changedLabels.push('họ tên');
      updateData.fullName = cleaned;
    }
    if (dob !== undefined) {
      updateData.dob = dob ? new Date(dob) : null;
      changedLabels.push('ngày sinh');
    }
    if (gender !== undefined) {
      if ((gender || null) !== existing.gender) changedLabels.push('giới tính');
      updateData.gender = gender || null;
    }
    if (phone !== undefined) {
      const np = normalizePhone(phone);
      if (np.length < 9) {
        return res.status(400).json({ message: 'Số điện thoại không hợp lệ (cần tối thiểu 9 chữ số).' });
      }
      if (np !== existing.normalizedPhone) changedLabels.push('SĐT');
      updateData.phone = np;
      updateData.normalizedPhone = np;
    }
    if (cccd !== undefined) {
      const nc = normalizeCccd(cccd);
      if (nc !== existing.normalizedCccd) changedLabels.push('CCCD');
      updateData.cccd = nc;
      updateData.normalizedCccd = nc;
    }
    if (email !== undefined) {
      const ne = normalizeEmail(email);
      if (ne !== existing.normalizedEmail) changedLabels.push('email');
      updateData.email = ne;
      updateData.normalizedEmail = ne;
    }
    if (province !== undefined) {
      const pv = province ? String(province).trim() : null;
      if (pv !== existing.province) changedLabels.push('tỉnh/TP');
      updateData.province = pv;
    }
    if (highSchool !== undefined) {
      const hs = highSchool ? String(highSchool).trim() : null;
      if (hs !== existing.highSchool) changedLabels.push('trường THPT');
      updateData.highSchool = hs;
    }
    if (source !== undefined) {
      if (source !== existing.source) changedLabels.push('nguồn');
      updateData.source = source;
    }
    if (majorId !== undefined) {
      const mj = majorId || null;
      if (mj !== existing.majorId) changedLabels.push('ngành quan tâm');
      updateData.majorId = mj;
    }
    if (interestedNote !== undefined) {
      updateData.interestedNote = interestedNote ? String(interestedNote).trim() : null;
    }
    if (interestLevel !== undefined) updateData.interestLevel = interestLevel;
    if (nextFollowUpAt !== undefined) updateData.nextFollowUpAt = nextFollowUpAt ? new Date(nextFollowUpAt) : null;
    if (docChecklist !== undefined) updateData.docChecklist = docChecklist;
    if (birthYear !== undefined) updateData.birthYear = birthYear ? Number(birthYear) : 2009;
    if (region !== undefined) updateData.region = region || null;
    if (priorityArea !== undefined) updateData.priorityArea = priorityArea || null;
    if (priorityObject !== undefined) updateData.priorityObject = priorityObject || null;
    if (examCombination !== undefined) updateData.examCombination = examCombination || null;
    if (scoreTohop !== undefined) updateData.scoreTohop = scoreTohop !== '' && scoreTohop !== null ? Number(scoreTohop) : null;
    if (gpaGrade12 !== undefined) updateData.gpaGrade12 = gpaGrade12 !== '' && gpaGrade12 !== null ? Number(gpaGrade12) : null;
    if (fatherName !== undefined) updateData.fatherName = fatherName ? String(fatherName).trim() : null;
    if (fatherPhone !== undefined) updateData.fatherPhone = fatherPhone ? normalizePhone(fatherPhone) : null;
    if (fatherJob !== undefined) updateData.fatherJob = fatherJob ? String(fatherJob).trim() : null;
    if (motherName !== undefined) updateData.motherName = motherName ? String(motherName).trim() : null;
    if (motherPhone !== undefined) updateData.motherPhone = motherPhone ? normalizePhone(motherPhone) : null;
    if (motherJob !== undefined) updateData.motherJob = motherJob ? String(motherJob).trim() : null;
    if (personalityStyle !== undefined) updateData.personalityStyle = personalityStyle ? String(personalityStyle).trim() : null;
    if (hobbies !== undefined) updateData.hobbies = hobbies ? String(hobbies).trim() : null;
    if (currentRound !== undefined) updateData.currentRound = Math.min(4, Math.max(1, Number(currentRound) || 1));
    if (roundScore !== undefined) updateData.roundScore = roundScore !== '' && roundScore !== null ? Number(roundScore) : null;

    // Tự động tính lại học bổng nếu có thay đổi điểm hoặc ngành
    const effMajorId = majorId !== undefined ? majorId : existing.majorId;
    const effScore = updateData.scoreTohop !== undefined ? updateData.scoreTohop : existing.scoreTohop;
    const effGpa = updateData.gpaGrade12 !== undefined ? updateData.gpaGrade12 : existing.gpaGrade12;
    if (effMajorId && (effScore || effGpa)) {
      const mObj = await prisma.major.findUnique({ where: { id: effMajorId }, include: { group: true } });
      if (mObj) {
        const elig = evaluateAdmissionEligibility({
          major: mObj,
          scoreTohop: effScore || 0,
          gpaGrade12: effGpa || 0,
          priorityArea: updateData.priorityArea ?? existing.priorityArea ?? 'KV3',
          priorityObject: updateData.priorityObject ?? existing.priorityObject ?? 'Không',
        });
        updateData.scholarshipTier = elig.scholarshipTier;
      }
    }

    // Tư vấn viên chỉ được chuyển các trạng thái tư vấn/nộp hồ sơ, không tự duyệt APPROVED/ENROLLED
    if (status !== undefined && status !== existing.status) {
      if (req.user.role === 'CONSULTANT' && ['APPROVED', 'ENROLLED'].includes(status)) {
        return res.status(403).json({ message: 'Cán bộ tư vấn không có quyền duyệt hợp lệ hoặc xác nhận nhập học.' });
      }
      updateData.status = status;
    }

    const updated = await prisma.applicant.update({
      where: { id: existing.id },
      data: updateData,
      include: { major: true, assignedTo: { select: { id: true, fullName: true } } },
    });

    if (updateData.status && updateData.status !== existing.status) {
      await prisma.statusHistory.create({
        data: {
          applicantId: existing.id,
          changedById: req.user.id,
          action: 'STATUS_CHANGE',
          fromStatus: existing.status,
          toStatus: updateData.status,
          reason: 'Cập nhật trạng thái hồ sơ',
        },
      });
    } else if (changedLabels.length > 0) {
      await prisma.statusHistory.create({
        data: {
          applicantId: existing.id,
          changedById: req.user.id,
          action: 'UPDATE',
          fromStatus: existing.status,
          toStatus: existing.status,
          reason: `Cập nhật thông tin hồ sơ (${[...new Set(changedLabels)].join(', ')})`,
        },
      });
    }

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/applicants/:id/care-logs - Lưu lịch sử chăm sóc (kèm voice/chat transcript) & chạy AI QC NLP tự động
router.post('/:id/care-logs', authorize([...ALL_MANAGERS, 'CONSULTANT']), async (req, res, next) => {
  try {
    const applicant = await prisma.applicant.findUnique({
      where: { id: req.params.id },
      include: { major: { include: { group: true } } },
    });
    if (!applicant || applicant.isMerged) {
      return res.status(404).json({ message: 'Không tìm thấy hồ sơ thí sinh.' });
    }
    if (!canAccessApplicant(req.user, applicant)) {
      return res.status(403).json({ message: 'Bạn không có quyền ghi nhật ký chăm sóc hồ sơ này.' });
    }

    const {
      channel = 'CALL',
      roundNumber,
      outcome,
      note,
      transcript = '',
      nextFollowUpAt,
      interestLevel,
      newStatus,
    } = req.body || {};
    if (!outcome || !note) {
      return res.status(400).json({ message: 'Vui lòng nhập kết quả liên hệ và nội dung ghi chú chăm sóc.' });
    }

    const effRound = Math.min(4, Math.max(1, Number(roundNumber) || applicant.currentRound || 1));

    // Chạy AI NLP (TF-IDF + Cosine Similarity) chấm điểm QC cuộc tư vấn & gợi ý hành động tiếp theo
    const qcResult = analyzeConsultationQC({
      text: `${note} ${transcript}`.trim(),
      outcome,
      roundNumber: effRound,
      applicant,
    });

    const result = await prisma.$transaction(async (tx) => {
      const log = await tx.careLog.create({
        data: {
          applicantId: applicant.id,
          consultantId: req.user.id,
          channel,
          roundNumber: effRound,
          outcome: String(outcome).trim(),
          note: String(note).trim(),
          transcript: transcript ? String(transcript).trim() : null,
          qcScore: qcResult.qcScore,
          qcIssueLabel: qcResult.qcIssueLabel,
          qcAnalysis: qcResult,
          nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null,
        },
        include: { consultant: { select: { id: true, fullName: true, role: true } } },
      });

      const appUpdate = {
        currentRound: Math.max(applicant.currentRound || 1, effRound),
        roundScore: qcResult.qcScore,
        qcScore: qcResult.qcScore,
        qcIssueLabel: qcResult.qcIssueLabel,
        aiNextAction: qcResult.recommendation,
        predictedSubmitProb: qcResult.submitProbability,
      };
      if (nextFollowUpAt !== undefined) appUpdate.nextFollowUpAt = nextFollowUpAt ? new Date(nextFollowUpAt) : null;
      if (interestLevel) appUpdate.interestLevel = interestLevel;

      // Tự động chuyển NEW -> CONTACTING khi có lượt chăm sóc đầu tiên
      const computedStatus =
        newStatus && !['APPROVED', 'ENROLLED'].includes(newStatus)
          ? newStatus
          : applicant.status === 'NEW'
          ? 'CONTACTING'
          : null;

      if (computedStatus && computedStatus !== applicant.status) {
        appUpdate.status = computedStatus;
        await tx.statusHistory.create({
          data: {
            applicantId: applicant.id,
            changedById: req.user.id,
            action: 'STATUS_CHANGE',
            fromStatus: applicant.status,
            toStatus: computedStatus,
            reason: `Cập nhật sau chăm sóc Vòng ${effRound} (${outcome})`,
          },
        });
      }

      await tx.applicant.update({ where: { id: applicant.id }, data: appUpdate });
      return log;
    });

    res.status(201).json({ data: result, qcAnalysis: qcResult });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/applicants/:id/review - Kiểm duyệt hồ sơ & cập nhật trạng thái
router.patch('/:id/review', authorize(REVIEW_ROLES), async (req, res, next) => {
  try {
    const applicant = await prisma.applicant.findUnique({
      where: { id: req.params.id },
      include: { documents: { select: { docType: true } } },
    });
    if (!applicant || applicant.isMerged) {
      return res.status(404).json({ message: 'Không tìm thấy hồ sơ thí sinh.' });
    }

    const { status, docChecklist, reviewNote } = req.body || {};
    if (!status) {
      return res.status(400).json({ message: 'Vui lòng chọn trạng thái kiểm duyệt.' });
    }
    if (['NEEDS_SUPPLEMENT', 'CLOSED'].includes(status) && (!reviewNote || !String(reviewNote).trim())) {
      return res.status(400).json({ message: 'Vui lòng nhập lý do cụ thể khi yêu cầu bổ sung giấy tờ hoặc đóng hồ sơ.' });
    }

    // Bắt buộc: chỉ được đánh dấu tích xác nhận các mục đã có ảnh/tệp hồ sơ tải lên
    let validatedChecklist = docChecklist;
    if (docChecklist && typeof docChecklist === 'object') {
      const uploadedTypes = new Set((applicant.documents || []).map((d) => d.docType));
      const missingImageKeys = Object.entries(docChecklist)
        .filter(([k, val]) => val === true && !uploadedTypes.has(k))
        .map(([k]) => DOC_TYPE_LABELS[k] || k);

      if (missingImageKeys.length > 0) {
        return res.status(400).json({
          message: `Chỉ được đánh dấu tích kiểm duyệt cho các mục đã có ảnh/tệp hồ sơ tải lên. Mục chưa có ảnh: ${missingImageKeys.join(', ')}.`,
        });
      }
      validatedChecklist = docChecklist;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const app = await tx.applicant.update({
        where: { id: applicant.id },
        data: {
          status,
          ...(validatedChecklist !== undefined ? { docChecklist: validatedChecklist } : {}),
          reviewNote: reviewNote ? String(reviewNote).trim() : null,
          reviewedById: req.user.id,
          reviewedAt: new Date(),
        },
        include: {
          major: true,
          assignedTo: { select: { id: true, fullName: true } },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.statusHistory.create({
        data: {
          applicantId: applicant.id,
          changedById: req.user.id,
          action: 'REVIEW',
          fromStatus: applicant.status,
          toStatus: status,
          reason: reviewNote ? String(reviewNote).trim() : `Kiểm duyệt chuyển trạng thái sang ${STATUS_LABELS[status] || status}`,
          metadata: { docChecklist: validatedChecklist },
        },
      });

      return app;
    });

    res.json({ message: 'Cập nhật kiểm duyệt hồ sơ thành công.', data: updated });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// 5. UPLOAD, XEM & XÓA ẢNH HỒ SƠ NỘP XÉT TUYỂN ONLINE
// =========================================================================

// POST /api/applicants/:id/documents - Chỉ IT & QL các cấp (Tư vấn viên & QC chỉ xem ảnh)
router.post(
  '/:id/documents',
  authorize(ALL_MANAGERS),
  uploadDocs.array('files', 10),
  async (req, res, next) => {
    try {
      const applicant = await prisma.applicant.findUnique({ where: { id: req.params.id } });
      if (!applicant || applicant.isMerged) {
        return res.status(404).json({ message: 'Không tìm thấy hồ sơ thí sinh.' });
      }

      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({ message: 'Vui lòng chọn ít nhất 01 ảnh hoặc tệp PDF hồ sơ.' });
      }

      const docType = DOC_TYPE_LABELS[req.body?.docType] ? req.body.docType : 'giayToKhac';
      const note = req.body?.note ? String(req.body.note).trim() : null;
      const markSubmitted = req.body?.markSubmitted === 'true';

      const createdDocs = await prisma.$transaction(async (tx) => {
        const saved = [];
        for (const f of files) {
          // Chuyển tên file UTF-8 an toàn từ multer (latin1 -> utf8)
          const safeName = Buffer.from(f.originalname || 'ho_so.jpg', 'latin1').toString('utf8');
          const doc = await tx.applicantDocument.create({
            data: {
              applicantId: applicant.id,
              docType,
              fileName: safeName,
              mimeType: f.mimetype,
              fileSize: f.size,
              fileData: f.buffer,
              note,
              uploadedById: req.user.id,
            },
            select: {
              id: true,
              docType: true,
              fileName: true,
              mimeType: true,
              fileSize: true,
              note: true,
              createdAt: true,
              uploadedBy: { select: { id: true, fullName: true, role: true } },
            },
          });
          saved.push(doc);
        }

        // Không tự động tích xác nhận kiểm duyệt khi mới tải ảnh — cán bộ kiểm duyệt sẽ xem ảnh rồi tự tích xác nhận
        const canAutoMoveSubmitted =
          markSubmitted && ['NEW', 'CONTACTING', 'INTERESTED', 'NEEDS_SUPPLEMENT'].includes(applicant.status);
        const nextStatus = canAutoMoveSubmitted ? 'DOCS_SUBMITTED' : applicant.status;

        if (canAutoMoveSubmitted) {
          await tx.applicant.update({
            where: { id: applicant.id },
            data: { status: 'DOCS_SUBMITTED' },
          });
        }

        await tx.statusHistory.create({
          data: {
            applicantId: applicant.id,
            changedById: req.user.id,
            action: 'UPLOAD_DOC',
            fromStatus: applicant.status,
            toStatus: nextStatus,
            reason: `Tải lên ${saved.length} tệp "${DOC_TYPE_LABELS[docType]}"${note ? ` (${note})` : ''}`,
          },
        });

        return saved;
      });

      res.status(201).json({
        message: `Đã tải lên thành công ${createdDocs.length} tệp hồ sơ.`,
        data: createdDocs,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/applicants/:id/documents/:docId/file - Xem / tải ảnh hồ sơ có xác thực RBAC
router.get('/:id/documents/:docId/file', async (req, res, next) => {
  try {
    const doc = await prisma.applicantDocument.findFirst({
      where: { id: req.params.docId, applicantId: req.params.id },
      include: { applicant: { select: { assignedToId: true } } },
    });
    if (!doc) {
      return res.status(404).json({ message: 'Không tìm thấy tệp hồ sơ.' });
    }
    if (req.user.role === 'CONSULTANT' && doc.applicant.assignedToId !== req.user.id) {
      return res.status(403).json({ message: 'Bạn không có quyền xem tệp hồ sơ này.' });
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`
    );
    res.send(Buffer.from(doc.fileData));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/applicants/:id/documents/:docId - Chỉ IT & QL các cấp (Tư vấn viên không được xóa ảnh)
router.delete(
  '/:id/documents/:docId',
  authorize(ALL_MANAGERS),
  async (req, res, next) => {
    try {
      const doc = await prisma.applicantDocument.findFirst({
        where: { id: req.params.docId, applicantId: req.params.id },
        include: { applicant: { select: { id: true, assignedToId: true, status: true, docChecklist: true } } },
      });
      if (!doc) {
        return res.status(404).json({ message: 'Không tìm thấy tệp hồ sơ cần xóa.' });
      }

      await prisma.$transaction(async (tx) => {
        await tx.applicantDocument.delete({ where: { id: doc.id } });

        // Nếu không còn ảnh nào thuộc loại giấy tờ này thì tự bỏ tích xác nhận tương ứng
        const remainingCount = await tx.applicantDocument.count({
          where: { applicantId: doc.applicantId, docType: doc.docType },
        });
        if (remainingCount === 0 && doc.applicant.docChecklist?.[doc.docType]) {
          await tx.applicant.update({
            where: { id: doc.applicantId },
            data: {
              docChecklist: {
                ...doc.applicant.docChecklist,
                [doc.docType]: false,
              },
            },
          });
        }

        await tx.statusHistory.create({
          data: {
            applicantId: doc.applicantId,
            changedById: req.user.id,
            action: 'DELETE_DOC',
            fromStatus: doc.applicant.status,
            toStatus: doc.applicant.status,
            reason: `Xóa tệp "${doc.fileName}" (${DOC_TYPE_LABELS[doc.docType] || doc.docType})`,
          },
        });
      });

      res.json({ message: 'Đã xóa tệp hồ sơ.' });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/applicants/:id - Chỉ IT & QL các cấp
router.delete('/:id', authorize(ALL_MANAGERS), async (req, res, next) => {
  try {
    await prisma.applicant.delete({ where: { id: req.params.id } });
    res.json({ message: 'Đã xóa hồ sơ thí sinh.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
