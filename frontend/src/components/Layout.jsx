import React, { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Users,
  GitMerge,
  UserCheck,
  Bot,
  Settings,
  LogOut,
  KeyRound,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { ROLE_META, ALL_MANAGER_ROLES, REVIEW_ALLOWED_ROLES } from '../utils/labels';

const PAGE_TITLES = [
  { prefix: '/dashboard', title: 'Tổng quan & Báo cáo tháng' },
  { prefix: '/applicants/', title: 'Chi tiết hồ sơ thí sinh' },
  { prefix: '/applicants', title: 'Hồ sơ thí sinh 2k9' },
  { prefix: '/ai-assistant', title: 'Bot AI Tư vấn & QC NLP' },
  { prefix: '/duplicates', title: 'Rà soát trùng lặp' },
  { prefix: '/assignments', title: 'Phân công tư vấn' },
  { prefix: '/admin', title: 'Phòng ban & 56 Ngành học' },
];

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState({
    unassignedCount: 0,
    duplicateGroupCount: 0,
  });

  // Change password modal state
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [pwdSaving, setPwdSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/stats/badges')
      .then((res) => {
        if (active && res.data) setBadges(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const allRoles = [...REVIEW_ALLOWED_ROLES, 'CONSULTANT'];

  const primaryNav = [
    { to: '/dashboard', label: 'Tổng quan', icon: BarChart3, roles: allRoles },
    { to: '/applicants', label: 'Hồ sơ thí sinh', icon: Users, roles: allRoles },
    { to: '/ai-assistant', label: 'Bot AI & QC tư vấn', icon: Bot, roles: allRoles },
    {
      to: '/duplicates',
      label: 'Rà soát trùng lặp',
      icon: GitMerge,
      roles: REVIEW_ALLOWED_ROLES,
      badge: badges.duplicateGroupCount,
      badgeTone: 'orange',
      badgeTitle: 'Nhóm hồ sơ nghi trùng',
    },
    {
      to: '/assignments',
      label: 'Phân công tư vấn',
      icon: UserCheck,
      roles: ALL_MANAGER_ROLES,
      badge: badges.unassignedCount,
      badgeTone: 'slate',
      badgeTitle: 'Hồ sơ chưa phân công',
    },
  ].filter((item) => item.roles.includes(user?.role));

  const systemNav = [
    { to: '/admin', label: 'Phòng ban & 56 Ngành', icon: Settings, roles: ALL_MANAGER_ROLES },
  ].filter((item) => item.roles.includes(user?.role));

  const roleMeta = ROLE_META[user?.role] || { label: user?.role || '' };
  const currentTitle =
    PAGE_TITLES.find((p) => location.pathname.startsWith(p.prefix))?.title || 'Phòng Tuyển sinh';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    if (pwdForm.newPassword.length < 6) {
      setPwdMsg({ type: 'error', text: 'Mật khẩu mới cần tối thiểu 6 ký tự.' });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdMsg({ type: 'error', text: 'Xác nhận mật khẩu mới không khớp.' });
      return;
    }
    setPwdSaving(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdMsg({ type: 'success', text: res.data.message || 'Đổi mật khẩu thành công.' });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdMsg({ type: 'error', text: err.response?.data?.message || 'Không thể đổi mật khẩu.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const badgeToneClass = {
    orange: 'bg-orange-50 text-dnu-orange border border-orange-200/80',
    slate: 'bg-slate-100 text-slate-600',
  };

  const renderLink = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          `group relative flex items-center justify-between gap-2 px-3 py-2 rounded-md text-[13.5px] transition ${
            isActive
              ? 'bg-[#edf2f8] text-dnu-navy font-semibold'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-dnu-orange" />
            )}
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isActive ? 'text-dnu-navy' : 'text-slate-400 group-hover:text-slate-600'
                }`}
                strokeWidth={1.85}
              />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge > 0 && (
              <span
                title={item.badgeTitle}
                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums shrink-0 leading-none ${
                  badgeToneClass[item.badgeTone] || badgeToneClass.slate
                }`}
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center gap-3">
        <img
          src="/dnu-logo.png"
          alt="Đại học Đại Nam"
          className="h-10 w-auto object-contain shrink-0"
        />
        <div className="min-w-0 border-l border-slate-200 pl-3">
          <div className="text-[13px] font-bold text-dnu-navy leading-tight truncate">
            Phòng Tuyển sinh
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">CRM · AI NLP 2k9</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Nghiệp vụ
          </div>
          <div className="space-y-0.5">{primaryNav.map(renderLink)}</div>
        </div>

        {systemNav.length > 0 && (
          <div>
            <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Hệ thống
            </div>
            <div className="space-y-0.5">{systemNav.map(renderLink)}</div>
          </div>
        )}
      </nav>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 space-y-2">
        <div>
          <div className="text-[11px] font-medium text-slate-600 truncate">
            {user?.department || 'Phòng Tuyển sinh ĐH Đại Nam'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {user?.majorGroup?.name ? `Khối: ${user.majorGroup.name}` : 'Kỳ tuyển sinh 2k9'}
          </div>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-dnu-navy hover:text-dnu-orange transition"
        >
          <ExternalLink className="w-3 h-3" />
          Trang giới thiệu ĐH Đại Nam
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f5f6f8]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[240px] h-full shadow-lg">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-slate-900/35" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-[240px] flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-6 h-[54px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
              aria-label="Mở menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Tuyển sinh</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-800 truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#edf2f8] border border-slate-200/80 text-dnu-navy text-xs font-semibold flex items-center justify-center">
                {getInitials(user?.fullName)}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-[13px] font-medium text-slate-800">{user?.fullName}</div>
                <div className="text-[11px] text-slate-500">{roleMeta.label}</div>
              </div>
            </div>

            <div className="h-5 w-px bg-slate-200" />

            <button
              onClick={() => {
                setShowPwdModal(true);
                setPwdMsg({ type: '', text: '' });
                setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
              }}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-dnu-navy hover:bg-slate-100 transition"
              title="Đổi mật khẩu"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Đổi MK</span>
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6 max-w-[1360px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Change Password Modal */}
      {showPwdModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Đổi mật khẩu cá nhân</h2>
              <button
                onClick={() => setShowPwdModal(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3.5">
              {pwdMsg.text && (
                <div
                  className={`px-3 py-2 rounded-md text-xs border ${
                    pwdMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {pwdMsg.text}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  className="input-base"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  className="input-base"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nhập lại mật khẩu mới
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                  className="input-base"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPwdModal(false)}
                  className="btn-secondary"
                >
                  Đóng
                </button>
                <button type="submit" disabled={pwdSaving} className="btn-primary">
                  {pwdSaving ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
