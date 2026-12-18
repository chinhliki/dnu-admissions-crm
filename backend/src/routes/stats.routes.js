const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middlewares/auth');
const { findDuplicateClusters } = require('../services/duplicate.service');
const { STATUS_LABELS } = require('../utils/constants');

const router = express.Router();
router.use(authenticate);

// GET /api/stats/badges - Đếm nhanh số đầu việc cần xử lý hiển thị trên thanh điều hướng
router.get('/badges', async (req, res, next) => {
  try {
    const scopeWhere = { isMerged: false };
    if (req.user.role === 'CONSULTANT') {
      scopeWhere.assignedToId = req.user.id;
    }

    const [unassignedCount, overdueFollowUpCount, duplicateClusters] = await Promise.all([
      req.user.role === 'CONSULTANT'
        ? Promise.resolve(0)
        : prisma.applicant.count({ where: { isMerged: false, assignedToId: null } }),
      prisma.applicant.count({
        where: {
          ...scopeWhere,
          nextFollowUpAt: { lte: new Date() },
          status: { notIn: ['ENROLLED', 'CLOSED'] },
        },
      }),
      ['ADMIN', 'MANAGER', 'REVIEWER'].includes(req.user.role)
        ? findDuplicateClusters()
        : Promise.resolve([]),
    ]);

    res.json({
      unassignedCount,
      overdueFollowUpCount,
      duplicateGroupCount: duplicateClusters.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/overview
router.get('/overview', async (req, res, next) => {
  try {
    const scopeWhere = { isMerged: false };
    if (req.user.role === 'CONSULTANT') {
      scopeWhere.assignedToId = req.user.id;
    }

    const [
      totalApplicants,
      unassignedCount,
      overdueFollowUpCount,
      mergedArchivedCount,
      byStatusRaw,
      bySourceRaw,
      byMajorRaw,
      majors,
      consultants,
      duplicateClusters,
      priorityApplicants,
    ] = await Promise.all([
      prisma.applicant.count({ where: scopeWhere }),
      prisma.applicant.count({ where: { ...scopeWhere, assignedToId: null } }),
      prisma.applicant.count({
        where: {
          ...scopeWhere,
          nextFollowUpAt: { lte: new Date() },
          status: { notIn: ['ENROLLED', 'CLOSED'] },
        },
      }),
      prisma.applicant.count({ where: { isMerged: true } }),
      prisma.applicant.groupBy({
        by: ['status'],
        where: scopeWhere,
        _count: { _all: true },
      }),
      prisma.applicant.groupBy({
        by: ['source'],
        where: scopeWhere,
        _count: { _all: true },
      }),
      prisma.applicant.groupBy({
        by: ['majorId'],
        where: scopeWhere,
        _count: { _all: true },
      }),
      prisma.major.findMany({ orderBy: { code: 'asc' } }),
      req.user.role === 'CONSULTANT'
        ? Promise.resolve([])
        : prisma.user.findMany({
            where: { role: 'CONSULTANT', isActive: true },
            select: {
              id: true,
              fullName: true,
              email: true,
              assignedApplicants: {
                where: { isMerged: false },
                select: { status: true },
              },
              _count: { select: { careLogs: true } },
            },
            orderBy: { fullName: 'asc' },
          }),
      req.user.role === 'CONSULTANT' ? Promise.resolve([]) : findDuplicateClusters(),
      prisma.applicant.findMany({
        where: {
          ...scopeWhere,
          status: { in: ['NEW', 'NEEDS_SUPPLEMENT'] },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: 6,
        select: {
          id: true,
          code: true,
          fullName: true,
          phone: true,
          status: true,
          interestLevel: true,
          docChecklist: true,
          createdAt: true,
          major: { select: { name: true } },
          assignedTo: { select: { fullName: true } },
        },
      }),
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
          quota: m ? m.quota : 0,
          count: r._count._all,
        };
      })
      .sort((a, b) => b.count - a.count);

    const bySource = bySourceRaw
      .map((r) => ({ source: r.source, count: r._count._all }))
      .sort((a, b) => b.count - a.count);

    const consultantPerformance = consultants.map((c) => {
      const assigned = c.assignedApplicants.length;
      const contacted = c.assignedApplicants.filter((a) => a.status !== 'NEW').length;
      const submittedOrApproved = c.assignedApplicants.filter((a) =>
        ['DOCS_SUBMITTED', 'APPROVED', 'ENROLLED'].includes(a.status)
      ).length;
      const enrolled = c.assignedApplicants.filter((a) => a.status === 'ENROLLED').length;
      return {
        id: c.id,
        fullName: c.fullName,
        email: c.email,
        assigned,
        contacted,
        submittedOrApproved,
        enrolled,
        careLogs: c._count.careLogs,
      };
    });

    const contactedTotal = totalApplicants - (statusCounts.NEW || 0);
    const submittedTotal =
      (statusCounts.DOCS_SUBMITTED || 0) +
      (statusCounts.NEEDS_SUPPLEMENT || 0) +
      (statusCounts.APPROVED || 0) +
      (statusCounts.ENROLLED || 0);
    const approvedOrEnrolledTotal = (statusCounts.APPROVED || 0) + (statusCounts.ENROLLED || 0);

    const pct = (part) => (totalApplicants > 0 ? Math.round((part / totalApplicants) * 100) : 0);

    res.json({
      kpi: {
        totalApplicants,
        unassignedCount,
        duplicateGroupCount: duplicateClusters.length,
        mergedArchivedCount,
        overdueFollowUpCount,
        approvedCount: statusCounts.APPROVED || 0,
        enrolledCount: statusCounts.ENROLLED || 0,
        needsSupplementCount: statusCounts.NEEDS_SUPPLEMENT || 0,
      },
      funnel: [
        { key: 'total', label: 'Tiếp nhận', count: totalApplicants, rate: totalApplicants > 0 ? 100 : 0 },
        { key: 'contacted', label: 'Đã liên hệ', count: contactedTotal, rate: pct(contactedTotal) },
        { key: 'submitted', label: 'Đã nộp hồ sơ', count: submittedTotal, rate: pct(submittedTotal) },
        { key: 'approved', label: 'Đã duyệt / Nhập học', count: approvedOrEnrolledTotal, rate: pct(approvedOrEnrolledTotal) },
      ],
      priorityApplicants,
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
