import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Globe,
  GraduationCap,
  HeartPulse,
  Briefcase,
  MapPin,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { API_BASE_URL } from '../services/api';

const FALLBACK_GROUPS = [
  { code: 'KHOI_SUCKHOE', name: 'Khối Sức khỏe', count: 8 },
  { code: 'KHOI_CONGNGHE', name: 'Khối Kỹ thuật – Công nghệ', count: 17 },
  { code: 'KHOI_KINHTE', name: 'Khối Kinh tế – Kinh doanh', count: 18 },
  { code: 'KHOI_XAHOI', name: 'Khối Ngôn ngữ – Luật – Xã hội', count: 13 },
];

const FALLBACK_MAJORS = [
  { code: '7720101', name: 'Y khoa', faculty: 'Khoa Y', group: { code: 'KHOI_SUCKHOE', name: 'Khối Sức khỏe' }, combinations: 'B00, A00, D07, B08', minScoreMoet: 22.5, minScoreDnu: 22.5, scholarshipPolicy: 'Học bổng Tài năng 100% (>=27đ), Y tế 15%' },
  { code: '7720501', name: 'Răng - Hàm - Mặt', faculty: 'Khoa Răng Hàm Mặt', group: { code: 'KHOI_SUCKHOE', name: 'Khối Sức khỏe' }, combinations: 'B00, A00, D07, B08', minScoreMoet: 22.5, minScoreDnu: 22.5, scholarshipPolicy: 'Học bổng Tài năng 100%, Y tế 15%' },
  { code: '7720201', name: 'Dược học', faculty: 'Khoa Dược', group: { code: 'KHOI_SUCKHOE', name: 'Khối Sức khỏe' }, combinations: 'A00, B00, D07, C02', minScoreMoet: 21.0, minScoreDnu: 21.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7720301', name: 'Điều dưỡng', faculty: 'Khoa Điều dưỡng', group: { code: 'KHOI_SUCKHOE', name: 'Khối Sức khỏe' }, combinations: 'B00, D07, D08, A00', minScoreMoet: 19.0, minScoreDnu: 19.0, scholarshipPolicy: 'Học bổng Y tế 20%, Hỗ trợ thực tập Nhật/Đức' },
  { code: '7480201', name: 'Công nghệ thông tin', faculty: 'Khoa Công nghệ thông tin', group: { code: 'KHOI_CONGNGHE', name: 'Khối Kỹ thuật – Công nghệ' }, combinations: 'A00, A01, D01, C01', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100% (>=26đ), Khuyến khích 50%' },
  { code: '7480107', name: 'Trí tuệ nhân tạo', faculty: 'Khoa Công nghệ thông tin', group: { code: 'KHOI_CONGNGHE', name: 'Khối Kỹ thuật – Công nghệ' }, combinations: 'A00, A01, D01, D07', minScoreMoet: 15.0, minScoreDnu: 19.0, scholarshipPolicy: 'Học bổng Tài năng 100% (>=26.5đ), Khuyến khích 50%' },
  { code: '7520217', name: 'Công nghệ bán dẫn và Vi mạch', faculty: 'Khoa Công nghệ bán dẫn', group: { code: 'KHOI_CONGNGHE', name: 'Khối Kỹ thuật – Công nghệ' }, combinations: 'A00, A01, D07, C01', minScoreMoet: 15.0, minScoreDnu: 18.5, scholarshipPolicy: 'Học bổng Tài năng 100%, Học bổng Bán dẫn 50%' },
  { code: '7510205', name: 'Công nghệ kỹ thuật ô tô', faculty: 'Khoa Công nghệ Ô tô', group: { code: 'KHOI_CONGNGHE', name: 'Khối Kỹ thuật – Công nghệ' }, combinations: 'A00, A01, C01, D01', minScoreMoet: 15.0, minScoreDnu: 17.0, scholarshipPolicy: 'Học bổng Doanh nghiệp Ô tô & Khuyến khích 50%' },
  { code: '7340101', name: 'Quản trị kinh doanh', faculty: 'Khoa Quản trị kinh doanh', group: { code: 'KHOI_KINHTE', name: 'Khối Kinh tế – Kinh doanh' }, combinations: 'A00, A01, D01, C00', minScoreMoet: 15.0, minScoreDnu: 17.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7340115', name: 'Marketing', faculty: 'Khoa Marketing', group: { code: 'KHOI_KINHTE', name: 'Khối Kinh tế – Kinh doanh' }, combinations: 'A00, A01, D01, C00', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7510605', name: 'Logistics và Quản lý chuỗi cung ứng', faculty: 'Khoa Logistics & KDQT', group: { code: 'KHOI_KINHTE', name: 'Khối Kinh tế – Kinh doanh' }, combinations: 'A00, A01, D01, C01', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7340205', name: 'Công nghệ tài chính (Fintech)', faculty: 'Khoa Tài chính - Ngân hàng', group: { code: 'KHOI_KINHTE', name: 'Khối Kinh tế – Kinh doanh' }, combinations: 'A00, A01, D01, D07', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7220201', name: 'Ngôn ngữ Anh', faculty: 'Khoa Ngôn ngữ và Văn hóa Anh', group: { code: 'KHOI_XAHOI', name: 'Khối Ngôn ngữ – Luật – Xã hội' }, combinations: 'D01, D14, D15, A01', minScoreMoet: 15.0, minScoreDnu: 17.5, scholarshipPolicy: 'Học bổng Tài năng 100% (IELTS>=7.0), Khuyến khích 50%' },
  { code: '7220204', name: 'Ngôn ngữ Trung Quốc', faculty: 'Khoa Ngôn ngữ và Văn hóa Trung Quốc', group: { code: 'KHOI_XAHOI', name: 'Khối Ngôn ngữ – Luật – Xã hội' }, combinations: 'D01, D04, C00, D15', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng HSK5 100%, Trao đổi Đài Loan/TQ' },
  { code: '7380101', name: 'Luật', faculty: 'Khoa Luật', group: { code: 'KHOI_XAHOI', name: 'Khối Ngôn ngữ – Luật – Xã hội' }, combinations: 'C00, D01, A00, A01', minScoreMoet: 18.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
  { code: '7320104', name: 'Truyền thông đa phương tiện', faculty: 'Khoa Truyền thông', group: { code: 'KHOI_XAHOI', name: 'Khối Ngôn ngữ – Luật – Xã hội' }, combinations: 'C00, D01, A01, D15', minScoreMoet: 15.0, minScoreDnu: 18.0, scholarshipPolicy: 'Học bổng Tài năng 100%, Khuyến khích 50%' },
];

const GROUP_ICONS = {
  KHOI_SUCKHOE: HeartPulse,
  KHOI_CONGNGHE: Cpu,
  KHOI_KINHTE: Briefcase,
  KHOI_XAHOI: Globe,
};

const HIGHLIGHTS = [
  {
    icon: GraduationCap,
    title: 'Đào tạo thực chiến – Rút ngắn thời gian',
    desc: 'Chương trình thiết kế tinh gọn 3 – 3,5 năm (khối Kinh tế, Công nghệ, Xã hội), hơn 50% thời lượng thực hành tại doanh nghiệp & bệnh viện đối tác.',
  },
  {
    icon: Building2,
    title: 'Hệ sinh thái 56 ngành đa lĩnh vực',
    desc: 'Phủ rộng 4 khối mũi nhọn: Sức khỏe (Y, Dược, RHM, Điều dưỡng), Công nghệ – Vi mạch – AI, Kinh tế – Logistics và Ngôn ngữ – Luật – Truyền thông.',
  },
  {
    icon: Award,
    title: 'Quỹ học bổng 55+ tỷ đồng năm 2026',
    desc: 'Học bổng Tài năng miễn 100% học phí, Học bổng Khuyến khích 50%, Học bổng Khối Sức khỏe & Tân sinh viên đồng hành suốt khóa học.',
  },
  {
    icon: ShieldCheck,
    title: '100% kết nối việc làm sau tốt nghiệp',
    desc: 'Trung tâm Việc làm và Khởi nghiệp sinh viên liên kết trực tiếp hàng trăm tập đoàn, bệnh viện, ngân hàng và doanh nghiệp FDI lớn.',
  },
];

const SCHOLARSHIPS = [
  {
    tier: '100%',
    name: 'Học bổng Tài năng',
    cond: 'Điểm thi THPT ≥ 26,0đ (Khối Sức khỏe ≥ 27,0đ) hoặc đạt giải HSG Quốc gia / IELTS ≥ 7.0',
    accent: 'border-dnu-orange bg-orange-50/50',
    badge: 'bg-dnu-orange text-white',
  },
  {
    tier: '50%',
    name: 'Học bổng Khuyến khích',
    cond: 'Điểm thi tổ hợp từ 23,0đ trở lên hoặc điểm trung bình học bạ lớp 12 đạt từ 8,5 trở lên',
    accent: 'border-dnu-navy/30 bg-blue-50/40',
    badge: 'bg-dnu-navy text-white',
  },
  {
    tier: '15–20%',
    name: 'Học bổng Khối Sức khỏe',
    cond: 'Dành riêng cho thí sinh trúng tuyển Y khoa, Răng Hàm Mặt, Dược học, Điều dưỡng & Kỹ thuật Y học',
    accent: 'border-emerald-200 bg-emerald-50/40',
    badge: 'bg-emerald-700 text-white',
  },
  {
    tier: '10%',
    name: 'Học bổng Tân sinh viên',
    cond: 'Áp dụng cho thí sinh 2k9 đăng ký xét tuyển sớm, hoàn thiện hồ sơ online đúng hạn theo đợt',
    accent: 'border-slate-200 bg-slate-50',
    badge: 'bg-slate-700 text-white',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const crmHref = user ? '/dashboard' : '/login';

  const [groups, setGroups] = useState(FALLBACK_GROUPS);
  const [majors, setMajors] = useState(FALLBACK_MAJORS);
  const [totalMajors, setTotalMajors] = useState(56);
  const [activeGroup, setActiveGroup] = useState('ALL');
  const [majorQuery, setMajorQuery] = useState('');
  const [showAllMajors, setShowAllMajors] = useState(false);

  // Lead registration form (connected live to CRM)
  const [leadForm, setLeadForm] = useState({
    fullName: '',
    phone: '',
    province: '',
    highSchool: '',
    scoreTohop: '',
    majorCode: '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    // Đánh thức Render Free & tải danh mục 56 ngành công khai
    fetch(`${API_BASE_URL}/health`).catch(() => {});
    api
      .get('/public/majors')
      .then((res) => {
        const d = res.data?.data;
        if (d?.majors?.length) {
          setMajors(d.majors);
          setTotalMajors(d.totalMajors || d.majors.length);
        }
        if (d?.groups?.length) {
          setGroups(d.groups);
        }
      })
      .catch(() => {});
  }, []);

  const filteredMajors = useMemo(() => {
    const q = majorQuery.trim().toLowerCase();
    return majors.filter((m) => {
      const gCode = m.group?.code || m.groupCode;
      if (activeGroup !== 'ALL' && gCode !== activeGroup) return false;
      if (!q) return true;
      return (
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.code || '').toLowerCase().includes(q) ||
        String(m.faculty || '').toLowerCase().includes(q) ||
        String(m.combinations || '').toLowerCase().includes(q)
      );
    });
  }, [majors, activeGroup, majorQuery]);

  const visibleMajors = showAllMajors || majorQuery.trim() ? filteredMajors : filteredMajors.slice(0, 12);

  const handleSelectMajorForConsult = (m) => {
    setLeadForm((f) => ({ ...f, majorCode: m.code }));
    const el = document.getElementById('dang-ky-tu-van');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    setSubmitResult(null);
    try {
      const res = await api.post('/public/register-lead', leadForm);
      setSubmitResult(res.data);
      setLeadForm({
        fullName: '',
        phone: '',
        province: '',
        highSchool: '',
        scoreTohop: '',
        majorCode: '',
        note: '',
      });
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          'Máy chủ đang khởi động lại, vui lòng thử bấm gửi lại sau vài giây.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col">
      {/* Top Institutional Utility Bar */}
      <div className="bg-dnu-navy text-white/90 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Phone className="w-3.5 h-3.5 text-dnu-orange" />
              Hotline Tuyển sinh: <strong className="text-white">0961 59 55 99</strong> · <strong className="text-white">0931 59 55 99</strong>
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-white/80">
              <MapPin className="w-3.5 h-3.5 text-dnu-orange" />
              Số 1 Phố Xốm, Phú Lãm, Hà Đông, Hà Nội
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 rounded bg-white/10 font-semibold tracking-wide text-[11px]">
              MÃ TRƯỜNG: DDN
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Main Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 shrink-0">
            <img src="/dnu-logo.png" alt="Trường Đại học Đại Nam" className="h-11 w-auto object-contain" />
            <div className="hidden sm:block border-l border-slate-200 pl-3">
              <div className="text-[14px] font-bold text-dnu-navy leading-tight">
                ĐẠI HỌC ĐẠI NAM
              </div>
              <div className="text-[11px] font-medium text-dnu-orange tracking-wide">
                CỔNG THÔNG TIN TUYỂN SINH 2026
              </div>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-[13.5px] font-medium text-slate-600">
            <a href="#diem-noi-bat" className="hover:text-dnu-navy transition">
              Vì sao chọn DNU
            </a>
            <a href="#nganh-dao-tao" className="hover:text-dnu-navy transition">
              {totalMajors} Ngành đào tạo
            </a>
            <a href="#hoc-bong" className="hover:text-dnu-navy transition">
              Học bổng 2026
            </a>
            <a href="#dang-ky-tu-van" className="hover:text-dnu-navy transition">
              Đăng ký tư vấn
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="#dang-ky-tu-van"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold text-dnu-orange border border-dnu-orange/40 hover:bg-orange-50 transition"
            >
              Đăng ký 2k9
            </a>
            <Link
              to={crmHref}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold bg-dnu-navy hover:bg-dnu-navyHover text-white shadow-sm transition"
            >
              <span>{user ? 'Vào Cổng CRM' : 'Cổng CRM Tư vấn'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="top" className="relative overflow-hidden bg-gradient-to-b from-[#f4f7fb] via-white to-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-dnu-orange text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tuyển sinh Đại học chính quy 2026 · Dành cho thế hệ 2k9</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 leading-[1.18] tracking-tight">
                Học để thay đổi —{' '}
                <span className="text-dnu-navy">Khởi đầu sự nghiệp tại</span>{' '}
                <span className="text-dnu-orange">Đại học Đại Nam</span>
              </h1>

              <p className="text-[15.5px] text-slate-600 leading-relaxed max-w-xl">
                Trường Đại học Đại Nam đào tạo đa ngành ứng dụng với <strong className="text-slate-900">{totalMajors} ngành học mũi nhọn</strong> thuộc 4 khối Sức khỏe, Kỹ thuật – Công nghệ, Kinh tế – Kinh doanh và Ngôn ngữ – Luật – Xã hội; cam kết kết nối việc làm và quỹ học bổng lên tới 100% học phí.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#dang-ky-tu-van"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-dnu-orange hover:bg-[#dc6015] text-white font-semibold text-sm shadow-sm transition"
                >
                  Đăng ký nhận tư vấn ngay
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#nganh-dao-tao"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white hover:bg-slate-50 text-dnu-navy font-semibold text-sm border border-slate-300 transition"
                >
                  <BookOpen className="w-4 h-4" />
                  Khám phá {totalMajors} ngành học
                </a>
              </div>

              {/* Compact Institutional Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80">
                <div>
                  <div className="text-2xl font-extrabold text-dnu-navy tabular-nums">{totalMajors}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Ngành đào tạo</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-dnu-orange tabular-nums">4</div>
                  <div className="text-xs text-slate-500 mt-0.5">Khối ngành trọng điểm</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-dnu-navy tabular-nums">100%</div>
                  <div className="text-xs text-slate-500 mt-0.5">Kết nối việc làm</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-dnu-orange tabular-nums">55+ tỷ</div>
                  <div className="text-xs text-slate-500 mt-0.5">Quỹ học bổng</div>
                </div>
              </div>
            </div>

            {/* Right Hero Campus Visual */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200/90 shadow-[0_18px_45px_rgba(15,58,112,0.14)] bg-slate-100">
                <img
                  src="/dnu-campus-hero.jpg"
                  alt="Khuôn viên hiện đại Trường Đại học Đại Nam"
                  className="w-full h-[320px] sm:h-[400px] object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                        Cơ sở chính Hà Nội · Quần thể học tập hiện đại
                      </div>
                      <div className="text-sm sm:text-base font-bold mt-0.5">
                        Đào tạo gắn liền thực tiễn doanh nghiệp &amp; bệnh viện
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-white/15 backdrop-blur border border-white/25 text-[11.5px] font-semibold">
                      Kiểm định chất lượng GD
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE DNU */}
      <section id="diem-noi-bat" className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <div className="text-xs font-bold uppercase tracking-wider text-dnu-orange">
              Giá trị đào tạo khác biệt
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5">
              Vì sao thế hệ 2k9 lựa chọn Trường Đại học Đại Nam?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:border-dnu-navy/35 hover:shadow-[0_8px_24px_rgba(15,58,112,0.07)] transition"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-dnu-navy flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-[15px] font-bold text-slate-900 leading-snug">{item.title}</h3>
                  <p className="text-[13px] text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE 56 MAJORS EXPLORER */}
      <section id="nganh-dao-tao" className="py-14 bg-[#f6f8fb] border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-dnu-orange">
                Danh mục tuyển sinh 2026
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                Khám phá {totalMajors} Ngành đào tạo tại Đại học Đại Nam
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Tra cứu mã ngành, tổ hợp xét tuyển, điểm sàn Bộ GD&amp;ĐT và chính sách học bổng từng ngành.
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={majorQuery}
                onChange={(e) => setMajorQuery(e.target.value)}
                placeholder="Tìm tên ngành, mã ngành, tổ hợp..."
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy focus:ring-2 focus:ring-dnu-navy/15"
              />
            </div>
          </div>

          {/* 4 MajorGroup Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <button
              type="button"
              onClick={() => {
                setActiveGroup('ALL');
                setShowAllMajors(false);
              }}
              className={`px-4 py-2 rounded-lg text-[13px] font-semibold border transition ${
                activeGroup === 'ALL'
                  ? 'bg-dnu-navy text-white border-dnu-navy shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Tất cả ({majors.length})
            </button>

            {groups.map((g) => {
              const Icon = GROUP_ICONS[g.code] || BookOpen;
              const cnt = majors.filter((m) => (m.group?.code || m.groupCode) === g.code).length;
              return (
                <button
                  key={g.code}
                  type="button"
                  onClick={() => {
                    setActiveGroup(g.code);
                    setShowAllMajors(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold border transition ${
                    activeGroup === g.code
                      ? 'bg-dnu-navy text-white border-dnu-navy shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{g.name}</span>
                  <span className={`text-[11px] px-1.5 py-0.2 rounded ${activeGroup === g.code ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {cnt || g.count || ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Majors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleMajors.map((m) => (
              <div
                key={m.code}
                className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col justify-between hover:border-dnu-navy/40 hover:shadow-sm transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-dnu-navy">
                      {m.code}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 truncate">
                      {m.group?.name || ''}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-slate-900 leading-snug">{m.name}</h3>
                  <div className="text-xs text-slate-500 mt-1">{m.faculty}</div>

                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Tổ hợp xét tuyển:</span>
                      <span className="font-semibold text-slate-700 text-right">{m.combinations || 'A00, A01, D01'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Ngưỡng Bộ / ĐH Đại Nam:</span>
                      <span className="font-semibold text-dnu-navy tabular-nums">
                        ≥ {m.minScoreMoet ?? 15}đ / {m.minScoreDnu ?? 17}đ
                      </span>
                    </div>
                    {m.scholarshipPolicy && (
                      <div className="text-[11.5px] text-emerald-700 bg-emerald-50/70 border border-emerald-100 rounded px-2 py-1 mt-2">
                        {m.scholarshipPolicy}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectMajorForConsult(m)}
                  className="mt-3.5 w-full py-2 rounded-lg text-xs font-semibold text-dnu-navy bg-slate-50 hover:bg-dnu-navy hover:text-white border border-slate-200 hover:border-dnu-navy transition inline-flex items-center justify-center gap-1"
                >
                  Đăng ký tư vấn ngành này
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {filteredMajors.length === 0 && (
            <div className="text-center py-10 bg-white rounded-xl border border-slate-200 text-sm text-slate-500">
              Không tìm thấy ngành học phù hợp với từ khóa "{majorQuery}".
            </div>
          )}

          {filteredMajors.length > 12 && !majorQuery.trim() && (
            <div className="mt-7 text-center">
              <button
                type="button"
                onClick={() => setShowAllMajors((v) => !v)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-dnu-navy text-sm font-semibold text-dnu-navy shadow-sm transition"
              >
                {showAllMajors ? (
                  <>
                    Thu gọn danh sách
                    <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Xem đầy đủ toàn bộ {filteredMajors.length} ngành đào tạo
                    <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SCHOLARSHIPS SECTION */}
      <section id="hoc-bong" className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-9">
            <div className="text-xs font-bold uppercase tracking-wider text-dnu-orange">
              Chính sách hỗ trợ tài chính 2026
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Học bổng rộng mở — An tâm chinh phục đại học
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SCHOLARSHIPS.map((s) => (
              <div key={s.name} className={`rounded-xl border p-5 flex flex-col justify-between ${s.accent}`}>
                <div>
                  <span className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-md ${s.badge}`}>
                    Hỗ trợ {s.tier}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-3">{s.name}</h3>
                  <p className="text-[13px] text-slate-600 mt-2 leading-relaxed">{s.cond}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/70 text-[11.5px] font-medium text-slate-500">
                  Áp dụng kỳ tuyển sinh 2026 – ĐH Đại Nam
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE LEAD REGISTRATION FORM CONNECTED TO CRM */}
      <section id="dang-ky-tu-van" className="py-14 bg-[#f6f8fb] border-t border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-[0_8px_30px_rgba(15,23,42,0.06)] grid grid-cols-1 lg:grid-cols-12">
            {/* Left Info Panel */}
            <div className="lg:col-span-5 bg-dnu-navy text-white p-8 lg:p-10 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-orange-300 text-xs font-semibold">
                  <Users className="w-3.5 h-3.5" />
                  Tư vấn tuyển sinh 1-1 miễn phí
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
                  Đăng ký nhận lộ trình xét tuyển &amp; học bổng 2k9
                </h2>
                <p className="text-sm text-white/80 leading-relaxed">
                  Thông tin đăng ký của bạn sẽ được chuyển trực tiếp vào Hệ thống CRM Phòng Tuyển sinh ĐH Đại Nam để cán bộ phụ trách từng khối ngành liên hệ tư vấn ngành học, điểm chuẩn Bộ GD&amp;ĐT và học bổng nhanh nhất.
                </p>

                <ul className="space-y-2.5 pt-2 text-[13.5px] text-white/90">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-dnu-orange shrink-0 mt-0.5" />
                    <span>Định hướng chọn ngành phù hợp điểm số &amp; tính cách trong {totalMajors} ngành</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-dnu-orange shrink-0 mt-0.5" />
                    <span>Tra cứu chính xác điều kiện ngưỡng sàn Bộ GD&amp;ĐT và học bổng ĐH Đại Nam</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-dnu-orange shrink-0 mt-0.5" />
                    <span>Hướng dẫn nộp hồ sơ trực tuyến nhanh chóng, không chờ đợi</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-white/15 space-y-1.5 text-xs text-white/80">
                <div className="font-semibold text-white text-sm">Phòng Tuyển sinh – Trường Đại học Đại Nam</div>
                <div>Địa chỉ: Số 1 Phố Xốm, Phú Lãm, Hà Đông, Hà Nội</div>
                <div>Hotline / Zalo: 0961 59 55 99 · 0931 59 55 99</div>
              </div>
            </div>

            {/* Right Form */}
            <div className="lg:col-span-7 p-7 sm:p-10">
              {submitResult ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">Đăng ký tư vấn thành công!</h3>
                  <p className="text-sm text-slate-600 max-w-md">
                    {submitResult.message} Hồ sơ của bạn đã được ghi nhận vào hệ thống CRM Phòng Tuyển sinh với mã:
                  </p>
                  <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 font-mono text-base font-bold text-dnu-navy">
                    {submitResult.data?.code}
                  </div>
                  {submitResult.data?.majorName && (
                    <div className="text-xs text-slate-500">
                      Ngành quan tâm: <strong className="text-slate-700">{submitResult.data.majorName}</strong>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setSubmitResult(null)}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Đăng ký thêm hồ sơ khác
                    </button>
                    <Link
                      to={crmHref}
                      className="px-4 py-2 rounded-lg bg-dnu-navy text-white text-sm font-semibold hover:bg-dnu-navyHover inline-flex items-center gap-1.5"
                    >
                      Kiểm tra trong Cổng CRM
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleLeadSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Thông tin thí sinh đăng ký tư vấn</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Vui lòng điền thông tin cơ bản — cán bộ tư vấn ĐH Đại Nam sẽ liên hệ trong giờ hành chính.
                    </p>
                  </div>

                  {submitError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {submitError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Họ và tên thí sinh <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        value={leadForm.fullName}
                        onChange={(e) => setLeadForm({ ...leadForm, fullName: e.target.value })}
                        placeholder="Nguyễn Minh Anh"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy focus:ring-2 focus:ring-dnu-navy/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Số điện thoại <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        value={leadForm.phone}
                        onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                        placeholder="0981234567"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy focus:ring-2 focus:ring-dnu-navy/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Tỉnh / Thành phố</label>
                      <input
                        value={leadForm.province}
                        onChange={(e) => setLeadForm({ ...leadForm, province: e.target.value })}
                        placeholder="Hà Nội, Nam Định, Thanh Hóa..."
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Trường THPT</label>
                      <input
                        value={leadForm.highSchool}
                        onChange={(e) => setLeadForm({ ...leadForm, highSchool: e.target.value })}
                        placeholder="THPT Lê Quý Đôn..."
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ngành quan tâm ({totalMajors} ngành)
                      </label>
                      <select
                        value={leadForm.majorCode}
                        onChange={(e) => setLeadForm({ ...leadForm, majorCode: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-dnu-navy"
                      >
                        <option value="">-- Chọn ngành muốn tư vấn --</option>
                        {majors.map((m) => (
                          <option key={m.code} value={m.code}>
                            {m.code} – {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Điểm dự kiến 3 môn tổ hợp
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max="30"
                        value={leadForm.scoreTohop}
                        onChange={(e) => setLeadForm({ ...leadForm, scoreTohop: e.target.value })}
                        placeholder="VD: 22.5"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Câu hỏi thêm (nếu có)</label>
                    <textarea
                      rows={2}
                      value={leadForm.note}
                      onChange={(e) => setLeadForm({ ...leadForm, note: e.target.value })}
                      placeholder="Hỏi về học phí, học bổng, ký túc xá hoặc phương thức xét học bạ..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-dnu-navy"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-lg bg-dnu-orange hover:bg-[#dc6015] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Đang gửi thông tin...' : 'Gửi đăng ký nhận tư vấn ngay'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* STAFF CRM PORTAL CALLOUT + FOOTER */}
      <section className="bg-dnu-navy text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 border-b border-white/10">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-orange-300">
              Dành cho Cán bộ Phòng Tuyển sinh &amp; Ban Quản lý
            </div>
            <h3 className="text-lg sm:text-xl font-bold mt-1">
              Hệ thống CRM Quản lý Hồ sơ Thí sinh &amp; Trợ lý AI NLP Tư vấn
            </h3>
            <p className="text-xs sm:text-[13px] text-white/75 mt-1">
              Phân quyền 3 cấp khối ngành · Chống trùng lặp · Vòng Làm quen / 3 Phân / 7 Chốt · Bot AI {totalMajors} ngành &amp; Báo cáo tháng
            </p>
          </div>
          <Link
            to={crmHref}
            className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-dnu-navy hover:bg-orange-50 font-bold text-sm transition shadow-sm"
          >
            {user ? 'Mở Bảng điều khiển CRM' : 'Đăng nhập Cổng CRM Nội bộ'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/65">
          <div>© 2026 Trường Đại học Đại Nam – Phòng Tuyển sinh &amp; Truyền thông.</div>
          <div>Đồ án Tốt nghiệp CNTT K17 · Đinh Ngọc Chính (MSV: 1771020103)</div>
        </div>
      </section>
    </div>
  );
}
