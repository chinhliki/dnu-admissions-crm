import React, { useEffect, useState, useCallback } from 'react';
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
import { Download, RefreshCw, FileSpreadsheet } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_META, QC_LABEL_META, canReviewRole, isTopManager } from '../utils/labels';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const SOURCE_PALETTE = ['#123a6d', '#3b74b8', '#ef6c1e', '#0d9488', '#64748b', '#94a3b8', '#cbd5e1'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const params = month ? { month } : {};
      const res = await api.get('/stats/overview', { params });
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleExportMonthly = async () => {
    setExporting(true);
    try {
      const params = month ? { month } : {};
      const res = await api.get('/applicants/excel/monthly-report', {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Bao_Cao_Thang_CRM_DNU_${month || 'Tong_Hop'}.xlsx`;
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
    scope,
    kpi,
    roundMetrics = [],
    byMajorGroup = [],
    byRegion = [],
    qcBreakdown = [],
    byStatus,
    byMajor,
    bySource,
    consultantPerformance,
  } = stats;

  const totalSource = bySource.reduce((sum, s) => sum + s.count, 0) || 1;
  const canExport = canReviewRole(user?.role);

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

  return (
    <div className="space-y-5">
      {/* Compact Header with Month Filter & Monthly Executive Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Tổng quan &amp; Báo cáo tuyển sinh</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Phạm vi: {scope?.department || 'Phòng Tuyển sinh ĐH Đại Nam'}
            {scope?.majorGroup ? ` · ${scope.majorGroup}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-300 rounded-md px-2.5 py-1 text-xs">
            <span className="text-slate-500">Kỳ báo cáo:</span>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="text-xs text-slate-800 bg-transparent focus:outline-none"
            />
            {month && (
              <button
                type="button"
                onClick={() => setMonth('')}
                className="text-[11px] text-dnu-navy hover:underline ml-1"
              >
                Tất cả
              </button>
            )}
          </div>

          <button onClick={fetchStats} className="btn-secondary text-[13px]">
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            Làm mới
          </button>

          {canExport && (
            <button onClick={handleExportMonthly} disabled={exporting} className="btn-primary text-[13px]">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {exporting ? 'Đang xuất...' : 'Báo cáo tháng (.xlsx)'}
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
          <div className="text-[11.5px] text-slate-400 mt-1">Chờ giao TVT phụ trách</div>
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
          to="/applicants?status=DOCS_SUBMITTED"
          className="p-4 hover:bg-slate-50/70 transition block"
        >
          <div className="text-xs font-medium text-slate-500">Tỷ lệ chốt nộp hồ sơ</div>
          <div
            className={`text-2xl font-semibold tabular-nums mt-1.5 ${
              kpi.submitRatePct >= 30 ? 'text-emerald-700' : 'text-amber-600'
            }`}
          >
            {kpi.submitRatePct}%
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">
            {kpi.submittedCount} HS nộp · Mục tiêu ≥ 30%
          </div>
        </Link>

        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Điểm AI QC / Nhập học</div>
          <div className="text-2xl font-semibold text-dnu-navy tabular-nums mt-1.5">
            {kpi.avgQcScore !== null ? `${kpi.avgQcScore}đ` : '—'}
          </div>
          <div className="text-[11.5px] text-slate-400 mt-1">
            Duyệt: {kpi.approvedCount} · Nhập học: {kpi.enrolledCount}
          </div>
        </div>
      </div>

      {/* 4 CRM Rounds vs Configurable Thresholds */}
      {roundMetrics.length > 0 && (
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                Quản lý tư vấn theo Vòng &amp; Ngưỡng KPI tự chọn
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Vòng 1 (Làm quen) → Vòng 2 (3 Phân) → Vòng 3 (7 Chốt, mục tiêu submit) → Vòng 4 (Nhập học)
              </p>
            </div>
            {isTopManager(user?.role) && (
              <Link to="/ai-assistant" className="text-xs font-medium text-dnu-navy hover:underline">
                Tùy chỉnh ngưỡng vòng →
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {roundMetrics.map((r) => (
              <div key={r.roundNumber} className="border border-slate-200 rounded-md p-3.5 bg-[#fcfcfd]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-dnu-navy">{r.shortLabel}</span>
                  <span
                    className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                      r.passedTarget
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {r.passedTarget ? 'Đạt ngưỡng' : 'Chưa đạt'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-2 tabular-nums">
                  <span className="text-xl font-semibold text-slate-900">{r.actualPct}%</span>
                  <span className="text-xs text-slate-400">Ngưỡng: ≥ {r.targetConversionPct}%</span>
                </div>
                <div className="mt-2 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${r.passedTarget ? 'bg-emerald-600' : 'bg-dnu-navy'}`}
                    style={{ width: `${Math.min(100, Math.max(r.achievedCount > 0 ? 4 : 0, r.actualPct))}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-2 flex justify-between tabular-nums">
                  <span>Đạt: {r.achievedCount} HS</span>
                  <span>Thang điểm ≥ {r.minPassScore}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Major Groups (4 Khối ngành) + Regions + AI QC Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 panel p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Phân bổ theo 4 Khối ngành (59 ngành)</h2>
            <span className="text-xs text-slate-400">3 cấp QL</span>
          </div>
          <div className="space-y-3">
            {byMajorGroup.map((g) => {
              const pct = kpi.totalApplicants > 0 ? Math.round((g.count / kpi.totalApplicants) * 100) : 0;
              return (
                <div key={g.code}>
                  <div className="flex items-baseline justify-between text-[13px] mb-1">
                    <span className="font-medium text-slate-700 truncate pr-2">
                      {g.name} <span className="text-[11px] text-slate-400">({g.majorCount} ngành)</span>
                    </span>
                    <span className="tabular-nums text-xs shrink-0">
                      <strong className="text-slate-900">{g.count}</strong>{' '}
                      <span className="text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-dnu-navy rounded-full" style={{ width: `${Math.max(g.count > 0 ? 3 : 0, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 panel p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Theo Vùng miền</h2>
            <span className="text-xs text-slate-400">2k9</span>
          </div>
          <div className="space-y-2.5 text-[13px]">
            {byRegion.map((r) => {
              const pct = kpi.totalApplicants > 0 ? Math.round((r.count / kpi.totalApplicants) * 100) : 0;
              return (
                <div key={r.region} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                  <span className="text-slate-700">{r.region}</span>
                  <span className="tabular-nums">
                    <strong className="text-slate-900 font-medium">{r.count}</strong>
                    <span className="text-xs text-slate-400 ml-1.5">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 panel p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Cảnh báo QC tư vấn (AI NLP)</h2>
            <Link to="/ai-assistant" className="text-xs text-dnu-navy hover:underline">
              Mở AI QC →
            </Link>
          </div>
          {qcBreakdown.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Chưa có lượt tư vấn nào được chấm điểm QC. Ghi nhật ký chăm sóc để AI phân tích tự động.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {qcBreakdown.map((q) => (
                <div key={q.label} className="flex items-center justify-between gap-2 py-1">
                  <span
                    className={`px-2 py-0.5 rounded font-medium truncate ${
                      QC_LABEL_META[q.label]?.cls || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {q.title}
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums shrink-0">{q.count} HS</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 panel p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Hồ sơ theo trạng thái</h2>
            <span className="text-xs text-slate-400">Đơn vị: hồ sơ</span>
          </div>
          <div className="h-[245px]">
            <Bar
              data={statusChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { backgroundColor: '#0f172a', padding: 10, cornerRadius: 6 },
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
            <div className="w-[160px] h-[160px] shrink-0">
              <Doughnut
                data={sourceChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '70%',
                  plugins: { legend: { display: false } },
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
            <h2 className="text-sm font-semibold text-slate-800">Top ngành đăng ký nhiều nhất</h2>
            <span className="text-xs text-slate-400">{byMajor.length} ngành phát sinh</span>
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
                {byMajor.slice(0, 10).map((m) => {
                  const pct =
                    kpi.totalApplicants > 0 ? Math.round((m.count / kpi.totalApplicants) * 100) : 0;
                  return (
                    <tr key={m.code} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="text-slate-800 font-medium">{m.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {m.code !== 'KHAC' ? `${m.code} · ` : ''}{m.groupName}
                        </div>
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
              <h2 className="text-sm font-semibold text-slate-800">Hiệu suất Tư vấn tuyển sinh (TVT) &amp; QC AI</h2>
              <Link to="/assignments" className="text-xs font-medium text-dnu-navy hover:underline">
                Phân công →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-left">Cán bộ TVT</th>
                    <th className="py-2.5 px-2 text-right">Giao</th>
                    <th className="py-2.5 px-2 text-right">Nộp HS</th>
                    <th className="py-2.5 px-2 text-right">QC AI</th>
                    <th className="py-2.5 px-4 text-right">Nhập học</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {consultantPerformance.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{c.fullName}</div>
                        <div className="text-[11px] text-slate-400">{c.groupName}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-slate-800">{c.assigned}</td>
                      <td className="py-2.5 px-2 text-right">
                        <span className={c.submitRatePct >= 30 ? 'text-emerald-700 font-medium' : 'text-slate-700'}>
                          {c.submittedOrApproved} ({c.submitRatePct}%)
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-medium text-dnu-navy">
                        {c.avgQcScore !== null ? `${c.avgQcScore}đ` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-emerald-700">{c.enrolled}</td>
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
