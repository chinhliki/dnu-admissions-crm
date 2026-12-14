import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Users,
  GitMerge,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../utils/labels';

const PAGE_TITLES = [
  { prefix: '/dashboard', title: 'Tổng quan tuyển sinh' },
  { prefix: '/applicants/', title: 'Chi tiết hồ sơ thí sinh' },
  { prefix: '/applicants', title: 'Hồ sơ thí sinh' },
  { prefix: '/duplicates', title: 'Rà soát trùng lặp' },
  { prefix: '/assignments', title: 'Phân công tư vấn' },
  { prefix: '/admin', title: 'Quản trị hệ thống' },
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

  const primaryNav = [
    { to: '/dashboard', label: 'Tổng quan', icon: BarChart3, roles: ['ADMIN', 'MANAGER', 'CONSULTANT', 'REVIEWER'] },
    { to: '/applicants', label: 'Hồ sơ thí sinh', icon: Users, roles: ['ADMIN', 'MANAGER', 'CONSULTANT', 'REVIEWER'] },
    { to: '/duplicates', label: 'Rà soát trùng lặp', icon: GitMerge, roles: ['ADMIN', 'MANAGER', 'REVIEWER'] },
    { to: '/assignments', label: 'Phân công tư vấn', icon: UserCheck, roles: ['ADMIN', 'MANAGER'] },
  ].filter((item) => item.roles.includes(user?.role));

  const systemNav = [
    { to: '/admin', label: 'Tài khoản & Ngành học', icon: Settings, roles: ['ADMIN', 'MANAGER'] },
  ].filter((item) => item.roles.includes(user?.role));

  const roleMeta = ROLE_META[user?.role] || { label: user?.role || '' };
  const currentTitle =
    PAGE_TITLES.find((p) => location.pathname.startsWith(p.prefix))?.title || 'Phòng Tuyển sinh';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderLink = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          `group relative flex items-center gap-2.5 px-3 py-2 rounded-md text-[13.5px] transition ${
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
            <Icon
              className={`w-[17px] h-[17px] shrink-0 ${
                isActive ? 'text-dnu-navy' : 'text-slate-400 group-hover:text-slate-600'
              }`}
              strokeWidth={1.85}
            />
            <span className="truncate">{item.label}</span>
          </>
        )}
      </NavLink>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand header with official DNU logo */}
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
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            Quản lý hồ sơ
          </div>
        </div>
      </div>

      {/* Navigation */}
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

      {/* Subtle institutional footer */}
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70">
        <div className="text-[11px] font-medium text-slate-600">Trường Đại học Đại Nam</div>
        <div className="text-[11px] text-slate-400 mt-0.5">Kỳ tuyển sinh 2026</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f5f6f8]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[236px] shrink-0 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[236px] h-full shadow-lg">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-slate-900/35" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-[236px] flex flex-col min-w-0">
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

          <div className="flex items-center gap-3 shrink-0">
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
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition"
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
    </div>
  );
}
