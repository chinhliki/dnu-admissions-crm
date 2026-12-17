import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Shuffle } from 'lucide-react';
import api from '../services/api';
import { StatusDot } from '../components/StatusBadge';

export default function AssignmentsPage() {
  const [tab, setTab] = useState('unassigned');
  const [consultants, setConsultants] = useState([]);
  const [unassigned, setUnassigned] = useState([]);
  const [assignedList, setAssignedList] = useState([]);
  const [filterConsultant, setFilterConsultant] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [targetConsultant, setTargetConsultant] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const assignedParams = filterConsultant
        ? { assignedToId: filterConsultant, limit: 100 }
        : { assignedOnly: 'true', limit: 100 };

      const [uRes, unRes, asRes] = await Promise.all([
        api.get('/users?role=CONSULTANT&activeOnly=true'),
        api.get('/applicants?unassigned=true&limit=100'),
        api.get('/applicants', { params: assignedParams }),
      ]);
      const cList = uRes.data.data || [];
      setConsultants(cList);
      setUnassigned(unRes.data.data || []);
      setAssignedList(asRes.data.data || []);
      setSelectedIds([]);
      if (cList.length && !targetConsultant) {
        setTargetConsultant(cList[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [filterConsultant, targetConsultant]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentList = tab === 'unassigned' ? unassigned : assignedList;

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === currentList.length) setSelectedIds([]);
    else setSelectedIds(currentList.map((a) => a.id));
  };

  const handleAutoAssign = async () => {
    setSubmitting(true);
    setMsg('');
    try {
      const res = await api.post('/applicants/assign', {
        mode: 'auto',
        applicantIds: tab === 'unassigned' ? selectedIds : [],
      });
      setMsg(res.data.message);
      loadData();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Phân công tự động thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualAssign = async () => {
    if (selectedIds.length === 0 || !targetConsultant) return;
    setSubmitting(true);
    setMsg('');
    try {
      const res = await api.post('/applicants/assign', {
        mode: 'manual',
        applicantIds: selectedIds,
        consultantId: targetConsultant,
      });
      setMsg(res.data.message);
      loadData();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Phân công thủ công thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const maxLoad = Math.max(1, ...consultants.map((c) => c.assignedCount || 0));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-lg font-semibold text-slate-900">Phân công tư vấn</h1>
          <span className="text-xs text-slate-500 tabular-nums">
            {unassigned.length} hồ sơ chờ phân công
          </span>
        </div>
        <button
          onClick={handleAutoAssign}
          disabled={submitting || unassigned.length === 0}
          className="btn-primary text-[13px] self-start sm:self-auto"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Chia đều tự động (
          {tab === 'unassigned' && selectedIds.length > 0
            ? `${selectedIds.length} đã chọn`
            : `tất cả ${unassigned.length}`}
          )
        </button>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px]">
          {msg}
        </div>
      )}

      {/* Consultant Workload Summary Strip */}
      <div className="panel overflow-hidden">
        <div className="px-4 py-2.5 bg-[#f9fafb] border-b border-slate-200 text-xs font-semibold text-slate-600">
          Số hồ sơ đang phụ trách theo cán bộ
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {consultants.map((c) => {
            const pct = Math.round(((c.assignedCount || 0) / maxLoad) * 100);
            return (
              <div key={c.id} className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-slate-900 truncate">{c.fullName}</div>
                    <div className="text-xs text-slate-400 truncate">{c.email}</div>
                  </div>
                  <div className="text-lg font-semibold text-slate-900 tabular-nums shrink-0">
                    {c.assignedCount} <span className="text-xs font-normal text-slate-400">HS</span>
                  </div>
                </div>
                <div className="mt-2.5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-dnu-navy rounded-full transition-all"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Assignment / Reassignment Table Panel */}
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between flex-wrap gap-2 px-2 bg-[#fafbfc] border-b border-slate-200">
          <div className="flex">
            <button
              onClick={() => {
                setTab('unassigned');
                setSelectedIds([]);
              }}
              className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${
                tab === 'unassigned'
                  ? 'border-dnu-navy text-dnu-navy'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Chưa phân công ({unassigned.length})
            </button>
            <button
              onClick={() => {
                setTab('reassign');
                setSelectedIds([]);
              }}
              className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${
                tab === 'reassign'
                  ? 'border-dnu-navy text-dnu-navy'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Điều chuyển phân công ({assignedList.length})
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {tab === 'reassign' ? (
              <>
                <span className="text-xs text-slate-500">Lọc theo cán bộ đang giữ:</span>
                <select
                  value={filterConsultant}
                  onChange={(e) => setFilterConsultant(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md text-xs bg-white text-slate-700"
                >
                  <option value="">Tất cả cán bộ</option>
                  {consultants.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.assignedCount} HS)
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <span className="text-xs text-slate-500">
                Chọn hồ sơ bên dưới để giao thủ công hoặc bấm Chia đều tự động.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 hidden sm:inline">
              {tab === 'reassign' ? 'Chuyển sang:' : 'Giao cho:'}
            </span>
            <select
              value={targetConsultant}
              onChange={(e) => setTargetConsultant(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-md text-xs bg-white text-slate-700"
            >
              {consultants.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.assignedCount} HS)
                </option>
              ))}
            </select>
            <button
              onClick={handleManualAssign}
              disabled={submitting || selectedIds.length === 0}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              {tab === 'reassign' ? 'Chuyển phụ trách' : 'Giao hồ sơ'} ({selectedIds.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
              <tr>
                <th className="py-2.5 px-4 w-10 text-left">
                  <input
                    type="checkbox"
                    checked={currentList.length > 0 && selectedIds.length === currentList.length}
                    onChange={toggleAll}
                    className="rounded border-slate-300 text-dnu-navy"
                  />
                </th>
                <th className="py-2.5 px-3 text-left">Thí sinh / Mã HS</th>
                <th className="py-2.5 px-3 text-left">Liên hệ / Tỉnh thành</th>
                <th className="py-2.5 px-3 text-left">Ngành đăng ký</th>
                {tab === 'reassign' ? (
                  <th className="py-2.5 px-3 text-left">Đang phụ trách</th>
                ) : (
                  <th className="py-2.5 px-3 text-left">Nguồn</th>
                )}
                <th className="py-2.5 px-4 text-left">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : currentList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    {tab === 'unassigned'
                      ? 'Hiện không còn hồ sơ nào chờ phân công.'
                      : 'Không có hồ sơ nào phù hợp.'}
                  </td>
                </tr>
              ) : (
                currentList.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(a.id)}
                        onChange={() => toggleSelect(a.id)}
                        className="rounded border-slate-300 text-dnu-navy"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <Link
                        to={`/applicants/${a.id}`}
                        className="font-medium text-slate-900 hover:text-dnu-navy hover:underline"
                      >
                        {a.fullName}
                      </Link>
                      <div className="text-[11.5px] font-mono text-slate-400">{a.code}</div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      <div className="font-medium text-slate-800">{a.phone}</div>
                      <div className="text-[11.5px] text-slate-400">{a.province || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{a.major?.name || '—'}</td>
                    {tab === 'reassign' ? (
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-700">
                        {a.assignedTo?.fullName || '—'}
                      </td>
                    ) : (
                      <td className="py-2.5 px-3 text-xs text-slate-500">{a.source}</td>
                    )}
                    <td className="py-2.5 px-4">
                      <StatusDot status={a.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
