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
import { Download, RefreshCw, ChevronRight } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_META, formatDate } from '../utils/labels';
import { StatusDot } from '../components/StatusBadge';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const SOURCE_PALETTE = ['#123a6d', '#3b74b8', '#ef6c1e', '#0d9488', '#64748b', '#94a3b8', '#cbd5e1'];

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
    return (
      <div className="panel p-12 text-center text-sm text-slate-400">
        Đang tải dữ liệu thống kê...
      </div>
    );
  }

  const {
    kpi,
    funnel = [],
    upcomingFollowUps = [],
    byStatus,
    byMajor,
    bySource,
    consultantPerformance,
  } = stats;
  const totalSource = bySource.reduce((sum, s) => sum + s.count, 0) || 1;
  const canExport = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);

  const statusBarColors = byStatus.map((s) => {
    if (s.status === 'NEEDS_SUPPLEMENT') return '#d97706';
    if (s.status === 'APPROVED' || s.status === 'ENROLLED') return '#15803d';
    if (s.status === 'CLOSED') return '#94a3b8';
    return '#1e4e8c';
  });

  const statusChartData = {
    labels: byStatus.map((s) => STATUS_META[s.status]?.label || s.label),
    datasets: [
      {
        label: 'Số hồ sơ',
        data: byStatus.map((s) => s.count),
        backgroundColor: statusBarColors,
        borderRadius: 4,
        maxBarThickness: 34,
      },
    ],
  };

  const sourceChartData = {
    labels: bySource.map((s) => s.source),
    datasets: [
      {
        data: bySource.map((s) => s.count),
        backgroundColor: bySource.map((_, idx) => SOURCE_PALETTE[idx % SOURCE_PALETTE.length]),
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 3,
      },
    ],
  };

  const now = new Date();

  return (
    <div className="space-y-5">
      {/* Compact Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Tổng quan tuyển sinh</h1>
          {user?.role === 'CONSULTANT' && (
            <p className="text-xs text-slate-500 mt-0.5">Phạm vi: Hồ sơ được phân công cho bạn</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchStats} className="btn-secondary text-[13px]">
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            Làm mới
          </button>
          {canExport && (
            <button onClick={handleExport} disabled={exporting} className="btn-secondary text-[13px]">
              <Download className="w-3.5 h-3.5 text-slate-500" />
              {exporting ? 'Đang xuất...' : 'Xuất Excel'}
            </button>
          )}
        </div>
      </div>

      {/* Unified KPI Metric Strip */}
      <div className="panel grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <Link to="/applicants" className="p-4 hover:bg-slate-50/70 transition block">
          <div className="text-xs font-medium text-slate-500">Hồ sơ đang quản lý</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {kpi.totalApplicants}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">
            Đã gộp lưu trữ: {kpi.mergedArchivedCount}
          </div>
        </Link>

        <Link
          to={user?.role === 'CONSULTANT' ? '/applicants' : '/assignments'}
          className="p-4 hover:bg-slate-50/70 transition block"
        >
          <div className="text-xs font-medium text-slate-500">Chưa phân công</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {kpi.unassignedCount}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">Chờ giao cán bộ tư vấn</div>
        </Link>

        <Link
          to={user?.role === 'CONSULTANT' ? '/applicants' : '/duplicates'}
          className="p-4 hover:bg-slate-50/70 transition block"
        >
          <div className="text-xs font-medium text-slate-500">Nhóm nghi trùng</div>
          <div
            className={`text-2xl font-semibold tabular-nums mt-1.5 ${
              kpi.duplicateGroupCount > 0 ? 'text-dnu-orange' : 'text-slate-900'
            }`}
          >
            {kpi.duplicateGroupCount}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">Cần rà soát &amp; gộp</div>
        </Link>

        <Link
          to="/applicants?overdueFollowUp=true"
          className="p-4 hover:bg-slate-50/70 transition block"
        >
          <div className="text-xs font-medium text-slate-500">Đến / quá hạn hẹn gọi</div>
          <div
            className={`text-2xl font-semibold tabular-nums mt-1.5 ${
              kpi.overdueFollowUpCount > 0 ? 'text-amber-600' : 'text-slate-900'
            }`}
          >
            {kpi.overdueFollowUpCount}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">
            Cần bổ sung giấy tờ: {kpi.needsSupplementCount}
          </div>
        </Link>

        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Đã duyệt / Nhập học</div>
          <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {kpi.approvedCount + kpi.enrolledCount}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">
            Duyệt: {kpi.approvedCount} · Nhập học: {kpi.enrolledCount}
          </div>
        </div>
      </div>

      {/* Actionable Follow-up Queue + Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Lịch hẹn chăm sóc gần nhất</h2>
            <Link
              to="/applicants?overdueFollowUp=true"
              className="text-xs font-medium text-dnu-navy hover:underline"
            >
              Xem tất cả →
            </Link>
          </div>
          {upcomingFollowUps.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-slate-400">
              Chưa có lịch hẹn gọi lại nào đang mở.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                  <tr>
                    <th className="py-2 px-4 text-left">Thí sinh</th>
                    <th className="py-2 px-3 text-left">Điện thoại</th>
                    <th className="py-2 px-3 text-left">Trạng thái</th>
                    <th className="py-2 px-3 text-left">Ngày hẹn</th>
                    <th className="py-2 px-4 text-right w-14" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingFollowUps.map((item) => {
                    const isOverdue = new Date(item.nextFollowUpAt) <= now;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <Link
                            to={`/applicants/${item.id}`}
                            className="font-medium text-slate-900 hover:text-dnu-navy hover:underline block"
                          >
                            {item.fullName}
                          </Link>
                          <div className="text-[11.5px] text-slate-400">
                            {item.major?.name || item.code}
                            {user?.role !== 'CONSULTANT' && item.assignedTo?.fullName
                              ? ` · ${item.assignedTo.fullName}`
                              : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-700 font-medium">
                          {item.phone}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusDot status={item.status} />
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <span
                            className={`text-xs ${
                              isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-600'
                            }`}
                          >
                            {formatDate(item.nextFollowUpAt)}
                            {isOverdue ? ' (quá hạn)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link
                            to={`/applicants/${item.id}`}
                            className="inline-flex items-center text-xs font-medium text-dnu-navy hover:underline"
                          >
                            Gọi <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Conversion Funnel */}
        <div className="lg:col-span-5 panel p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-800">Tiến độ chuyển đổi hồ sơ</h2>
              <span className="text-xs text-slate-400">Tỷ lệ tích lũy</span>
            </div>
            <div className="space-y-4">
              {funnel.map((step, idx) => (
                <div key={step.key}>
                  <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                    <span className="font-medium text-slate-700">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="tabular-nums">
                      <strong className="text-slate-900 font-semibold">{step.count}</strong>
                      <span className="text-xs text-slate-400 ml-1.5">({step.rate}%)</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 3 ? 'bg-emerald-600' : 'bg-dnu-navy'
                      }`}
                      style={{ width: `${Math.max(step.count > 0 ? 4 : 0, step.rate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-slate-100 text-[11.5px] text-slate-400">
            Tính trên toàn bộ {kpi.totalApplicants} hồ sơ đang quản lý (không bao gồm hồ sơ đã gộp lưu trữ).
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 panel p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Hồ sơ theo trạng thái</h2>
            <span className="text-xs text-slate-400">Đơn vị: hồ sơ</span>
          </div>
          <div className="h-[250px]">
            <Bar
              data={statusChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#0f172a',
                    padding: 10,
                    cornerRadius: 6,
                    titleFont: { size: 12, weight: '600' },
                    bodyFont: { size: 12 },
                  },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: '#f1f5f9' },
                    ticks: { precision: 0, color: '#64748b', font: { size: 11 } },
                  },
                  x: {
                    border: { display: false },
                    grid: { display: false },
                    ticks: { color: '#475569', font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 panel p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Nguồn tiếp nhận</h2>
            <span className="text-xs text-slate-400">{kpi.totalApplicants} hồ sơ</span>
          </div>
          <div className="flex-1 flex flex-col sm:flex-row items-center gap-5">
            <div className="w-[165px] h-[165px] shrink-0">
              <Doughnut
                data={sourceChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '70%',
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: '#0f172a',
                      padding: 9,
                      cornerRadius: 6,
                    },
                  },
                }}
              />
            </div>
            <div className="flex-1 w-full space-y-2 text-[12.5px]">
              {bySource.map((s, idx) => {
                const pct = Math.round((s.count / totalSource) * 100);
                return (
                  <div key={s.source} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: SOURCE_PALETTE[idx % SOURCE_PALETTE.length] }}
                      />
                      <span className="text-slate-700 truncate">{s.source}</span>
                    </div>
                    <div className="tabular-nums shrink-0 text-right">
                      <span className="font-medium text-slate-900">{s.count}</span>
                      <span className="text-slate-400 ml-1.5 w-9 inline-block">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Data Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="panel overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Theo ngành đăng ký</h2>
            <span className="text-xs text-slate-400">{byMajor.length} ngành</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-left">Ngành học</th>
                  <th className="py-2.5 px-3 text-right w-20">Số HS</th>
                  <th className="py-2.5 px-4 text-left w-32">Tỷ trọng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byMajor.map((m) => {
                  const pct =
                    kpi.totalApplicants > 0 ? Math.round((m.count / kpi.totalApplicants) * 100) : 0;
                  return (
                    <tr key={m.code} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <span className="text-slate-800 font-medium">{m.name}</span>
                        {m.code !== 'KHAC' && (
                          <span className="ml-2 text-[11.5px] font-mono text-slate-400">{m.code}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-800 tabular-nums">
                        {m.count}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-dnu-navy rounded-full"
                              style={{ width: `${Math.max(3, pct)}%` }}
                            />
                          </div>
                          <span className="text-[11.5px] text-slate-500 tabular-nums w-8 text-right">
                            {pct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {consultantPerformance.length > 0 && (
          <div className="panel overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Tình hình xử lý theo cán bộ tư vấn</h2>
              <Link to="/assignments" className="text-xs font-medium text-dnu-navy hover:underline">
                Phân công →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-left">Cán bộ</th>
                    <th className="py-2.5 px-2.5 text-right">Được giao</th>
                    <th className="py-2.5 px-2.5 text-right">Đã liên hệ</th>
                    <th className="py-2.5 px-2.5 text-right">Lượt CS</th>
                    <th className="py-2.5 px-4 text-right">Duyệt / NH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {consultantPerformance.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{c.fullName}</div>
                        <div className="text-[11.5px] text-slate-400">{c.email}</div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-medium text-slate-800">{c.assigned}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-700">{c.contacted}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-600">{c.careLogs}</td>
                      <td className="py-2.5 px-4 text-right font-medium text-emerald-700">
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
