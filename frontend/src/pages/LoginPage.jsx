import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, ChevronDown, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';

const SAMPLE_ACCOUNTS = [
  { label: 'QL Cấp 3 – Quản lý chung', email: 'quanly@dainam.edu.vn' },
  { label: 'QL Cấp 2 – Sức khỏe & Công nghệ', email: 'ql.cap2.khoia@dainam.edu.vn' },
  { label: 'QL Cấp 1 – Khối Sức khỏe', email: 'ql.cap1.suckhoe@dainam.edu.vn' },
  { label: 'TVT – Tư vấn tuyển sinh', email: 'tuvan1@dainam.edu.vn' },
  { label: 'QC – Kiểm duyệt & Chất lượng', email: 'duyethoso@dainam.edu.vn' },
  { label: 'IT – Quản trị hệ thống', email: 'admin@dainam.edu.vn' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);

  // Tự động đánh thức backend (Render Free) ngay khi mở trang đăng nhập
  useEffect(() => {
    fetch(`${API_BASE_URL}/health`).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setSlowNotice(false);
    const slowTimer = setTimeout(() => setSlowNotice(true), 4500);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Không thể đăng nhập. Vui lòng kiểm tra lại email, mật khẩu hoặc kết nối máy chủ.'
      );
    } finally {
      clearTimeout(slowTimer);
      setSlowNotice(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f5f8] flex flex-col">
      {/* Subtle institutional top bar */}
      <div className="h-1 w-full bg-dnu-navy flex">
        <div className="w-1/4 bg-dnu-orange" />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[820px] bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
          {/* Left Institutional Info Panel */}
          <div className="md:col-span-5 bg-[#f9fafb] border-b md:border-b-0 md:border-r border-slate-200 p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <img
                src="/dnu-logo.png"
                alt="Trường Đại học Đại Nam"
                className="h-16 w-auto object-contain mb-6"
              />
              <h1 className="text-lg font-bold text-dnu-navy leading-snug">
                Hệ thống Quản lý Hồ sơ Thí sinh
              </h1>
              <p className="text-[13px] text-slate-600 mt-2 leading-relaxed">
                Cổng làm việc nội bộ của Phòng Tuyển sinh – Trường Đại học Đại Nam, phục vụ tiếp nhận, phân công tư vấn và kiểm duyệt hồ sơ đăng ký.
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-200/80 text-xs text-slate-500 space-y-2.5">
              <div className="space-y-1">
                <div className="font-medium text-slate-700">Phòng Tuyển sinh – Đại học Đại Nam</div>
                <div>Số 1 Phố Xốm, Phú Lãm, Hà Đông, Hà Nội</div>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-dnu-navy hover:text-dnu-orange font-medium transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Về trang giới thiệu Đại học Đại Nam
              </Link>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="md:col-span-7 p-7 sm:p-9">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-slate-900">Đăng nhập</h2>
              <p className="text-[13px] text-slate-500 mt-1">
                Nhập tài khoản email công vụ để truy cập hệ thống.
              </p>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[13px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Email cán bộ
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-base"
                  placeholder="canbo@dainam.edu.vn"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-base pr-10"
                    placeholder="Nhập mật khẩu"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                    aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-md bg-dnu-navy hover:bg-dnu-navyHover text-white text-sm font-medium transition disabled:opacity-60"
                >
                  {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
                </button>
                {slowNotice && (
                  <p className="text-xs text-slate-500 mt-2 text-center">
                    Máy chủ đang khởi động lại sau thời gian nghỉ, vui lòng đợi thêm khoảng 20–40 giây...
                  </p>
                )}
              </div>
            </form>

            {/* Discreet collapsible demo accounts for thesis presentation */}
            <div className="mt-7 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSample(!showSample)}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition"
              >
                <span>Tài khoản dùng thử nội bộ</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showSample ? 'rotate-180' : ''}`}
                />
              </button>

              {showSample && (
                <div className="mt-2.5 border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                  {SAMPLE_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('Password@123');
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-50 text-left transition"
                    >
                      <span className="font-medium text-slate-700">{acc.label}</span>
                      <span className="font-mono text-[11px] text-slate-500">{acc.email}</span>
                    </button>
                  ))}
                  <div className="px-3 py-1.5 bg-slate-50 text-[11px] text-slate-500">
                    Mật khẩu mặc định: <span className="font-mono text-slate-700">Password@123</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Phòng Tuyển sinh – Trường Đại học Đại Nam
      </footer>
    </div>
  );
}
