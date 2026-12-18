import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Upload,
  Download,
  AlertTriangle,
  X,
  ChevronRight,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_META, SOURCES, formatDate } from '../utils/labels';
import { StatusDot, InterestTag, DocProgressBadge } from '../components/StatusBadge';

export default function ApplicantsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [majors, setMajors] = useState([]);
  const [consultants, setConsultants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    q: '',
    status: searchParams.get('status') || '',
    majorId: '',
    assignedToId: '',
    unassigned: searchParams.get('unassigned') || '',
    source: '',
    interestLevel: '',
    overdueFollowUp: searchParams.get('overdueFollowUp') || '',
    sort: 'newest',
    page: 1,
  });

  // Sync URL query param changes (e.g. from Dashboard links)
  useEffect(() => {
    const overdue = searchParams.get('overdueFollowUp') || '';
    const st = searchParams.get('status') || '';
    const un = searchParams.get('unassigned') || '';
    setFilters((f) => {
      if (f.overdueFollowUp === overdue && f.status === st && f.unassigned === un) return f;
      return { ...f, overdueFollowUp: overdue, status: st, unassigned: un, page: 1 };
    });
  }, [searchParams]);

  // Debounce search input 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => (f.q === searchInput ? f : { ...f, q: searchInput, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Create Modal state
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    cccd: '',
    email: '',
    province: '',
    highSchool: '',
    majorId: '',
    source: 'Nhập trực tiếp',
    interestLevel: 'HOT',
    interestedNote: '',
  });
  const [createError, setCreateError] = useState('');
  const [dupWarning, setDupWarning] = useState([]);
  const [saving, setSaving] = useState(false);

  // Import Excel Modal state
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const fetchMeta = useCallback(async () => {
    try {
      const mRes = await api.get('/majors');
      setMajors(mRes.data.data || []);
      if (['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role)) {
        const uRes = await api.get('/users?role=CONSULTANT&activeOnly=true');
        setConsultants(uRes.data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [user?.role]);

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 15, ...filters };
      Object.keys(params).forEach((k) => {
        if (!params[k]) delete params[k];
      });
      const res = await api.get('/applicants', { params });
      setItems(res.data.data || []);
      setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);
  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.status ||
      filters.majorId ||
      filters.assignedToId ||
      filters.unassigned ||
      filters.source ||
      filters.interestLevel ||
      filters.overdueFollowUp
  );

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
    setFilters({
      q: '',
      status: '',
      majorId: '',
      assignedToId: '',
      unassigned: '',
      source: '',
      interestLevel: '',
      overdueFollowUp: '',
      sort: 'newest',
      page: 1,
    });
  };

  const applyQuickView = (preset) => {
    setSearchParams({});
    if (preset === 'all') {
      setFilters((f) => ({ ...f, status: '', overdueFollowUp: '', unassigned: '', page: 1 }));
    } else if (preset === 'overdue') {
      setFilters((f) => ({ ...f, status: '', overdueFollowUp: 'true', unassigned: '', sort: 'followUp', page: 1 }));
    } else if (preset === 'unassigned') {
      setFilters((f) => ({ ...f, status: '', overdueFollowUp: '', unassigned: 'true', assignedToId: '', page: 1 }));
    } else {
      setFilters((f) => ({ ...f, status: preset, overdueFollowUp: '', unassigned: '', page: 1 }));
    }
  };

  const activePreset = filters.overdueFollowUp
    ? 'overdue'
    : filters.unassigned
    ? 'unassigned'
    : filters.status || 'all';

  const handleCreate = async (e, allowDuplicate = false) => {
    if (e) e.preventDefault();
    setCreateError('');
    setSaving(true);
    try {
      await api.post('/applicants', { ...form, allowDuplicate });
      setShowCreate(false);
      setDupWarning([]);
      setForm({
        fullName: '',
        phone: '',
        cccd: '',
        email: '',
        province: '',
        highSchool: '',
        majorId: '',
        source: 'Nhập trực tiếp',
        interestLevel: 'HOT',
        interestedNote: '',
      });
      fetchApplicants();
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.duplicates) {
        setDupWarning(err.response.data.duplicates);
        setCreateError(err.response.data.message);
      } else {
        setCreateError(err.response?.data?.message || 'Không thể lưu hồ sơ mới.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const res = await api.get('/applicants/excel/template', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Mau_Import_Ho_So_Thi_Sinh_DNU.xlsx';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('skipDuplicates', String(skipDuplicates));
      const res = await api.post('/applicants/excel/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      fetchApplicants();
    } catch (err) {
      setImportResult({ error: err.response?.data?.message || 'Nhập tệp Excel thất bại.' });
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    const params = { ...filters };
    delete params.page;
    delete params.sort;
    Object.keys(params).forEach((k) => {
      if (!params[k]) delete params[k];
    });
    const res = await api.get('/applicants/excel/export', { params, responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Danh_Sach_Ho_So_Thi_Sinh_DNU.xlsx';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const canCreate = ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(user?.role);
  const canExport = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);
  const canSeeAll = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);

  const quickTabs = [
    { key: 'all', label: 'Tất cả' },
    { key: 'NEW', label: 'Mới tiếp nhận' },
    { key: 'CONTACTING', label: 'Đang tư vấn' },
    { key: 'DOCS_SUBMITTED', label: 'Đã nộp hồ sơ' },
    { key: 'NEEDS_SUPPLEMENT', label: 'Cần bổ sung' },
    { key: 'overdue', label: 'Quá hạn hẹn' },
    ...(canSeeAll ? [{ key: 'unassigned', label: 'Chưa phân công' }] : []),
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-lg font-semibold text-slate-900">Hồ sơ thí sinh</h1>
          <span className="text-xs text-slate-500 tabular-nums">
            {pagination.total} hồ sơ
            {user?.role === 'CONSULTANT' ? ' phụ trách' : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <button
              onClick={() => {
                setShowImport(true);
                setImportResult(null);
                setImportFile(null);
              }}
              className="btn-secondary text-[13px]"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              Nhập Excel
            </button>
          )}
          {canExport && (
            <button onClick={handleExport} className="btn-secondary text-[13px]">
              <Download className="w-3.5 h-3.5 text-slate-500" />
              Xuất Excel
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => {
                setShowCreate(true);
                setCreateError('');
                setDupWarning([]);
              }}
              className="btn-primary text-[13px]"
            >
              <Plus className="w-4 h-4" />
              Thêm hồ sơ
            </button>
          )}
        </div>
      </div>

      {/* Unified Quick Tabs + Filter + Data Table Panel */}
      <div className="panel overflow-hidden">
        {/* Quick Filter Tabs */}
        <div className="flex items-center gap-1 px-3 border-b border-slate-200 bg-[#fafbfc] overflow-x-auto">
          {quickTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => applyQuickView(t.key)}
              className={`px-3 py-2.5 text-[12.5px] font-medium border-b-2 -mb-px whitespace-nowrap transition ${
                activePreset === t.key
                  ? 'border-dnu-navy text-dnu-navy'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Toolbar Filters */}
        <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white">
          <div className="relative flex-1 min-w-[210px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm mã HS, họ tên, SĐT, CCCD..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-md text-[13px] focus:outline-none focus:border-dnu-navy focus:ring-2 focus:ring-dnu-navy/15"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
            className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 focus:outline-none focus:border-dnu-navy"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <select
            value={filters.majorId}
            onChange={(e) => setFilters((f) => ({ ...f, majorId: e.target.value, page: 1 }))}
            className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 max-w-[185px] focus:outline-none focus:border-dnu-navy"
          >
            <option value="">Tất cả ngành học</option>
            {majors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} – {m.name}
              </option>
            ))}
          </select>

          <select
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, page: 1 }))}
            className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 focus:outline-none focus:border-dnu-navy"
          >
            <option value="">Tất cả nguồn</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {canSeeAll && (
            <select
              value={filters.assignedToId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, assignedToId: e.target.value, unassigned: '', page: 1 }))
              }
              className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 focus:outline-none focus:border-dnu-navy"
            >
              <option value="">Tất cả cán bộ</option>
              {consultants.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
          )}

          <select
            value={filters.interestLevel}
            onChange={(e) => setFilters((f) => ({ ...f, interestLevel: e.target.value, page: 1 }))}
            className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 focus:outline-none focus:border-dnu-navy"
          >
            <option value="">Mức quan tâm</option>
            <option value="HOT">Cao (Data nóng)</option>
            <option value="WARM">Trung bình</option>
            <option value="COLD">Thấp</option>
          </select>

          <select
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value, page: 1 }))}
            className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700 ml-auto focus:outline-none focus:border-dnu-navy"
            title="Sắp xếp danh sách"
          >
            <option value="newest">Mới nhất</option>
            <option value="followUp">Hẹn gọi gần nhất</option>
            <option value="name">Tên A – Z</option>
            <option value="oldest">Cũ nhất</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-slate-500 hover:text-dnu-navy px-1.5 py-1"
            >
              Xóa lọc
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
              <tr>
                <th className="py-2.5 px-4 text-left">Thí sinh</th>
                <th className="py-2.5 px-3 text-left">Liên hệ</th>
                <th className="py-2.5 px-3 text-left">Ngành / Nguồn</th>
                <th className="py-2.5 px-3 text-left">Mục HS nộp</th>
                <th className="py-2.5 px-3 text-left">Quan tâm</th>
                <th className="py-2.5 px-3 text-left">Trạng thái</th>
                <th className="py-2.5 px-3 text-left">Phụ trách</th>
                <th className="py-2.5 px-4 text-right w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Đang tải danh sách...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Không có hồ sơ phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                items.map((a) => {
                  const isOverdue =
                    a.nextFollowUpAt &&
                    new Date(a.nextFollowUpAt) <= new Date() &&
                    !['ENROLLED', 'CLOSED'].includes(a.status);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4">
                        <Link
                          to={`/applicants/${a.id}`}
                          className="font-medium text-slate-900 hover:text-dnu-navy hover:underline block"
                        >
                          {a.fullName}
                        </Link>
                        <div className="text-[11.5px] text-slate-500 mt-0.5">
                          <span className="font-mono text-slate-600">{a.code}</span>
                          {a.highSchool ? ` · ${a.highSchool}` : ''}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 tabular-nums">
                        <div className="text-slate-800 font-medium">{a.phone}</div>
                        <div className="text-[11.5px] text-slate-400">{a.cccd || 'Chưa có CCCD'}</div>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="text-slate-800">{a.major?.name || 'Chưa chọn ngành'}</div>
                        <div className="text-[11.5px] text-slate-400">
                          {a.source} · {a.careLogCount} lượt CS
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <DocProgressBadge
                          checklist={a.docChecklist}
                          documentCount={a.documentCount || 0}
                        />
                      </td>

                      <td className="py-2.5 px-3">
                        <InterestTag level={a.interestLevel} />
                      </td>

                      <td className="py-2.5 px-3">
                        <StatusDot status={a.status} />
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="text-[12.5px] text-slate-700">
                          {a.assignedTo ? (
                            a.assignedTo.fullName
                          ) : (
                            <span className="text-slate-400 italic">Chưa phân công</span>
                          )}
                        </div>
                        {a.nextFollowUpAt && (
                          <div
                            className={`text-[11.5px] mt-0.5 tabular-nums ${
                              isOverdue ? 'text-rose-600 font-medium' : 'text-slate-400'
                            }`}
                          >
                            Hẹn: {formatDate(a.nextFollowUpAt)}
                            {isOverdue ? ' (quá hạn)' : ''}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <Link
                          to={`/applicants/${a.id}`}
                          className="inline-flex items-center gap-0.5 text-xs font-medium text-dnu-navy hover:underline"
                        >
                          Xem
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-[#f9fafb]">
            <span className="tabular-nums">
              Trang {pagination.page} / {pagination.totalPages} · Tổng {pagination.total} hồ sơ
            </span>
            <div className="flex gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 font-medium"
              >
                Trước
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 font-medium"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CREATE APPLICANT MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl shadow-lg overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Thêm hồ sơ thí sinh</h2>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => handleCreate(e, false)} className="p-5 overflow-y-auto space-y-4">
              {createError && (
                <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[13px] space-y-2">
                  <div className="flex items-start gap-2 font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{createError}</span>
                  </div>
                  {dupWarning.length > 0 && (
                    <div className="pl-6 space-y-1.5">
                      {dupWarning.map((d) => (
                        <div
                          key={d.id}
                          className="text-xs bg-white px-2.5 py-2 rounded border border-amber-200 flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-mono font-medium">{d.code}</span> – {d.fullName} ({d.phone}
                            {d.cccd ? ` · CCCD: ${d.cccd}` : ''})
                          </div>
                          <Link
                            to={`/applicants/${d.id}`}
                            className="text-dnu-navy font-medium hover:underline shrink-0"
                          >
                            Mở hồ sơ
                          </Link>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleCreate(null, true)}
                        className="mt-1 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium"
                      >
                        Vẫn lưu hồ sơ (xử lý gộp sau)
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="input-base"
                    placeholder="Nguyễn Văn A"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Số điện thoại <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-base"
                    placeholder="0981234567"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số CCCD</label>
                  <input
                    value={form.cccd}
                    onChange={(e) => setForm({ ...form, cccd: e.target.value })}
                    className="input-base"
                    placeholder="001208xxxxxx"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-base"
                    placeholder="email@gmail.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tỉnh / Thành phố</label>
                  <input
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="input-base"
                    placeholder="Hà Nội"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Trường THPT</label>
                  <input
                    value={form.highSchool}
                    onChange={(e) => setForm({ ...form, highSchool: e.target.value })}
                    className="input-base"
                    placeholder="THPT Quang Trung"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ngành quan tâm</label>
                  <select
                    value={form.majorId}
                    onChange={(e) => setForm({ ...form, majorId: e.target.value })}
                    className="input-base"
                  >
                    <option value="">-- Chọn ngành --</option>
                    {majors.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} – {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nguồn tiếp nhận</label>
                  <select
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    className="input-base"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mức độ quan tâm <span className="text-slate-400 font-normal">(mặc định Data nóng – Cao)</span>
                  </label>
                  <select
                    value={form.interestLevel}
                    onChange={(e) => setForm({ ...form, interestLevel: e.target.value })}
                    className="input-base"
                  >
                    <option value="HOT">Cao (Data nóng)</option>
                    <option value="WARM">Trung bình</option>
                    <option value="COLD">Thấp</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ghi chú ban đầu</label>
                <textarea
                  rows={2}
                  value={form.interestedNote}
                  onChange={(e) => setForm({ ...form, interestedNote: e.target.value })}
                  className="input-base"
                  placeholder="Nhu cầu tư vấn hoặc lưu ý thêm..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT EXCEL MODAL */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Nhập danh sách từ Excel</h2>
              <button
                onClick={() => setShowImport(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                <span>Tải tệp Excel mẫu đúng cấu trúc cột:</span>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="text-dnu-navy font-semibold hover:underline shrink-0"
                >
                  Tải file mẫu (.xlsx)
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Chọn tệp bảng tính (.xlsx)
                </label>
                <input
                  type="file"
                  accept=".xlsx"
                  required
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full text-[13px] border border-slate-300 rounded-md p-2 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-slate-300 text-dnu-navy"
                />
                <span>Bỏ qua các dòng trùng SĐT, CCCD hoặc Email đã có</span>
              </label>

              {importResult && (
                <div
                  className={`p-3 rounded-md text-xs space-y-1 border ${
                    importResult.error
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <div className="font-semibold">{importResult.error || importResult.message}</div>
                  {importResult.duplicates?.length > 0 && (
                    <div className="text-amber-800">
                      Trùng lặp:{' '}
                      {importResult.duplicates
                        .map((d) => `Dòng ${d.rowNumber} (${d.fullName} – ${d.matchedWith.join(', ')})`)
                        .join('; ')}
                    </div>
                  )}
                  {importResult.errors?.length > 0 && (
                    <div className="text-rose-700">Lỗi: {importResult.errors.join(' | ')}</div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowImport(false)} className="btn-secondary">
                  Đóng
                </button>
                <button type="submit" disabled={importing || !importFile} className="btn-primary">
                  {importing ? 'Đang nhập...' : 'Thực hiện nhập'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
