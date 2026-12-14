import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Upload,
  Download,
  Eye,
  AlertTriangle,
  X,
  FileSpreadsheet,
  Phone,
  Clock,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_META, INTEREST_META, SOURCES, formatDate } from '../utils/labels';

export default function ApplicantsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [majors, setMajors] = useState([]);
  const [consultants, setConsultants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    q: '',
    status: '',
    majorId: '',
    assignedToId: '',
    source: '',
    interestLevel: '',
    overdueFollowUp: searchParams.get('overdueFollowUp') || '',
    page: 1,
  });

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
    interestLevel: 'WARM',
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
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      const res = await api.get('/applicants', { params });
      setItems(res.data.data || []);
      setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  useEffect(() => { fetchApplicants(); }, [fetchApplicants]);

  const handleCreate = async (e, allowDuplicate = false) => {
    if (e) e.preventDefault();
    setCreateError('');
    setSaving(true);
    try {
      await api.post('/applicants', { ...form, allowDuplicate });
      setShowCreate(false);
      setDupWarning([]);
      setForm({
        fullName: '', phone: '', cccd: '', email: '', province: '',
        highSchool: '', majorId: '', source: 'Nhập trực tiếp', interestLevel: 'WARM', interestedNote: '',
      });
      fetchApplicants();
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.duplicates) {
        setDupWarning(err.response.data.duplicates);
        setCreateError(err.response.data.message);
      } else {
        setCreateError(err.response?.data?.message || 'Không thể tạo hồ sơ mới.');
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
      setImportResult({ error: err.response?.data?.message || 'Import Excel thất bại.' });
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    const params = { ...filters };
    delete params.page;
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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-dnu-navy">Quản lý Hồ sơ thí sinh</h1>
          <p className="text-sm text-slate-500">
            Tổng số: <strong>{pagination.total}</strong> hồ sơ đang quản lý
            {user?.role === 'CONSULTANT' && ' (chỉ hiển thị hồ sơ được phân công cho bạn)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <>
              <button
                onClick={() => { setShowImport(true); setImportResult(null); setImportFile(null); }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
              >
                <Upload className="w-4 h-4 text-blue-700" />
                Import Excel
              </button>
              <button
                onClick={() => { setShowCreate(true); setCreateError(''); setDupWarning([]); }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white text-sm font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Thêm hồ sơ mới
              </button>
            </>
          )}
          {canExport && (
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" />
              Xuất Excel
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))}
            placeholder="Tìm mã HS, họ tên, SĐT, CCCD, email..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        <select
          value={filters.majorId}
          onChange={(e) => setFilters((f) => ({ ...f, majorId: e.target.value, page: 1 }))}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">Tất cả ngành học</option>
          {majors.map((m) => (
            <option key={m.id} value={m.id}>{m.code} – {m.name}</option>
          ))}
        </select>

        {['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role) ? (
          <select
            value={filters.assignedToId}
            onChange={(e) => setFilters((f) => ({ ...f, assignedToId: e.target.value, page: 1 }))}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">Tất cả cán bộ tư vấn</option>
            {consultants.map((c) => (
              <option key={c.id} value={c.id}>{c.fullName}</option>
            ))}
          </select>
        ) : (
          <select
            value={filters.interestLevel}
            onChange={(e) => setFilters((f) => ({ ...f, interestLevel: e.target.value, page: 1 }))}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">Tất cả mức độ</option>
            <option value="HOT">Hot</option>
            <option value="WARM">Warm</option>
            <option value="COLD">Cold</option>
          </select>
        )}

        <label className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50">
          <input
            type="checkbox"
            checked={filters.overdueFollowUp === 'true'}
            onChange={(e) => setFilters((f) => ({ ...f, overdueFollowUp: e.target.checked ? 'true' : '', page: 1 }))}
            className="rounded text-dnu-orange"
          />
          <span>Đến / quá hạn gọi</span>
        </label>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
              <tr>
                <th className="py-3 px-4 text-left">Mã HS / Thí sinh</th>
                <th className="py-3 px-3 text-left">Liên hệ &amp; CCCD</th>
                <th className="py-3 px-3 text-left">Ngành / Nguồn</th>
                <th className="py-3 px-3 text-center">Mức độ</th>
                <th className="py-3 px-3 text-center">Trạng thái</th>
                <th className="py-3 px-3 text-left">Phụ trách &amp; Hẹn gọi</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">Đang tải danh sách hồ sơ...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">Không tìm thấy hồ sơ thí sinh nào khớp bộ lọc.</td></tr>
              ) : (
                items.map((a) => {
                  const st = STATUS_META[a.status] || { label: a.status, color: 'bg-slate-100 text-slate-700' };
                  const intr = INTEREST_META[a.interestLevel] || INTEREST_META.WARM;
                  const isOverdue = a.nextFollowUpAt && new Date(a.nextFollowUpAt) <= new Date() && !['ENROLLED', 'CLOSED'].includes(a.status);
                  return (
                    <tr key={a.id} className="hover:bg-blue-50/30 transition">
                      <td className="py-3 px-4">
                        <Link to={`/applicants/${a.id}`} className="font-bold text-dnu-navy hover:underline block">
                          {a.fullName}
                        </Link>
                        <div className="text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-600">{a.code}</span>
                          {a.highSchool ? ` • ${a.highSchool}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 font-semibold text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {a.phone}
                        </div>
                        <div className="text-xs text-slate-500">
                          {a.cccd ? `CCCD: ${a.cccd}` : 'Chưa có CCCD'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{a.major?.name || 'Chưa chọn ngành'}</div>
                        <div className="text-xs text-slate-500">{a.source} • {a.careLogCount} lượt CS</div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full border ${intr.color}`}>
                          {intr.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full border ${st.color}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-xs font-semibold text-slate-700">
                          {a.assignedTo ? a.assignedTo.fullName : <span className="text-orange-600">Chưa phân công</span>}
                        </div>
                        {a.nextFollowUpAt && (
                          <div className={`text-xs flex items-center gap-1 mt-0.5 ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                            <Clock className="w-3 h-3" />
                            Hẹn: {formatDate(a.nextFollowUpAt)} {isOverdue ? '(Quá hạn)' : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          to={`/applicants/${a.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-dnu-navy hover:text-white text-slate-700 text-xs font-semibold transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chi tiết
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
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 bg-slate-50">
            <span>Trang {pagination.page} / {pagination.totalPages} (Tổng {pagination.total} hồ sơ)</span>
            <div className="flex gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                className="px-3 py-1 rounded border bg-white disabled:opacity-40 font-semibold"
              >
                Trước
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="px-3 py-1 rounded border bg-white disabled:opacity-40 font-semibold"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CREATE APPLICANT MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-dnu-navy text-white flex items-center justify-between">
              <h2 className="font-bold text-base">Thêm mới Hồ sơ thí sinh</h2>
              <button onClick={() => setShowCreate(false)}><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={(e) => handleCreate(e, false)} className="p-5 overflow-y-auto space-y-4">
              {createError && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm space-y-2">
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{createError}</span>
                  </div>
                  {dupWarning.length > 0 && (
                    <div className="pl-6 space-y-1.5">
                      {dupWarning.map((d) => (
                        <div key={d.id} className="text-xs bg-white p-2 rounded-lg border border-amber-200 flex items-center justify-between">
                          <div>
                            <strong>{d.code}</strong> – {d.fullName} ({d.phone} {d.cccd ? `| CCCD: ${d.cccd}` : ''})
                          </div>
                          <Link to={`/applicants/${d.id}`} className="text-blue-700 font-bold underline">
                            Mở hồ sơ
                          </Link>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleCreate(null, true)}
                        className="mt-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        Vẫn lưu để rà soát / gộp trùng sau
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Họ và tên *</label>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Nguyễn Văn A" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Số điện thoại *</label>
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="0981234567 hoặc +84..." />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Số CCCD</label>
                  <input value={form.cccd} onChange={(e) => setForm({ ...form, cccd: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="001208xxxxxx" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="email@gmail.com" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tỉnh / Thành phố</label>
                  <input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Hà Nội" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Trường THPT</label>
                  <input value={form.highSchool} onChange={(e) => setForm({ ...form, highSchool: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="THPT Quang Trung" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ngành quan tâm</label>
                  <select value={form.majorId} onChange={(e) => setForm({ ...form, majorId: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white">
                    <option value="">-- Chọn ngành --</option>
                    {majors.map((m) => <option key={m.id} value={m.id}>{m.code} – {m.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nguồn tiếp nhận</label>
                  <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white">
                    {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ghi chú ban đầu</label>
                <textarea rows={2} value={form.interestedNote} onChange={(e) => setForm({ ...form, interestedNote: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Nhu cầu tư vấn hoặc thông tin lưu ý..." />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg border text-sm font-semibold">Hủy</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white text-sm font-semibold">
                  {saving ? 'Đang kiểm tra & lưu...' : 'Lưu hồ sơ thí sinh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT EXCEL MODAL */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-dnu-navy text-white flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5" />
                Import danh sách hồ sơ từ Excel
              </h2>
              <button onClick={() => setShowImport(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-5 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 flex items-center justify-between gap-2">
                <span>Chưa có tệp mẫu đúng cột? Tải ngay tệp chuẩn:</span>
                <button type="button" onClick={handleDownloadTemplate} className="px-2.5 py-1.5 rounded-lg bg-blue-700 text-white font-bold shrink-0">
                  Tải file mẫu .xlsx
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Chọn tệp Excel (.xlsx)</label>
                <input
                  type="file"
                  accept=".xlsx"
                  required
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full text-sm border rounded-lg p-2"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
                <span>Tự động bỏ qua các dòng trùng SĐT / CCCD / Email đã có trong hệ thống</span>
              </label>

              {importResult && (
                <div className={`p-3 rounded-xl text-xs space-y-1 border ${importResult.error ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                  <div className="font-bold">{importResult.error || importResult.message}</div>
                  {importResult.duplicates?.length > 0 && (
                    <div className="text-amber-800">
                      Trùng lặp: {importResult.duplicates.map((d) => `Dòng ${d.rowNumber} (${d.fullName} ↔ ${d.matchedWith.join(',')})`).join('; ')}
                    </div>
                  )}
                  {importResult.errors?.length > 0 && (
                    <div className="text-rose-700">Lỗi: {importResult.errors.join(' | ')}</div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setShowImport(false)} className="px-4 py-2 rounded-lg border text-sm font-semibold">Đóng</button>
                <button type="submit" disabled={importing || !importFile} className="px-4 py-2 rounded-lg bg-dnu-navy text-white text-sm font-semibold disabled:opacity-50">
                  {importing ? 'Đang xử lý...' : 'Bắt đầu Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
