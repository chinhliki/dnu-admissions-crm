import React, { useEffect, useState } from 'react';
import { UserCheck, Shuffle, CheckCircle2, Users } from 'lucide-react';
import api from '../services/api';
import { STATUS_META } from '../utils/labels';

export default function AssignmentsPage() {
  const [consultants, setConsultants] = useState([]);
  const [unassigned, setUnassigned] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [targetConsultant, setTargetConsultant] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, aRes] = await Promise.all([
        api.get('/users?role=CONSULTANT&activeOnly=true'),
        api.get('/applicants?unassigned=true&limit=100'),
      ]);
      setConsultants(uRes.data.data || []);
      setUnassigned(aRes.data.data || []);
      setSelectedIds([]);
      if (uRes.data.data?.length && !targetConsultant) {
        setTargetConsultant(uRes.data.data[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === unassigned.length) setSelectedIds([]);
    else setSelectedIds(unassigned.map((a) => a.id));
  };

  const handleAutoAssign = async () => {
    setSubmitting(true);
    setMsg('');
    try {
      const res = await api.post('/applicants/assign', {
        mode: 'auto',
        applicantIds: selectedIds, // nếu rỗng sẽ tự phân bổ toàn bộ hồ sơ chưa phân công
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-dnu-navy flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-teal-600" />
            Phân công Cán bộ tư vấn tuyển sinh
          </h1>
          <p className="text-sm text-slate-500">
            Theo dõi tải công việc từng cán bộ và phân bổ hồ sơ theo hình thức thủ công hoặc chia đều tự động (Round-Robin).
          </p>
        </div>
        <button
          onClick={handleAutoAssign}
          disabled={submitting || unassigned.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-dnu-orange hover:bg-orange-600 text-white text-sm font-bold shadow-sm disabled:opacity-50"
        >
          <Shuffle className="w-4 h-4" />
          Phân bổ đều tự động ({selectedIds.length > 0 ? `${selectedIds.length} đã chọn` : `tất cả ${unassigned.length} HS`})
        </button>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* Consultant Workload Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {consultants.map((c) => (
          <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-900">{c.fullName}</div>
              <div className="text-xs text-slate-500">{c.email}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold text-dnu-navy">{c.assignedCount}</div>
              <div className="text-[11px] text-slate-500 font-semibold">hồ sơ đang giữ</div>
            </div>
          </div>
        ))}
      </div>

      {/* Unassigned Pool + Manual Assign Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-bold text-sm text-dnu-navy flex items-center gap-2">
            <Users className="w-4 h-4" />
            Danh sách hồ sơ chưa phân công ({unassigned.length})
          </div>
          <div className="flex items-center gap-2">
            <select
              value={targetConsultant}
              onChange={(e) => setTargetConsultant(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-xs bg-white font-semibold"
            >
              {consultants.map((c) => (
                <option key={c.id} value={c.id}>{c.fullName} ({c.assignedCount} HS)</option>
              ))}
            </select>
            <button
              onClick={handleManualAssign}
              disabled={submitting || selectedIds.length === 0}
              className="px-3.5 py-1.5 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white text-xs font-bold disabled:opacity-40"
            >
              Giao thủ công ({selectedIds.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-xs text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-4 w-10">
                  <input type="checkbox" checked={unassigned.length > 0 && selectedIds.length === unassigned.length} onChange={toggleAll} />
                </th>
                <th className="py-2.5 px-3 text-left">Mã HS / Họ tên</th>
                <th className="py-2.5 px-3 text-left">SĐT / Tỉnh thành</th>
                <th className="py-2.5 px-3 text-left">Ngành quan tâm</th>
                <th className="py-2.5 px-3 text-left">Nguồn</th>
                <th className="py-2.5 px-3 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">Đang tải...</td></tr>
              ) : unassigned.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-emerald-600 font-semibold">Tất cả hồ sơ hiện có đều đã được phân công cán bộ phụ trách!</td></tr>
              ) : (
                unassigned.map((a) => (
                  <tr key={a.id} className="hover:bg-blue-50/30">
                    <td className="py-2.5 px-4">
                      <input type="checkbox" checked={selectedIds.includes(a.id)} onChange={() => toggleSelect(a.id)} />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800">{a.fullName}</div>
                      <div className="text-xs font-mono text-slate-500">{a.code}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-700">{a.phone}</div>
                      <div className="text-xs text-slate-500">{a.province || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3">{a.major?.name || '—'}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{a.source}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${STATUS_META[a.status]?.color || ''}`}>
                        {STATUS_META[a.status]?.label || a.status}
                      </span>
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
