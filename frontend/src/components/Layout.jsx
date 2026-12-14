import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CopyCheck,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../utils/labels';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Tổng quan & Thống kê', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'CONSULTANT', 'REVIEWER'] },
    { to: '/applicants', label: 'Hồ sơ thí sinh', icon: Users, roles: ['ADMIN', 'MANAGER', 'CONSULTANT', 'REVIEWER'] },
    { to: '/duplicates', label: 'Xử lý trùng lặp', icon: CopyCheck, roles: ['ADMIN', 'MANAGER', 'REVIEWER'] },
    { to: '/assignments', label: 'Phân công tư vấn', icon: UserCheck, roles: ['ADMIN', 'MANAGER'] },
    { to: '/admin', label: 'Tài khoản & Ngành học', icon: Settings, roles: ['ADMIN', 'MANAGER'] },
  ].filter((item) => item.roles.includes(user?.role));

  const roleMeta = ROLE_META[user?.role] || { label: user?.role, badge: 'bg-slate-100 text-slate-700' };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-dnu-navy text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-dnu-orange flex items-center justify-center shadow-md shrink-0">
          <GraduationCap className="w-6 h-6 text-white" />
        </div>
        <div className="min-w-0">
          <div className="font-extrabold text-base tracking-tight leading-tight">DNU CRM</div>
          <div className="text-[11px] text-blue-200 truncate">Phòng Tuyển sinh ĐH Đại Nam</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-dnu-orange text-white shadow-sm'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 bg-black/15">
        <div className="text-sm font-semibold truncate">{user?.fullName}</div>
        <div className="text-xs text-blue-200 truncate mb-2">{user?.email}</div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white">
            {roleMeta.label}
          </span>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-xs text-blue-200 hover:text-white transition"
            title="Đăng xuất"
          >
            <LogOut className="w-3.5 h-3.5" />
            Thoát
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-xl">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-sm font-semibold text-dnu-navy hidden sm:block">
              Hệ thống CRM Quản lý Hồ sơ Thí sinh – Phòng Tuyển sinh ĐH Đại Nam
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${roleMeta.badge}`}>
              {roleMeta.label}
            </span>
            <span className="text-sm font-medium text-slate-700 hidden md:inline">{user?.fullName}</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
