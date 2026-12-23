const ALL_MANAGERS = ['ADMIN', 'MANAGER', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1'];
const TOP_MANAGERS = ['ADMIN', 'MANAGER', 'MANAGER_L3'];
const REVIEW_ROLES = ['ADMIN', 'MANAGER', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1', 'REVIEWER'];

function isTopManager(role) {
  return TOP_MANAGERS.includes(role);
}

function isAnyManager(role) {
  return ALL_MANAGERS.includes(role);
}

/**
 * Xây dựng điều kiện lọc phạm vi dữ liệu hồ sơ theo phân cấp 3 tầng khối ngành:
 * - IT (ADMIN), QL Cấp 3 (MANAGER_L3 / MANAGER), QC (REVIEWER): Toàn trường (59 ngành)
 * - QL Cấp 2 (MANAGER_L2): Thuộc các khối ngành trong managedGroupCodes (liên khối)
 * - QL Cấp 1 (MANAGER_L1): Thuộc đúng 01 khối ngành được giao (majorGroupId / managedGroupCodes)
 * - TVT (CONSULTANT): Chỉ hồ sơ được phân công trực tiếp cho mình
 */
function buildApplicantScopeWhere(user) {
  const base = { isMerged: false };
  if (!user) return base;

  if (user.role === 'CONSULTANT') {
    return { ...base, assignedToId: user.id };
  }

  if (user.role === 'MANAGER_L1' || user.role === 'MANAGER_L2') {
    const codes = Array.isArray(user.managedGroupCodes) ? user.managedGroupCodes.filter(Boolean) : [];
    if (codes.length > 0) {
      return {
        ...base,
        major: { group: { code: { in: codes } } },
      };
    }
    if (user.majorGroupId) {
      return {
        ...base,
        major: { groupId: user.majorGroupId },
      };
    }
  }

  return base;
}

function canAccessApplicant(user, applicant) {
  if (!user || !applicant) return false;
  if (['ADMIN', 'MANAGER', 'MANAGER_L3', 'REVIEWER'].includes(user.role)) return true;
  if (user.role === 'CONSULTANT') return applicant.assignedToId === user.id;
  if (user.role === 'MANAGER_L1' || user.role === 'MANAGER_L2') {
    const codes = Array.isArray(user.managedGroupCodes) ? user.managedGroupCodes : [];
    const appGroupCode = applicant.major?.group?.code;
    const appGroupId = applicant.major?.groupId;
    if (codes.length > 0 && appGroupCode) return codes.includes(appGroupCode);
    if (user.majorGroupId && appGroupId) return appGroupId === user.majorGroupId;
    return !applicant.majorId; // cho phép xem hồ sơ chưa chọn ngành để phân loại
  }
  return false;
}

module.exports = {
  ALL_MANAGERS,
  TOP_MANAGERS,
  REVIEW_ROLES,
  isTopManager,
  isAnyManager,
  buildApplicantScopeWhere,
  canAccessApplicant,
};
