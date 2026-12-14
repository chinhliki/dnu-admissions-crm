import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CopyCheck, GitMerge, CheckCircle2, RefreshCw, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { STATUS_META, formatDate } from '../utils/labels';

export default function DuplicatesPage() {
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrimary, setSelectedPrimary] = useState({});
  const [mergingId, setMergingId] = useState('');
  const [banner, setBanner] = useState('');

  const fetchDuplicates = async () => {
    setLoading(true);
    try {
      const res = await api.get('/applicants/duplicates/groups');
      const data = res.data.data || [];
      setClusters(data);
      const defaults = {};
      data.forEach((c) => { defaults[c.clusterId] = c.applicants[0]?.id; });
      setSelectedPrimary(defaults);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDuplicates(); }, []);

  const handleMerge = async (cluster) => {
    const primaryId = selectedPrimary[cluster.clusterId];
    const duplicateIds = cluster.applicants.map((a) => a.id).filter((id) => id !== primaryId);
    if (!primaryId || duplicateIds.length === 0) return;

    setMergingId(cluster.clusterId);
    setBanner('');
    try {
      const res = await api.post('/applicants/duplicates/merge', {
        primaryId,
        duplicateIds,
        reason: `Gộp tự động từ cụm trùng (${cluster.matchReasons.join('; ')})`,
      });
      const d = res.data.data;
      setBanner(
        `Đã gộp thành công ${d.mergedCodes.join(', ')} vào hồ sơ chính ${d.primary.code} (bảo toàn thêm ${d.movedCareLogsCount} lượt lịch sử chăm sóc).`
      );
      fetchDuplicates();
    } catch (err) {
      setBanner(err.response?.data?.message || 'Gộp hồ sơ thất bại.');
    } finally {
      setMergingId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-dnu-navy flex items-center gap-2">
            <CopyCheck className="w-6 h-6 text-dnu-orange" />
            Phát hiện &amp; Xử lý Hồ sơ trùng lặp
          </h1>
          <p className="text-sm text-slate-500">
            Hệ thống tự động gom cụm các hồ sơ trùng theo SĐT chuẩn hóa, số CCCD hoặc Email. Khi gộp, toàn bộ thông tin còn thiếu và lịch sử chăm sóc được bảo toàn 100%.
          </p>
        </div>
        <button
          onClick={fetchDuplicates}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          Quét lại toàn hệ thống
        </button>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-slate-400 bg-white rounded-xl border">Đang quét phát hiện dữ liệu trùng lặp...</div>
      ) : clusters.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-xl border border-slate-200 space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="font-bold text-slate-800">Dữ liệu sạch – Không phát hiện cụm hồ sơ trùng lặp nào!</div>
          <div className="text-xs text-slate-500">Tất cả SĐT, CCCD và Email của các hồ sơ đang hoạt động đều là duy nhất.</div>
        </div>
      ) : (
        <div className="space-y-4">
          {clusters.map((cluster, idx) => {
            const totalLogs = cluster.applicants.reduce((s, a) => s + (a.careLogCount || 0), 0);
            return (
              <div key={cluster.clusterId} className="bg-white rounded-xl border border-amber-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-sm text-amber-900">
                      Cụm trùng #{idx + 1} ({cluster.count} hồ sơ • tổng {totalLogs} lượt chăm sóc)
                    </span>
                    {cluster.matchReasons.map((r) => (
                      <span key={r} className="text-xs font-bold px-2 py-0.5 rounded-full bg-white border border-amber-300 text-amber-800">
                        {r}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => handleMerge(cluster)}
                    disabled={mergingId === cluster.clusterId}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white text-xs font-bold shrink-0 disabled:opacity-50"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    {mergingId === cluster.clusterId ? 'Đang gộp...' : 'Gộp vào hồ sơ chính đã chọn'}
                  </button>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {cluster.applicants.map((app) => {
                    const isPrimary = selectedPrimary[cluster.clusterId] === app.id;
                    const st = STATUS_META[app.status] || { label: app.status, color: 'bg-slate-100' };
                    return (
                      <label
                        key={app.id}
                        className={`block p-3.5 rounded-xl border-2 cursor-pointer transition ${
                          isPrimary
                            ? 'border-dnu-navy bg-blue-50/40 shadow-sm'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`primary_${cluster.clusterId}`}
                              checked={isPrimary}
                              onChange={() => setSelectedPrimary({ ...selectedPrimary, [cluster.clusterId]: app.id })}
                              className="w-4 h-4 text-dnu-navy"
                            />
                            <span className="font-mono text-xs font-bold text-dnu-navy">{app.code}</span>
                          </div>
                          {isPrimary && (
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-dnu-navy text-white">
                              Giữ làm hồ sơ chính
                            </span>
                          )}
                        </div>

                        <div className="font-bold text-sm text-slate-900">{app.fullName}</div>
                        <div className="text-xs text-slate-600 space-y-1 mt-1.5">
                          <div>SĐT: <strong>{app.phone}</strong></div>
                          <div>CCCD: <strong>{app.cccd || '—'}</strong></div>
                          <div>Email: <strong>{app.email || '—'}</strong></div>
                          <div>Ngành: <strong>{app.major?.name || '—'}</strong></div>
                          <div>Nguồn: {app.source} • Tạo: {formatDate(app.createdAt)}</div>
                          <div>Phụ trách: <strong>{app.assignedTo?.fullName || 'Chưa phân công'}</strong></div>
                          <div className="flex items-center justify-between pt-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.color}`}>{st.label}</span>
                            <Link to={`/applicants/${app.id}`} className="text-blue-700 font-bold hover:underline">
                              {app.careLogCount} lượt CS →
                            </Link>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
