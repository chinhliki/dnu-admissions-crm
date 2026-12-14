import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Mail, AlertCircle, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Quản trị viên', email: 'admin@dainam.edu.vn', role: 'ADMIN' },
  { label: 'Quản lý tuyển sinh', email: 'quanly@dainam.edu.vn', role: 'MANAGER' },
  { label: 'Cán bộ tư vấn 01', email: 'tuvan1@dainam.edu.vn', role: 'CONSULTANT' },
  { label: 'Cán bộ kiểm duyệt', email: 'duyethoso@dainam.edu.vn', role: 'REVIEWER' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('quanly@dainam.edu.vn');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-dnu-navy via-blue-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-dnu-navy px-6 py-6 text-center text-white border-b-4 border-dnu-orange">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-dnu-orange flex items-center justify-center shadow-lg mb-3">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">DNU ADMISSIONS CRM</h1>
          <p className="text-xs text-blue-200 mt-1">
            Hệ thống Quản lý Hồ sơ Thí sinh – Phòng Tuyển sinh ĐH Đại Nam
          </p>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Email cán bộ</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="ten@dainam.edu.vn"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white font-bold text-sm transition disabled:opacity-60"
            >
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống'}
            </button>
          </form>

          {/* Quick demo login selector */}
          <div className="mt-6 pt-4 border-t border-slate-200">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-dnu-orange" />
              Chọn nhanh tài khoản kiểm thử phân quyền (MK: Password@123)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Password@123');
                  }}
                  className={`text-left px-2.5 py-2 rounded-lg border text-xs transition ${
                    email === acc.email
                      ? 'border-dnu-orange bg-orange-50 text-dnu-navy font-semibold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className="font-bold truncate">{acc.label}</div>
                  <div className="text-[10px] text-slate-500 truncate">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
