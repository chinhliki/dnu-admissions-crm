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
  SlidersHorizontal,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  STATUS_META,
  SOURCES,
  ROUND_META,
  REGIONS,
  PRIORITY_AREAS,
  PERSONALITY_STYLES,
  isAnyManager,
  isTopManager,
  canReviewRole,
} from '../utils/labels';
import { StatusDot, InterestTag, DocProgressBadge } from '../components/StatusBadge';

export default function ApplicantsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [majors, setMajors] = useState([]);
  const [majorGroups, setMajorGroups] = useState([]);
  const [consultants, setConsultants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [filters, setFilters] = useState({
    q: '',
    status: searchParams.get('status') || '',
    majorId: '',
    majorGroupCode: '',
    currentRound: '',
    region: '',
    assignedToId: '',
    unassigned: searchParams.get('unassigned') || '',
    source: '',
    interestLevel: '',
    sort: 'newest',
    page: 1,
  });

  // Sync URL query param changes (e.g. from Dashboard links)
  useEffect(() => {
    const st = searchParams.get('status') || '';
    const un = searchParams.get('unassigned') || '';
    setFilters((f) => {
      if (f.status === st && f.unassigned === un) return f;
      return { ...f, status: st, unassigned: un, page: 1 };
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
    region: 'Miền Bắc',
    province: '',
    highSchool: '',
    priorityArea: 'KV2-NT',
    scoreTohop: '',
    gpaGrade12: '',
    fatherName: '',
    fatherPhone: '',
    motherName: '',
    motherPhone: '',
    personalityStyle: '',
    hobbies: '',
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
      const [mRes, gRes] = await Promise.all([api.get('/majors'), api.get('/ai/major-groups')]);
      setMajors(mRes.data.data || []);
      setMajorGroups(gRes.data.data || []);
      if (canReviewRole(user?.role)) {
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
      filters.majorGroupCode ||
      filters.currentRound ||
      filters.region ||
      filters.assignedToId ||
      filters.unassigned ||
      filters.source ||
      filters.interestLevel
  );

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
    setFilters({
      q: '',
      status: '',
      majorId: '',
      majorGroupCode: '',
      currentRound: '',
      region: '',
      assignedToId: '',
      unassigned: '',
      source: '',
      interestLevel: '',
      sort: 'newest',
      page: 1,
    });
  };

  const applyQuickView = (preset) => {
    setSearchParams({});
    if (preset === 'all') {
      setFilters((f) => ({ ...f, status: '', unassigned: '', page: 1 }));
    } else if (preset === 'unassigned') {
      setFilters((f) => ({ ...f, status: '', unassigned: 'true', assignedToId: '', page: 1 }));
    } else {
      setFilters((f) => ({ ...f, status: preset, unassigned: '', page: 1 }));
    }
  };

  const activePreset = filters.unassigned ? 'unassigned' : filters.status || 'all';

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

  const canCreate = isAnyManager(user?.role) || user?.role === 'CONSULTANT';
  const canExport = canReviewRole(user?.role);
  const canSeeAll = canReviewRole(user?.role);
  const canFilterGroup = isTopManager(user?.role) || user?.role === 'REVIEWER';

  const quickTabs = [
    { key: 'all', label: 'Tất cả' },
    { key: 'NEW', label: 'Mới tiếp nhận' },
    { key: 'CONTACTING', label: 'Đang tư vấn' },
    { key: 'DOCS_SUBMITTED', label: 'Đã nộp hồ sơ' },
    { key: 'NEEDS_SUPPLEMENT', label: 'Cần bổ sung' },
    ...(canSeeAll ? [{ key: 'unassigned', label: 'Chưa phân công' }] : []),
  ];

  const advFilterCount = [
    filters.status,
    filters.region,
    filters.source,
    filters.assignedToId,
    filters.interestLevel,
  ].filter(Boolean).length;

  const activeFilterChips = [];
  if (filters.q) {
    activeFilterChips.push({
      key: 'q',
      label: `Từ khóa: "${filters.q}"`,
      clear: () => {
        setSearchInput('');
        setFilters((f) => ({ ...f, q: '', page: 1 }));
      },
    });
  }
  if (filters.majorGroupCode) {
    const g = majorGroups.find((x) => x.code === filters.majorGroupCode);
    activeFilterChips.push({
      key: 'majorGroupCode',
      label: g ? g.name : filters.majorGroupCode,
      clear: () => setFilters((f) => ({ ...f, majorGroupCode: '', page: 1 })),
    });
  }
  if (filters.currentRound) {
    activeFilterChips.push({
      key: 'currentRound',
      label: ROUND_META[Number(filters.currentRound)]?.short || `Vòng ${filters.currentRound}`,
      clear: () => setFilters((f) => ({ ...f, currentRound: '', page: 1 })),
    });
  }
  if (filters.majorId) {
    const m = majors.find((x) => String(x.id) === String(filters.majorId));
    activeFilterChips.push({
      key: 'majorId',
      label: `Ngành: ${m ? m.name : filters.majorId}`,
      clear: () => setFilters((f) => ({ ...f, majorId: '', page: 1 })),
    });
  }
  if (filters.status) {
    activeFilterChips.push({
      key: 'status',
      label: `Trạng thái: ${STATUS_META[filters.status]?.label || filters.status}`,
      clear: () => {
        setSearchParams({});
        setFilters((f) => ({ ...f, status: '', page: 1 }));
      },
    });
  }
  if (filters.unassigned) {
    activeFilterChips.push({
      key: 'unassigned',
      label: 'Chưa phân công',
      clear: () => {
        setSearchParams({});
        setFilters((f) => ({ ...f, unassigned: '', page: 1 }));
      },
    });
  }
  if (filters.region) {
    activeFilterChips.push({
      key: 'region',
      label: filters.region,
      clear: () => setFilters((f) => ({ ...f, region: '', page: 1 })),
    });
  }
  if (filters.source) {
    activeFilterChips.push({
      key: 'source',
      label: `Nguồn: ${filters.source}`,
      clear: () => setFilters((f) => ({ ...f, source: '', page: 1 })),
    });
  }
  if (filters.assignedToId) {
    const c = consultants.find((x) => String(x.id) === String(filters.assignedToId));
    activeFilterChips.push({
      key: 'assignedToId',
      label: `TVT: ${c ? c.fullName : filters.assignedToId}`,
      clear: () => setFilters((f) => ({ ...f, assignedToId: '', page: 1 })),
    });
  }
  if (filters.interestLevel) {
    const lvlLabel = { HOT: 'Cao', WARM: 'Trung bình', COLD: 'Thấp' }[filters.interestLevel] || filters.interestLevel;
    activeFilterChips.push({
      key: 'interestLevel',
      label: `Quan tâm: ${lvlLabel}`,
      clear: () => setFilters((f) => ({ ...f, interestLevel: '', page: 1 })),
    });
  }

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

      {/* Unified Quick Tabs + Polished Filter Bar + Data Table Panel */}
      <div className="panel overflow-hidden">
        {/* Quick Status Tabs */}
        <div className="flex items-center justify-between gap-3 px-4 border-b border-slate-200 bg-[#fafbfc] overflow-x-auto">
          <div className="flex items-center gap-1">
            {quickTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => applyQuickView(t.key)}
                className={`px-3 py-2.5 text-[12.5px] font-medium border-b-2 -mb-px whitespace-nowrap transition ${
                  activePreset === t.key
                    ? 'border-dnu-navy text-dnu-navy font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-1.5 text-[11.5px] text-slate-400 shrink-0 py-2">
            <span>Hiển thị</span>
            <span className="font-semibold text-slate-700 tabular-nums">{items.length}</span>
            <span>/</span>
            <span className="font-semibold text-slate-700 tabular-nums">{pagination.total}</span>
          </div>
        </div>

        {/* Row 1: Primary Command Filter Bar */}
        <div className="p-3.5 bg-white border-b border-slate-200/90">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[230px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo mã HS, họ tên, số điện thoại, CCCD..."
                className="w-full h-9 pl-9 pr-8 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-dnu-navy rounded-lg text-[13px] text-slate-800 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 focus:ring-dnu-navy/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  title="Xóa từ khóa"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Primary Compact Selects */}
            <div className="flex flex-wrap items-center gap-2">
              {canFilterGroup && (
                <select
                  value={filters.majorGroupCode}
                  onChange={(e) => setFilters((f) => ({ ...f, majorGroupCode: e.target.value, page: 1 }))}
                  className={`h-9 px-3 rounded-lg text-[13px] border transition focus:outline-none focus:ring-2 focus:ring-dnu-navy/15 ${
                    filters.majorGroupCode
                      ? 'bg-blue-50/60 border-dnu-navy/40 text-dnu-navy font-medium'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <option value="">Tất cả khối ngành</option>
                  {majorGroups.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={filters.currentRound}
                onChange={(e) => setFilters((f) => ({ ...f, currentRound: e.target.value, page: 1 }))}
                className={`h-9 px-3 rounded-lg text-[13px] border transition focus:outline-none focus:ring-2 focus:ring-dnu-navy/15 ${
                  filters.currentRound
                    ? 'bg-blue-50/60 border-dnu-navy/40 text-dnu-navy font-medium'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <option value="">Tất cả vòng</option>
                <option value="1">Vòng 1: Làm quen</option>
                <option value="2">Vòng 2: 3 Phân</option>
                <option value="3">Vòng 3: 7 Chốt</option>
                <option value="4">Vòng 4: Nhập học</option>
              </select>

              <select
                value={filters.majorId}
                onChange={(e) => setFilters((f) => ({ ...f, majorId: e.target.value, page: 1 }))}
                className={`h-9 px-3 rounded-lg text-[13px] border max-w-[205px] transition focus:outline-none focus:ring-2 focus:ring-dnu-navy/15 ${
                  filters.majorId
                    ? 'bg-blue-50/60 border-dnu-navy/40 text-dnu-navy font-medium'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <option value="">Tất cả ngành học (56)</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} – {m.name}
                  </option>
                ))}
              </select>

              {/* Toggle Advanced Filters */}
              <button
                type="button"
                onClick={() => setShowAdvFilters((v) => !v)}
                className={`h-9 px-3 rounded-lg text-[13px] font-medium border inline-flex items-center gap-1.5 transition ${
                  showAdvFilters || advFilterCount > 0
                    ? 'bg-dnu-navy/5 border-dnu-navy/40 text-dnu-navy'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Lọc thêm</span>
                {advFilterCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[11px] font-semibold bg-dnu-navy text-white tabular-nums">
                    {advFilterCount}
                  </span>
                )}
              </button>

              {/* Sort Select */}
              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <select
                  value={filters.sort}
                  onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value, page: 1 }))}
                  className="h-9 pl-7 pr-3 rounded-lg text-[13px] bg-slate-50/80 hover:bg-white border border-slate-200 hover:border-slate-300 text-slate-700 focus:outline-none focus:border-dnu-navy"
                  title="Sắp xếp danh sách"
                >
                  <option value="newest">Mới nhất</option>
                  <option value="name">Tên A – Z</option>
                  <option value="oldest">Cũ nhất</option>
                </select>
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Filter Grid */}
          {showAdvFilters && (
            <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                  Trạng thái hồ sơ
                </label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
                  className="w-full h-9 px-2.5 rounded-lg text-[13px] bg-slate-50/60 hover:bg-white border border-slate-200 focus:border-dnu-navy text-slate-700 focus:outline-none"
                >
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                  Vùng miền
                </label>
                <select
                  value={filters.region}
                  onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value, page: 1 }))}
                  className="w-full h-9 px-2.5 rounded-lg text-[13px] bg-slate-50/60 hover:bg-white border border-slate-200 focus:border-dnu-navy text-slate-700 focus:outline-none"
                >
                  <option value="">Tất cả vùng miền</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                  Nguồn tiếp nhận
                </label>
                <select
                  value={filters.source}
                  onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, page: 1 }))}
                  className="w-full h-9 px-2.5 rounded-lg text-[13px] bg-slate-50/60 hover:bg-white border border-slate-200 focus:border-dnu-navy text-slate-700 focus:outline-none"
                >
                  <option value="">Tất cả nguồn</option>
                  {SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                  Mức độ quan tâm
                </label>
                <select
                  value={filters.interestLevel}
                  onChange={(e) => setFilters((f) => ({ ...f, interestLevel: e.target.value, page: 1 }))}
                  className="w-full h-9 px-2.5 rounded-lg text-[13px] bg-slate-50/60 hover:bg-white border border-slate-200 focus:border-dnu-navy text-slate-700 focus:outline-none"
                >
                  <option value="">Tất cả mức độ</option>
                  <option value="HOT">Cao</option>
                  <option value="WARM">Trung bình</option>
                  <option value="COLD">Thấp</option>
                </select>
              </div>

              {canSeeAll && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                    Cán bộ phụ trách
                  </label>
                  <select
                    value={filters.assignedToId}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, assignedToId: e.target.value, unassigned: '', page: 1 }))
                    }
                    className="w-full h-9 px-2.5 rounded-lg text-[13px] bg-slate-50/60 hover:bg-white border border-slate-200 focus:border-dnu-navy text-slate-700 focus:outline-none"
                  >
                    <option value="">Tất cả cán bộ</option>
                    {consultants.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Active Filter Chips */}
          {activeFilterChips.length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-slate-400 mr-1">Đang lọc:</span>
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-[12px] font-medium bg-blue-50/80 text-dnu-navy border border-blue-200/80"
                >
                  {chip.label}
                  <button
                    type="button"
                    onClick={chip.clear}
                    className="p-0.5 rounded-full hover:bg-blue-200/60 transition"
                    aria-label={`Bỏ lọc ${chip.label}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 hover:text-rose-600 px-2 py-1 rounded-md hover:bg-rose-50 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Xóa tất cả
              </button>
            </div>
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
                items.map((a) => (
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
                      <Link
                        to={`/applicants/${a.id}?tab=documents`}
                        className="inline-block hover:opacity-80 transition"
                      >
                        <DocProgressBadge
                          checklist={a.docChecklist}
                          uploadedDocTypes={a.uploadedDocTypes || []}
                          documentCount={a.documentCount || 0}
                        />
                      </Link>
                    </td>

                    <td className="py-2.5 px-3">
                      <InterestTag level={a.interestLevel} />
                    </td>

                    <td className="py-2.5 px-3">
                      <StatusDot status={a.status} />
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          className={`text-[10.5px] font-medium px-1.5 py-0.5 rounded ${
                            ROUND_META[a.currentRound || 1]?.cls || 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ROUND_META[a.currentRound || 1]?.short || 'V1'}
                        </span>
                        {a.qcScore !== null && a.qcScore !== undefined && (
                          <span className="text-[10.5px] font-mono text-slate-500">
                            QC:{Math.round(a.qcScore)}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="text-[12.5px] text-slate-700">
                        {a.assignedTo ? (
                          a.assignedTo.fullName
                        ) : (
                          <span className="text-slate-400 italic">Chưa phân công</span>
                        )}
                      </div>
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
                ))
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
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vùng miền</label>
                  <select
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                    className="input-base"
                  >
                    {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Khu vực ưu tiên</label>
                  <select
                    value={form.priorityArea}
                    onChange={(e) => setForm({ ...form, priorityArea: e.target.value })}
                    className="input-base"
                  >
                    {PRIORITY_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Điểm 3 môn tổ hợp (thang 30)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="30"
                    value={form.scoreTohop}
                    onChange={(e) => setForm({ ...form, scoreTohop: e.target.value })}
                    className="input-base"
                    placeholder="VD: 22.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">GPA lớp 12 (thang 10)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={form.gpaGrade12}
                    onChange={(e) => setForm({ ...form, gpaGrade12: e.target.value })}
                    className="input-base"
                    placeholder="VD: 8.4"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Họ tên bố &amp; SĐT</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="input-base px-2" placeholder="Họ tên bố" />
                    <input value={form.fatherPhone} onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })} className="input-base px-2" placeholder="SĐT bố" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Họ tên mẹ &amp; SĐT</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="input-base px-2" placeholder="Họ tên mẹ" />
                    <input value={form.motherPhone} onChange={(e) => setForm({ ...form, motherPhone: e.target.value })} className="input-base px-2" placeholder="SĐT mẹ" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tính cách / Phong cách</label>
                  <select value={form.personalityStyle} onChange={(e) => setForm({ ...form, personalityStyle: e.target.value })} className="input-base">
                    <option value="">-- Chọn phong cách --</option>
                    {PERSONALITY_STYLES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sở thích yêu thích</label>
                  <input value={form.hobbies} onChange={(e) => setForm({ ...form, hobbies: e.target.value })} className="input-base" placeholder="Lập trình, y tế, kinh doanh..." />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mức độ quan tâm <span className="text-slate-400 font-normal">(mặc định: Cao)</span>
                  </label>
                  <select
                    value={form.interestLevel}
                    onChange={(e) => setForm({ ...form, interestLevel: e.target.value })}
                    className="input-base"
                  >
                    <option value="HOT">Cao</option>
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
