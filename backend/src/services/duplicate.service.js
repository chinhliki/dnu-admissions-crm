const prisma = require('../config/prisma');

/**
 * Tìm danh sách hồ sơ đang hoạt động trùng SĐT, CCCD hoặc Email
 */
async function findPotentialDuplicates({ normalizedPhone, normalizedCccd, normalizedEmail, excludeId }) {
  const orConditions = [];
  if (normalizedPhone) orConditions.push({ normalizedPhone });
  if (normalizedCccd) orConditions.push({ normalizedCccd });
  if (normalizedEmail) orConditions.push({ normalizedEmail });

  if (orConditions.length === 0) return [];

  return prisma.applicant.findMany({
    where: {
      isMerged: false,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
      OR: orConditions,
    },
    include: {
      major: { select: { id: true, code: true, name: true } },
      assignedTo: { select: { id: true, fullName: true } },
      _count: { select: { careLogs: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}

/**
 * Quét toàn bộ CSDL tìm các cụm hồ sơ trùng lặp bằng tiền lọc SQL GROUP BY + thuật toán Union-Find
 * (Tối ưu cho quy mô 10.000+ hồ sơ: chỉ nạp các bản ghi có trùng lặp thực sự thay vì quét toàn bảng).
 */
async function findDuplicateClusters(scopeWhere = { isMerged: false }) {
  const baseWhere = { ...scopeWhere, isMerged: false };

  const [dupPhones, dupCccds, dupEmails] = await Promise.all([
    prisma.applicant.groupBy({
      by: ['normalizedPhone'],
      where: { ...baseWhere, normalizedPhone: { not: '' } },
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
    }),
    prisma.applicant.groupBy({
      by: ['normalizedCccd'],
      where: { ...baseWhere, normalizedCccd: { not: null } },
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
    }),
    prisma.applicant.groupBy({
      by: ['normalizedEmail'],
      where: { ...baseWhere, normalizedEmail: { not: null } },
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
    }),
  ]);

  const phoneList = dupPhones.map((x) => x.normalizedPhone).filter(Boolean);
  const cccdList = dupCccds.map((x) => x.normalizedCccd).filter(Boolean);
  const emailList = dupEmails.map((x) => x.normalizedEmail).filter(Boolean);

  if (phoneList.length === 0 && cccdList.length === 0 && emailList.length === 0) {
    return [];
  }

  const orConds = [];
  if (phoneList.length > 0) orConds.push({ normalizedPhone: { in: phoneList } });
  if (cccdList.length > 0) orConds.push({ normalizedCccd: { in: cccdList } });
  if (emailList.length > 0) orConds.push({ normalizedEmail: { in: emailList } });

  const applicants = await prisma.applicant.findMany({
    where: { ...baseWhere, OR: orConds },
    include: {
      major: { select: { id: true, code: true, name: true } },
      assignedTo: { select: { id: true, fullName: true } },
      documents: { select: { docType: true } },
      _count: { select: { careLogs: true, statusHistories: true, documents: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const parent = new Map();
  const find = (x) => {
    if (parent.get(x) !== x) parent.set(x, find(parent.get(x)));
    return parent.get(x);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const a of applicants) parent.set(a.id, a.id);

  const phoneMap = new Map();
  const cccdMap = new Map();
  const emailMap = new Map();

  for (const a of applicants) {
    if (a.normalizedPhone) {
      if (!phoneMap.has(a.normalizedPhone)) phoneMap.set(a.normalizedPhone, []);
      phoneMap.get(a.normalizedPhone).push(a.id);
    }
    if (a.normalizedCccd) {
      if (!cccdMap.has(a.normalizedCccd)) cccdMap.set(a.normalizedCccd, []);
      cccdMap.get(a.normalizedCccd).push(a.id);
    }
    if (a.normalizedEmail) {
      if (!emailMap.has(a.normalizedEmail)) emailMap.set(a.normalizedEmail, []);
      emailMap.get(a.normalizedEmail).push(a.id);
    }
  }

  const linkGroups = (map) => {
    for (const ids of map.values()) {
      if (ids.length > 1) {
        for (let i = 1; i < ids.length; i++) union(ids[0], ids[i]);
      }
    }
  };
  linkGroups(phoneMap);
  linkGroups(cccdMap);
  linkGroups(emailMap);

  const clustersMap = new Map();
  for (const a of applicants) {
    const root = find(a.id);
    if (!clustersMap.has(root)) clustersMap.set(root, []);
    clustersMap.get(root).push(a);
  }

  const clusters = [];
  for (const [rootId, items] of clustersMap.entries()) {
    if (items.length < 2) continue;

    // Xác định lý do trùng trong cụm
    const reasons = new Set();
    const pCount = {};
    const cCount = {};
    const eCount = {};
    for (const it of items) {
      if (it.normalizedPhone) pCount[it.normalizedPhone] = (pCount[it.normalizedPhone] || 0) + 1;
      if (it.normalizedCccd) cCount[it.normalizedCccd] = (cCount[it.normalizedCccd] || 0) + 1;
      if (it.normalizedEmail) eCount[it.normalizedEmail] = (eCount[it.normalizedEmail] || 0) + 1;
    }
    Object.entries(pCount).forEach(([k, v]) => { if (v > 1) reasons.add(`Trùng SĐT: ${k}`); });
    Object.entries(cCount).forEach(([k, v]) => { if (v > 1) reasons.add(`Trùng CCCD: ${k}`); });
    Object.entries(eCount).forEach(([k, v]) => { if (v > 1) reasons.add(`Trùng Email: ${k}`); });

    clusters.push({
      clusterId: rootId,
      count: items.length,
      matchReasons: Array.from(reasons),
      applicants: items.map((it) => ({
        ...it,
        uploadedDocTypes: [...new Set((it.documents || []).map((d) => d.docType))],
        documents: undefined,
        careLogCount: it._count.careLogs,
        historyCount: it._count.statusHistories,
        documentCount: it._count.documents,
        _count: undefined,
      })),
    });
  }

  return clusters;
}

/**
 * Gộp nhiều hồ sơ trùng lặp vào 1 hồ sơ chính trong 1 Transaction an toàn:
 * - Bổ sung các trường thông tin còn thiếu từ hồ sơ phụ sang hồ sơ chính
 * - Hợp nhất checklist giấy tờ (OR logic để không mất giấy tờ đã xác nhận)
 * - Chuyển toàn bộ CareLog và StatusHistory sang hồ sơ chính (không mất lịch sử chăm sóc)
 * - Đánh dấu hồ sơ phụ isMerged = true, mergedIntoId = primaryId
 * - Ghi vết thao tác MERGE vào StatusHistory
 */
async function mergeApplicants({ primaryId, duplicateIds, actorId, reason }) {
  const uniqueDupIds = [...new Set(duplicateIds)].filter((id) => id !== primaryId);
  if (uniqueDupIds.length === 0) {
    const err = new Error('Cần chọn ít nhất 01 hồ sơ trùng để gộp vào hồ sơ chính.');
    err.status = 400;
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const primary = await tx.applicant.findFirst({
      where: { id: primaryId, isMerged: false },
    });
    if (!primary) {
      const err = new Error('Không tìm thấy hồ sơ chính hoặc hồ sơ đã được gộp trước đó.');
      err.status = 404;
      throw err;
    }

    const duplicates = await tx.applicant.findMany({
      where: { id: { in: uniqueDupIds }, isMerged: false },
    });
    if (duplicates.length === 0) {
      const err = new Error('Không tìm thấy hồ sơ trùng hợp lệ để gộp.');
      err.status = 404;
      throw err;
    }

    // Tổng hợp bổ sung các trường còn thiếu trên hồ sơ chính
    const mergedFields = {
      dob: primary.dob,
      gender: primary.gender,
      cccd: primary.cccd,
      normalizedCccd: primary.normalizedCccd,
      email: primary.email,
      normalizedEmail: primary.normalizedEmail,
      province: primary.province,
      highSchool: primary.highSchool,
      majorId: primary.majorId,
      assignedToId: primary.assignedToId,
      assignedAt: primary.assignedAt,
      interestedNote: primary.interestedNote,
    };

    const mergedChecklist = { ...(primary.docChecklist || {}) };

    for (const d of duplicates) {
      if (!mergedFields.dob && d.dob) mergedFields.dob = d.dob;
      if (!mergedFields.gender && d.gender) mergedFields.gender = d.gender;
      if (!mergedFields.cccd && d.cccd) {
        mergedFields.cccd = d.cccd;
        mergedFields.normalizedCccd = d.normalizedCccd;
      }
      if (!mergedFields.email && d.email) {
        mergedFields.email = d.email;
        mergedFields.normalizedEmail = d.normalizedEmail;
      }
      if (!mergedFields.province && d.province) mergedFields.province = d.province;
      if (!mergedFields.highSchool && d.highSchool) mergedFields.highSchool = d.highSchool;
      if (!mergedFields.majorId && d.majorId) mergedFields.majorId = d.majorId;
      if (!mergedFields.assignedToId && d.assignedToId) {
        mergedFields.assignedToId = d.assignedToId;
        mergedFields.assignedAt = d.assignedAt || new Date();
      }
      if (d.interestedNote && d.interestedNote !== mergedFields.interestedNote) {
        mergedFields.interestedNote = mergedFields.interestedNote
          ? `${mergedFields.interestedNote} | [Từ ${d.code}]: ${d.interestedNote}`
          : d.interestedNote;
      }
      if (d.docChecklist && typeof d.docChecklist === 'object') {
        for (const [k, v] of Object.entries(d.docChecklist)) {
          if (v === true) mergedChecklist[k] = true;
        }
      }
    }

    const validDupIds = duplicates.map((d) => d.id);
    const mergedCodes = duplicates.map((d) => d.code);

    // Chuyển toàn bộ lịch sử chăm sóc, lịch sử trạng thái & ảnh hồ sơ đính kèm sang hồ sơ chính
    const movedCareLogs = await tx.careLog.updateMany({
      where: { applicantId: { in: validDupIds } },
      data: { applicantId: primaryId },
    });

    await tx.statusHistory.updateMany({
      where: { applicantId: { in: validDupIds } },
      data: { applicantId: primaryId },
    });

    await tx.applicantDocument.updateMany({
      where: { applicantId: { in: validDupIds } },
      data: { applicantId: primaryId },
    });

    // Cập nhật hồ sơ chính
    const updatedPrimary = await tx.applicant.update({
      where: { id: primaryId },
      data: {
        ...mergedFields,
        docChecklist: mergedChecklist,
      },
      include: {
        major: true,
        assignedTo: { select: { id: true, fullName: true, email: true } },
        _count: { select: { careLogs: true, statusHistories: true } },
      },
    });

    // Đánh dấu các hồ sơ trùng đã được gộp (lưu vết, không xóa cứng)
    await tx.applicant.updateMany({
      where: { id: { in: validDupIds } },
      data: { isMerged: true, mergedIntoId: primaryId },
    });

    // Ghi lịch sử gộp vào StatusHistory
    await tx.statusHistory.create({
      data: {
        applicantId: primaryId,
        changedById: actorId,
        action: 'MERGE',
        fromStatus: primary.status,
        toStatus: primary.status,
        reason: reason || `Gộp ${mergedCodes.length} hồ sơ trùng (${mergedCodes.join(', ')}) vào ${primary.code}`,
        metadata: { mergedIds: validDupIds, mergedCodes, movedCareLogs: movedCareLogs.count },
      },
    });

    return {
      primary: updatedPrimary,
      mergedCodes,
      movedCareLogsCount: movedCareLogs.count,
    };
  });
}

module.exports = {
  findPotentialDuplicates,
  findDuplicateClusters,
  mergeApplicants,
};
