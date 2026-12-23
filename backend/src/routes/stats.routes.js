const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middlewares/auth');
const { findDuplicateClusters } = require('../services/duplicate.service');
const { buildApplicantScopeWhere, REVIEW_ROLES } = require('../utils/rbac');
const { STATUS_LABELS } = require('../utils/constants');
const { QC_CLASS_PROFILES } = require('../services/aiNlp.service');

const router = express.Router();
router.use(authenticate);

// GET /api/stats/badges - Đếm nhanh số đầu việc cần xử lý trên thanh điều hướng
router.get('/badges', async (req, res, next) => {
  try {
    const scopeWhere = buildApplicantScopeWhere(req.user);

    const [unassignedCount, duplicateClusters] = await Promise.all([
      req.user.role === 'CONSULTANT'
        ? Promise.resolve(0)
        : prisma.applicant.count({ where: { ...scopeWhere, assignedToId: null } }),
      REVIEW_ROLES.includes(req.user.role)
        ? findDuplicateClusters(scopeWhere)
        : Promise.resolve([]),
    ]);

    res.json({
      unassignedCount,
      duplicateGroupCount: duplicateClusters.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/overview - Dashboard tổng hợp theo 3 cấp khối ngành, vòng tư vấn & ngưỡng, QC AI, tháng
router.get('/overview', async (req, res, next) => {
  try {
    const { month } = req.query; // Optional YYYY-MM
    const scopeWhere = buildApplicantScopeWhere(req.user);

    if (month && /^\d{4}-\d{2}$/.test(String(month))) {
      const [y, m] = String(month).split('-').map(Number);
      const start = new Date(Date.UTC(y, m - 1, 1));
      const end = new Date(Date.UTC(y, m, 1));
      scopeWhere.createdAt = { gte: start, lt: end };
    }

    const [
      totalApplicants,
      unassignedCount,
      mergedArchivedCount,
      byStatusRaw,
      bySourceRaw,
      byMajorRaw,
      byRoundRaw,
      byRegionRaw,
      byQcRaw,
      qcAvgRaw,
      majors,
      majorGroups,
      roundConfigs,
      consultants,
      duplicateClusters,
    ] = await Promise.all([
      prisma.applicant.count({ where: scopeWhere }),
      prisma.applicant.count({ where: { ...scopeWhere, assignedToId: null } }),
      prisma.applicant.count({ where: { isMerged: true } }),
      prisma.applicant.groupBy({ by: ['status'], where: scopeWhere, _count: { _all: true } }),
      prisma.applicant.groupBy({ by: ['source'], where: scopeWhere, _count: { _all: true } }),
      prisma.applicant.groupBy({ by: ['majorId'], where: scopeWhere, _count: { _all: true } }),
      prisma.applicant.groupBy({ by: ['currentRound'], where: scopeWhere, _count: { _all: true } }),
      prisma.applicant.groupBy({ by: ['region'], where: scopeWhere, _count: { _all: true } }),
      prisma.applicant.groupBy({
        by: ['qcIssueLabel'],
        where: { ...scopeWhere, qcIssueLabel: { not: null } },
        _count: { _all: true },
      }),
      prisma.applicant.aggregate({
        where: { ...scopeWhere, qcScore: { not: null } },
        _avg: { qcScore: true, predictedSubmitProb: true },
        _count: { qcScore: true },
      }),
      prisma.major.findMany({
        include: { group: true },
        orderBy: { code: 'asc' },
      }),
      prisma.majorGroup.findMany({ orderBy: { code: 'asc' } }),
      prisma.roundConfig.findMany({ orderBy: { roundNumber: 'asc' } }),
      req.user.role === 'CONSULTANT'
        ? Promise.resolve([])
        : prisma.user.findMany({
            where: { role: 'CONSULTANT', isActive: true },
            select: {
              id: true,
              fullName: true,
              email: true,
              majorGroup: { select: { name: true, code: true } },
              assignedApplicants: {
                where: scopeWhere,
                select: { status: true, qcScore: true, currentRound: true },
              },
              _count: { select: { careLogs: true } },
            },
            orderBy: { fullName: 'asc' },
          }),
      req.user.role === 'CONSULTANT' ? Promise.resolve([]) : findDuplicateClusters(scopeWhere),
    ]);

    const statusCounts = {};
    byStatusRaw.forEach((r) => {
      statusCounts[r.status] = r._count._all;
    });

    const statusOrder = [
      'NEW',
      'CONTACTING',
      'INTERESTED',
      'DOCS_SUBMITTED',
      'NEEDS_SUPPLEMENT',
      'APPROVED',
      'ENROLLED',
      'CLOSED',
    ];
    const byStatus = statusOrder.map((st) => ({
      status: st,
      label: STATUS_LABELS[st],
      count: statusCounts[st] || 0,
    }));

    const majorMap = new Map(majors.map((m) => [m.id, m]));
    const byMajor = byMajorRaw
      .map((r) => {
        const m = r.majorId ? majorMap.get(r.majorId) : null;
        return {
          majorId: r.majorId,
          code: m ? m.code : 'KHAC',
          name: m ? m.name : 'Chưa chọn ngành',
          groupName: m?.group?.name || 'Chưa phân khối',
          groupCode: m?.group?.code || 'KHAC',
          quota: m ? m.quota : 0,
          count: r._count._all,
        };
      })
      .sort((a, b) => b.count - a.count);

    // Thống kê theo 4 Khối ngành (phục vụ quản lý 3 cấp)
    const groupAcc = new Map(
      majorGroups.map((g) => [
        g.code,
        { code: g.code, name: g.name, parentLevel2Name: g.parentLevel2Name, count: 0, majorCount: 0 },
      ])
    );
    majors.forEach((m) => {
      if (m.group?.code && groupAcc.has(m.group.code)) {
        groupAcc.get(m.group.code).majorCount += 1;
      }
    });
    byMajor.forEach((m) => {
      if (groupAcc.has(m.groupCode)) groupAcc.get(m.groupCode).count += m.count;
    });
    const byMajorGroup = Array.from(groupAcc.values());

    const bySource = bySourceRaw
      .map((r) => ({ source: r.source, count: r._count._all }))
      .sort((a, b) => b.count - a.count);

    const byRegion = byRegionRaw
      .map((r) => ({ region: r.region || 'Chưa cập nhật', count: r._count._all }))
      .sort((a, b) => b.count - a.count);

    const contactedTotal = totalApplicants - (statusCounts.NEW || 0);
    const submittedTotal =
      (statusCounts.DOCS_SUBMITTED || 0) +
      (statusCounts.NEEDS_SUPPLEMENT || 0) +
      (statusCounts.APPROVED || 0) +
      (statusCounts.ENROLLED || 0);
    const approvedOrEnrolledTotal = (statusCounts.APPROVED || 0) + (statusCounts.ENROLLED || 0);

    const pct = (part, denom = totalApplicants) => (denom > 0 ? Math.round((part / denom) * 1000) / 10 : 0);

    // Phân tích từng Vòng CRM so với Ngưỡng tự chọn (VD: Vòng 3 đạt >= 30% submit)
    const roundCountsMap = {};
    byRoundRaw.forEach((r) => {
      roundCountsMap[r.currentRound || 1] = r._count._all;
    });
    const reachedRound = (n) =>
      Object.entries(roundCountsMap).reduce(
        (sum, [rNum, cnt]) => (Number(rNum) >= n ? sum + cnt : sum),
        0
      );

    const roundMetrics = roundConfigs.map((rc) => {
      let achievedCount = reachedRound(rc.roundNumber);
      let actualPct = pct(achievedCount);
      if (rc.roundNumber === 1) {
        achievedCount = contactedTotal;
        actualPct = pct(contactedTotal);
      } else if (rc.roundNumber === 2) {
        achievedCount = Math.max(reachedRound(2), contactedTotal);
        actualPct = pct(achievedCount);
      } else if (rc.roundNumber === 3) {
        achievedCount = submittedTotal;
        actualPct = pct(submittedTotal);
      } else if (rc.roundNumber === 4) {
        achievedCount = approvedOrEnrolledTotal;
        actualPct = pct(approvedOrEnrolledTotal, submittedTotal || totalApplicants);
      }
      return {
        roundNumber: rc.roundNumber,
        code: rc.code,
        name: rc.name,
        shortLabel: rc.shortLabel,
        inRoundCount: roundCountsMap[rc.roundNumber] || 0,
        achievedCount,
        actualPct,
        targetConversionPct: rc.targetConversionPct,
        minPassScore: rc.minPassScore,
        passedTarget: actualPct >= rc.targetConversionPct,
      };
    });

    const qcBreakdown = byQcRaw
      .map((r) => ({
        label: r.qcIssueLabel,
        title: QC_CLASS_PROFILES[r.qcIssueLabel]?.title || r.qcIssueLabel,
        count: r._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    const consultantPerformance = consultants.map((c) => {
      const assigned = c.assignedApplicants.length;
      const contacted = c.assignedApplicants.filter((a) => a.status !== 'NEW').length;
      const submittedOrApproved = c.assignedApplicants.filter((a) =>
        ['DOCS_SUBMITTED', 'NEEDS_SUPPLEMENT', 'APPROVED', 'ENROLLED'].includes(a.status)
      ).length;
      const enrolled = c.assignedApplicants.filter((a) => a.status === 'ENROLLED').length;
      const qcScores = c.assignedApplicants.map((a) => a.qcScore).filter((v) => typeof v === 'number');
      const avgQc =
        qcScores.length > 0
          ? Math.round((qcScores.reduce((s, v) => s + v, 0) / qcScores.length) * 10) / 10
          : null;
      return {
        id: c.id,
        fullName: c.fullName,
        email: c.email,
        groupName: c.majorGroup?.name || 'Toàn trường',
        assigned,
        contacted,
        submittedOrApproved,
        submitRatePct: assigned > 0 ? Math.round((submittedOrApproved / assigned) * 1000) / 10 : 0,
        enrolled,
        avgQcScore: avgQc,
        careLogs: c._count.careLogs,
      };
    });

    res.json({
      scope: {
        role: req.user.role,
        department: req.user.department,
        majorGroup: req.user.majorGroup?.name || null,
        month: month || 'all',
      },
      kpi: {
        totalApplicants,
        unassignedCount,
        duplicateGroupCount: duplicateClusters.length,
        mergedArchivedCount,
        approvedCount: statusCounts.APPROVED || 0,
        enrolledCount: statusCounts.ENROLLED || 0,
        needsSupplementCount: statusCounts.NEEDS_SUPPLEMENT || 0,
        submittedCount: submittedTotal,
        submitRatePct: pct(submittedTotal),
        avgQcScore: qcAvgRaw._avg.qcScore ? Math.round(qcAvgRaw._avg.qcScore * 10) / 10 : null,
        qcEvaluatedCount: qcAvgRaw._count.qcScore || 0,
      },
      funnel: [
        { key: 'total', label: 'Tiếp nhận (2k9)', count: totalApplicants, rate: totalApplicants > 0 ? 100 : 0 },
        { key: 'contacted', label: 'Vòng 1–2 (Làm quen & 3 Phân)', count: contactedTotal, rate: pct(contactedTotal) },
        { key: 'submitted', label: 'Vòng 3 (Chốt nộp hồ sơ)', count: submittedTotal, rate: pct(submittedTotal) },
        { key: 'approved', label: 'Vòng 4 (Duyệt & Nhập học)', count: approvedOrEnrolledTotal, rate: pct(approvedOrEnrolledTotal) },
      ],
      roundMetrics,
      byMajorGroup,
      byRegion,
      qcBreakdown,
      byStatus,
      byMajor,
      bySource,
      consultantPerformance,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
