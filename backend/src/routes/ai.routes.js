const fs = require('fs');
const path = require('path');
const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middlewares/auth');
const { TOP_MANAGERS } = require('../utils/rbac');
const {
  analyzeConsultationQC,
  runAdvisorBot,
  evaluateAdmissionEligibility,
} = require('../services/aiNlp.service');

const router = express.Router();
router.use(authenticate);

// GET /api/ai/rounds - Lấy cấu hình 4 vòng CRM và ngưỡng % / thang điểm tự chọn
router.get('/rounds', async (req, res, next) => {
  try {
    const rounds = await prisma.roundConfig.findMany({ orderBy: { roundNumber: 'asc' } });
    res.json({ data: rounds });
  } catch (err) {
    next(err);
  }
});

// PUT /api/ai/rounds/:roundNumber - IT & QL Cấp 3 tự chỉnh ngưỡng tỷ lệ % và điểm đạt của từng vòng
router.put('/rounds/:roundNumber', authorize(TOP_MANAGERS), async (req, res, next) => {
  try {
    const roundNumber = parseInt(req.params.roundNumber, 10);
    const { name, targetConversionPct, minPassScore, description } = req.body || {};

    const updated = await prisma.roundConfig.update({
      where: { roundNumber },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(targetConversionPct !== undefined
          ? { targetConversionPct: Math.min(100, Math.max(1, Number(targetConversionPct))) }
          : {}),
        ...(minPassScore !== undefined
          ? { minPassScore: Math.min(100, Math.max(0, Number(minPassScore))) }
          : {}),
        ...(description !== undefined ? { description: String(description).trim() } : {}),
      },
    });
    res.json({ message: 'Đã cập nhật ngưỡng vòng tư vấn.', data: updated });
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/major-groups - Danh sách 4 khối ngành phân cấp
router.get('/major-groups', async (req, res, next) => {
  try {
    const groups = await prisma.majorGroup.findMany({
      orderBy: { code: 'asc' },
      include: {
        _count: { select: { majors: true, users: true } },
      },
    });
    res.json({
      data: groups.map((g) => ({
        ...g,
        majorCount: g._count.majors,
        userCount: g._count.users,
        _count: undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/qc-analyze - Phân tích AI NLP (TF-IDF) từ lịch sử chat / voice transcript
router.post('/qc-analyze', async (req, res, next) => {
  try {
    const { text, outcome = '', roundNumber = 1, applicantId } = req.body || {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập nội dung hội thoại, tin nhắn hoặc bản ghi voice.' });
    }
    let applicant = null;
    if (applicantId) {
      applicant = await prisma.applicant.findUnique({ where: { id: applicantId } });
    }
    const analysis = analyzeConsultationQC({
      text: String(text),
      outcome: String(outcome),
      roundNumber: Number(roundNumber) || 1,
      applicant,
    });
    res.json({ data: analysis });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/bot-advise - Bot AI Agent tư vấn 56 ngành, đối chiếu điểm Bộ GD&ĐT & ĐH Đại Nam, học bổng theo vòng
router.post('/bot-advise', async (req, res, next) => {
  try {
    const {
      message = '',
      scoreTohop = 0,
      gpaGrade12 = 0,
      priorityArea = 'KV3',
      priorityObject = 'Không',
      personalityStyle = '',
      hobbies = '',
      currentRound = 1,
    } = req.body || {};

    const majors = await prisma.major.findMany({
      where: { isActive: true },
      include: { group: true },
      orderBy: { code: 'asc' },
    });

    const result = runAdvisorBot({
      message,
      scoreTohop: Number(scoreTohop) || 0,
      gpaGrade12: Number(gpaGrade12) || 0,
      priorityArea,
      priorityObject,
      personalityStyle,
      hobbies,
      currentRound: Number(currentRound) || 1,
      majors,
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/eligibility - Kiểm tra nhanh điều kiện Bộ GD&ĐT + điểm ĐH Đại Nam + học bổng cho 1 ngành
router.post('/eligibility', async (req, res, next) => {
  try {
    const { majorId, scoreTohop, gpaGrade12, priorityArea, priorityObject } = req.body || {};
    const major = majorId
      ? await prisma.major.findUnique({ where: { id: majorId }, include: { group: true } })
      : null;

    const result = evaluateAdmissionEligibility({
      major,
      scoreTohop,
      gpaGrade12,
      priorityArea,
      priorityObject,
    });
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/dataset-info - Trả thống kê tập 10.000 dữ liệu 2k9 đã sinh phục vụ thực nghiệm AI NLP
router.get('/dataset-info', (req, res) => {
  try {
    const statsPath = path.resolve(__dirname, '../../../dataset/dataset_stats.json');
    if (fs.existsSync(statsPath)) {
      const json = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
      return res.json({ data: json });
    }
    res.json({
      data: {
        totalRecords: 10000,
        birthYear: 2009,
        totalMajors: 59,
        totalMajorGroups: 4,
        submittedRatePct: 33.55,
      },
    });
  } catch {
    res.json({ data: null });
  }
});

module.exports = router;
