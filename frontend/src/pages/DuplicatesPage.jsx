import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitMerge, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { formatDate, formatDateTime } from '../utils/labels';
import { StatusDot, DocProgressBadge } from '../components/StatusBadge';

export default function DuplicatesPage() {
  const [tab, setTab] = useState('pending');
  const [clusters, setClusters] = useState([]);
  const [mergedList, setMergedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrimary, setSelectedPrimary] = useState({});
  const [mergingId, setMergingId] = useState('');
  const [banner, setBanner] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [gRes, mRes] = await Promise.all([
        api.get('/applicants/duplicates/groups'),
        api.get('/applicants/duplicates/merged'),
      ]);
      const data = gRes.data.data || [];
      setClusters(data);
      setMergedList(mRes.data.data || []);
      const defaults = {};
      data.forEach((c) => {
        defaults[c.clusterId] = c.applicants[0]?.id;
      });
      setSelectedPrimary(defaults);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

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
        reason: `Gộp nhóm trùng (${cluster.matchReasons.join('; ')})`,
      });
      const d = res.data.data;
      setBanner(
        `Đã gộp ${d.mergedCodes.join(', ')} vào hồ sơ chính ${d.primary.code} (chuyển ${d.movedCareLogsCount} lượt chăm sóc).`
      );
      fetchAll();
    } catch (err) {
      setBanner(err.response?.data?.message || 'Gộp hồ sơ thất bại.');
    } finally {
      setMergingId('');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-lg font-semibold text-slate-900">Rà soát trùng lặp</h1>
          {!loading && (
            <span className="text-xs text-slate-500 tabular-nums">
              {clusters.length > 0 ? `${clusters.length} nhóm cần kiểm tra` : 'Không có nhóm trùng'}
            </span>
          )}
        </div>
        <button onClick={fetchAll} className="btn-secondary text-[13px] self-start sm:self-auto">
          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          Quét lại
        </button>
      </div>

      {banner && (
        <div className="px-4 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px]">
          {banner}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition ${
            tab === 'pending'
              ? 'border-dnu-navy text-dnu-navy'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Nhóm nghi trùng ({clusters.length})
        </button>
        <button
          onClick={() => setTab('merged')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition ${
            tab === 'merged'
              ? 'border-dnu-navy text-dnu-navy'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Đã gộp lưu trữ ({mergedList.length})
        </button>
      </div>

      {/* TAB 1: PENDING CLUSTERS */}
      {tab === 'pending' && (
        <>
          {loading ? (
            <div className="panel p-12 text-center text-sm text-slate-400">
              Đang kiểm tra dữ liệu trùng lặp...
            </div>
          ) : clusters.length === 0 ? (
            <div className="panel p-12 text-center space-y-1">
              <div className="text-sm font-medium text-slate-700">Không phát hiện hồ sơ trùng lặp</div>
              <div className="text-xs text-slate-400">
                Các hồ sơ đang quản lý hiện không trùng SĐT, số CCCD hoặc Email.
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {clusters.map((cluster, idx) => {
                const totalLogs = cluster.applicants.reduce((s, a) => s + (a.careLogCount || 0), 0);
                return (
                  <div key={cluster.clusterId} className="panel overflow-hidden">
                    {/* Cluster Toolbar */}
                    <div className="px-4 py-3 bg-[#f9fafb] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="font-semibold text-slate-800">Nhóm #{idx + 1}</span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          ({cluster.count} hồ sơ · {totalLogs} lượt CS)
                        </span>
                        {cluster.matchReasons.map((r) => (
                          <span
                            key={r}
                            className="text-[11.5px] font-medium px-2 py-0.5 rounded bg-amber-50 border border-amber-200/80 text-amber-800"
                          >
                            {r}
                          </span>
                        ))}
                      </div>

                      <button
                        onClick={() => handleMerge(cluster)}
                        disabled={mergingId === cluster.clusterId}
                        className="btn-primary text-xs py-1.5 px-3 shrink-0"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        {mergingId === cluster.clusterId ? 'Đang gộp...' : 'Gộp vào hồ sơ đã chọn'}
                      </button>
                    </div>

                    {/* Comparison Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-[13px]">
                        <thead className="border-b border-slate-200 text-[11.5px] font-semibold text-slate-500 bg-white">
                          <tr>
                            <th className="py-2 px-4 text-left w-24">Giữ chính</th>
                            <th className="py-2 px-3 text-left">Thí sinh / Mã HS</th>
                            <th className="py-2 px-3 text-left">SĐT / CCCD</th>
                            <th className="py-2 px-3 text-left">Email</th>
                            <th className="py-2 px-3 text-left">Ngành / Nguồn</th>
                            <th className="py-2 px-3 text-left">Mục HS</th>
                            <th className="py-2 px-3 text-left">Trạng thái</th>
                            <th className="py-2 px-3 text-left">Phụ trách</th>
                            <th className="py-2 px-4 text-right">Lượt CS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {cluster.applicants.map((app) => {
                            const isPrimary = selectedPrimary[cluster.clusterId] === app.id;
                            return (
                              <tr
                                key={app.id}
                                onClick={() =>
                                  setSelectedPrimary({ ...selectedPrimary, [cluster.clusterId]: app.id })
                                }
                                className={`cursor-pointer transition ${
                                  isPrimary ? 'bg-[#f2f6fb]' : 'hover:bg-slate-50/70'
                                }`}
                              >
                                <td className="py-2.5 px-4">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="radio"
                                      name={`primary_${cluster.clusterId}`}
                                      checked={isPrimary}
                                      onChange={() =>
                                        setSelectedPrimary({
                                          ...selectedPrimary,
                                          [cluster.clusterId]: app.id,
                                        })
                                      }
                                      className="w-4 h-4 text-dnu-navy border-slate-300 focus:ring-dnu-navy"
                                    />
                                    {isPrimary && (
                                      <span className="text-[11px] font-semibold text-dnu-navy">Chính</span>
                                    )}
                                  </div>
                                </td>

                                <td className="py-2.5 px-3">
                                  <Link
                                    to={`/applicants/${app.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="font-medium text-slate-900 hover:text-dnu-navy hover:underline"
                                  >
                                    {app.fullName}
                                  </Link>
                                  <div className="text-[11.5px] font-mono text-slate-400">
                                    {app.code} · {formatDate(app.createdAt)}
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 tabular-nums">
                                  <div className="font-medium text-slate-800">{app.phone}</div>
                                  <div className="text-[11.5px] text-slate-400">{app.cccd || '—'}</div>
                                </td>

                                <td className="py-2.5 px-3 text-slate-600 text-xs">{app.email || '—'}</td>

                                <td className="py-2.5 px-3">
                                  <div className="text-slate-800">{app.major?.name || '—'}</div>
                                  <div className="text-[11.5px] text-slate-400">{app.source}</div>
                                </td>

                                <td className="py-2.5 px-3">
                                  <DocProgressBadge
                                    checklist={app.docChecklist}
                                    uploadedDocTypes={app.uploadedDocTypes}
                                    documentCount={app.documentCount || 0}
                                    compact
                                  />
                                </td>

                                <td className="py-2.5 px-3">
                                  <StatusDot status={app.status} />
                                </td>

                                <td className="py-2.5 px-3 text-xs text-slate-600">
                                  {app.assignedTo?.fullName || (
                                    <span className="text-slate-400 italic">Chưa giao</span>
                                  )}
                                </td>

                                <td className="py-2.5 px-4 text-right tabular-nums">
                                  <Link
                                    to={`/applicants/${app.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-xs font-medium text-dnu-navy hover:underline"
                                  >
                                    {app.careLogCount} lượt
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: MERGED ARCHIVE */}
      {tab === 'merged' && (
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 bg-[#f9fafb] border-b border-slate-200 text-xs text-slate-500">
            Các bản ghi trùng sau khi gộp vẫn được lưu trữ để đối soát và kiểm toán dữ liệu (không xóa cứng).
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-white border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-left">Hồ sơ phụ (đã gộp)</th>
                  <th className="py-2.5 px-3 text-left">SĐT / Nguồn cũ</th>
                  <th className="py-2.5 px-3 text-left">Đã gộp vào hồ sơ chính</th>
                  <th className="py-2.5 px-4 text-right">Thời điểm gộp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mergedList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      Chưa có hồ sơ nào được gộp lưu trữ.
                    </td>
                  </tr>
                ) : (
                  mergedList.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-700">{m.fullName}</div>
                        <div className="text-[11.5px] font-mono text-slate-400">{m.code}</div>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <div className="text-slate-700">{m.phone}</div>
                        <div className="text-[11.5px] text-slate-400">{m.source}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        {m.mergedInto ? (
                          <Link
                            to={`/applicants/${m.mergedInto.id}`}
                            className="font-medium text-dnu-navy hover:underline"
                          >
                            {m.mergedInto.code} – {m.mergedInto.fullName}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {formatDateTime(m.updatedAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
