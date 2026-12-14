import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Users,
  UserPlus,
  CopyCheck,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_META } from '../utils/labels';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await api.get('/stats/overview');
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/applicants/excel/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Bao_Cao_Ho_So_Thi_Sinh_DNU.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  if (loading || !stats) {
    return <div className="p-8 text-center text-slate-500">Đang tải dữ liệu thống kê...</div>;
  }

  const { kpi, byStatus, byMajor, bySource, consultantPerformance } = stats;

  const statusChartData = {
    labels: byStatus.map((s) => s.label),
    datasets: [
      {
        label: 'Số hồ sơ',
        data: byStatus.map((s) => s.count),
        backgroundColor: byStatus.map((s) => STATUS_META[s.status]?.hex || '#1d4ed8'),
        borderRadius: 6,
      },
    ],
  };

  const sourceColors = ['#0f3a70', '#f37021', '#0d9488', '#2563eb', '#d97706', '#7c3aed', '#64748b'];
  const sourceChartData = {
    labels: bySource.map((s) => s.source),
    datasets: [
      {
        data: bySource.map((s) => s.count),
        backgroundColor: bySource.map((_, idx) => sourceColors[idx % sourceColors.length]),
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const canExport = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-dnu-navy">Tổng quan &amp; Thống kê tuyển sinh</h1>
          <p className="text-sm text-slate-500">
            {user?.role === 'CONSULTANT'
              ? 'Số liệu thống kê các hồ sơ thí sinh đang được phân công cho bạn.'
              : 'Báo cáo tình hình hồ sơ thí sinh, xử lý trùng lặp và hiệu quả chăm sóc toàn Phòng Tuyển sinh.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchStats}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
          >
            <RefreshCw className="w-4 h-4" />
            Làm mới
          </button>
          {canExport && (
            <button
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Đang xuất...' : 'Xuất báo cáo Excel'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Link to="/applicants" className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition border-t-4 border-t-blue-700">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Tổng hồ sơ hoạt động</span>
            <Users className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpi.totalApplicants}</div>
          <div className="text-xs text-slate-500 mt-1">Đã gộp lưu vết: {kpi.mergedArchivedCount} hồ sơ</div>
        </Link>

        <Link to={user?.role === 'CONSULTANT' ? '/applicants' : '/assignments'} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition border-t-4 border-t-sky-500">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Chưa phân công tư vấn</span>
            <UserPlus className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpi.unassignedCount}</div>
          <div className="text-xs text-sky-700 mt-1 font-medium">Chờ phân bổ cán bộ phụ trách</div>
        </Link>

        <Link to={user?.role === 'CONSULTANT' ? '/applicants' : '/duplicates'} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition border-t-4 border-t-dnu-orange">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Cụm nghi trùng lặp</span>
            <CopyCheck className="w-4 h-4 text-dnu-orange" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpi.duplicateGroupCount}</div>
          <div className="text-xs text-orange-700 mt-1 font-medium">Cần rà soát &amp; gộp hồ sơ</div>
        </Link>

        <Link to="/applicants?overdueFollowUp=true" className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition border-t-4 border-t-amber-500">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Đến hạn / Quá hạn gọi</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpi.overdueFollowUpCount}</div>
          <div className="text-xs text-amber-700 mt-1 font-medium">Cần bổ sung: {kpi.needsSupplementCount} hồ sơ</div>
        </Link>

        <div className="bg-white rounded-xl border border-slate-200 p-4 border-t-4 border-t-emerald-600">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Đã duyệt / Nhập học</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5">
            {kpi.approvedCount + kpi.enrolledCount}
          </div>
          <div className="text-xs text-emerald-700 mt-1 font-medium">
            Duyệt: {kpi.approvedCount} • Nhập học: {kpi.enrolledCount}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-dnu-navy mb-4">Phân bố hồ sơ theo trạng thái xử lý</h2>
          <div className="h-72">
            <Bar
              data={statusChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                  x: { ticks: { font: { size: 11 } } },
                },
              }}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-dnu-navy mb-4">Tỷ trọng theo nguồn tiếp nhận</h2>
          <div className="h-72 flex items-center justify-center">
            <Doughnut
              data={sourceChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Tables: By Major & Consultant Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-dnu-navy mb-3">Thống kê hồ sơ theo ngành quan tâm</h2>
          <div className="space-y-3">
            {byMajor.map((m) => {
              const pct = kpi.totalApplicants > 0 ? Math.round((m.count / kpi.totalApplicants) * 100) : 0;
              return (
                <div key={m.code}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-700 truncate pr-2">
                      {m.code !== 'KHAC' ? `${m.code} – ` : ''}{m.name}
                    </span>
                    <span className="text-dnu-navy shrink-0">{m.count} hồ sơ ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-dnu-navy rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {consultantPerformance.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-dnu-navy mb-3">Hiệu quả chăm sóc theo Cán bộ tư vấn</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                    <th className="py-2 pr-2">Cán bộ tư vấn</th>
                    <th className="py-2 px-2 text-center">Được giao</th>
                    <th className="py-2 px-2 text-center">Đã liên hệ</th>
                    <th className="py-2 px-2 text-center">Lượt CS</th>
                    <th className="py-2 pl-2 text-center">Duyệt / NH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consultantPerformance.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-slate-800">{c.fullName}</div>
                        <div className="text-xs text-slate-400">{c.email}</div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold text-slate-700">{c.assigned}</td>
                      <td className="py-2.5 px-2 text-center text-blue-700 font-semibold">{c.contacted}</td>
                      <td className="py-2.5 px-2 text-center text-slate-600">{c.careLogs}</td>
                      <td className="py-2.5 pl-2 text-center font-bold text-emerald-700">
                        {c.submittedOrApproved} / {c.enrolled}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
