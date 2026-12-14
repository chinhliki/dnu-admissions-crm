import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  STATUS_META,
  CHANNEL_META,
  ACTION_META,
  DOC_CHECKLIST_ITEMS,
  formatDate,
  formatDateTime,
} from '../utils/labels';
import { StatusDot, InterestTag } from '../components/StatusBadge';

export default function ApplicantDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [applicant, setApplicant] = useState(null);
  const [duplicates, setDuplicates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('care');

  // Care Log form
  const [careForm, setCareForm] = useState({
    channel: 'CALL',
    outcome: 'Nghe máy - Quan tâm',
    note: '',
    nextFollowUpAt: '',
    interestLevel: '',
  });
  const [careSaving, setCareSaving] = useState(false);

  // Review form
  const [reviewStatus, setReviewStatus] = useState('DOCS_SUBMITTED');
  const [reviewNote, setReviewNote] = useState('');
  const [checklist, setChecklist] = useState({});
  const [reviewSaving, setReviewSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/applicants/${id}`);
      const data = res.data.data;
      setApplicant(data);
      setDuplicates(res.data.potentialDuplicates || []);
      setReviewStatus(data.status);
      setReviewNote(data.reviewNote || '');
      setChecklist(data.docChecklist || {});
      setCareForm((f) => ({ ...f, interestLevel: data.interestLevel }));
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải thông tin hồ sơ.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleAddCareLog = async (e) => {
    e.preventDefault();
    setCareSaving(true);
    setFeedbackMsg('');
    try {
      await api.post(`/applicants/${id}/care-logs`, careForm);
      setCareForm((f) => ({ ...f, note: '', nextFollowUpAt: '' }));
      setFeedbackMsg('Đã ghi nhận lượt chăm sóc.');
      fetchDetail();
    } catch (err) {
      setFeedbackMsg(err.response?.data?.message || 'Không thể lưu nhật ký chăm sóc.');
    } finally {
      setCareSaving(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewSaving(true);
    setFeedbackMsg('');
    try {
      await api.patch(`/applicants/${id}/review`, {
        status: reviewStatus,
        docChecklist: checklist,
        reviewNote,
      });
      setFeedbackMsg('Đã cập nhật trạng thái kiểm duyệt hồ sơ.');
      fetchDetail();
    } catch (err) {
      setFeedbackMsg(err.response?.data?.message || 'Không thể cập nhật kiểm duyệt.');
    } finally {
      setReviewSaving(false);
    }
  };

  if (loading) {
    return <div className="panel p-12 text-center text-sm text-slate-400">Đang tải hồ sơ...</div>;
  }

  if (error) {
    return (
      <div className="panel p-6 space-y-3 border-rose-200 bg-rose-50/50 text-rose-700">
        <div className="font-medium text-sm">{error}</div>
        <Link to="/applicants" className="inline-flex items-center gap-1.5 text-xs font-medium underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Quay lại danh sách hồ sơ
        </Link>
      </div>
    );
  }

  const canCare = ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(user?.role);
  const canReview = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link
            to="/applicants"
            className="inline-flex items-center gap-1 text-[13px] text-slate-500 hover:text-dnu-navy"
          >
            <ArrowLeft className="w-4 h-4" />
            Danh sách
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-mono text-xs text-slate-500">{applicant.code}</span>
        </div>

        <div className="flex items-center gap-3">
          <InterestTag level={applicant.interestLevel} />
          <StatusDot status={applicant.status} />
        </div>
      </div>

      {/* Duplicate Notice */}
      {duplicates.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 border-l-[3px] border-l-amber-500 rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-[13px]">
              <span className="font-medium">
                Có {duplicates.length} hồ sơ khác trùng thông tin liên hệ:
              </span>{' '}
              <span className="text-amber-800">
                {duplicates.map((d) => `${d.code} (${d.fullName} – ${d.phone})`).join(', ')}
              </span>
            </div>
          </div>
          {canReview && (
            <Link
              to="/duplicates"
              className="px-3 py-1.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100/60 text-amber-900 text-xs font-medium shrink-0 text-center"
            >
              Xem &amp; gộp hồ sơ
            </Link>
          )}
        </div>
      )}

      {feedbackMsg && (
        <div className="px-4 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px]">
          {feedbackMsg}
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Profile Info */}
        <div className="lg:col-span-4 panel divide-y divide-slate-100">
          <div className="p-5">
            <div className="text-[11.5px] font-mono text-slate-400">{applicant.code}</div>
            <h1 className="text-lg font-semibold text-slate-900 mt-0.5">{applicant.fullName}</h1>
            <div className="text-[13px] text-slate-600 mt-1">
              {applicant.major ? `${applicant.major.code} – ${applicant.major.name}` : 'Chưa chọn ngành đăng ký'}
            </div>
          </div>

          <div className="p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Thông tin thí sinh
            </div>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Điện thoại</dt>
                <dd className="font-medium text-slate-900 tabular-nums text-right">{applicant.phone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Số CCCD</dt>
                <dd className="text-slate-800 tabular-nums text-right">{applicant.cccd || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Email</dt>
                <dd className="text-slate-800 text-right truncate">{applicant.email || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Tỉnh / TP</dt>
                <dd className="text-slate-800 text-right">{applicant.province || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Trường THPT</dt>
                <dd className="text-slate-800 text-right">{applicant.highSchool || '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Theo dõi xử lý
            </div>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Nguồn tiếp nhận</dt>
                <dd className="text-slate-800 text-right">{applicant.source}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Phụ trách</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {applicant.assignedTo?.fullName || 'Chưa phân công'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Hẹn gọi lại</dt>
                <dd className="text-slate-800 tabular-nums text-right">
                  {formatDate(applicant.nextFollowUpAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Kiểm duyệt bởi</dt>
                <dd className="text-slate-800 text-right">{applicant.reviewedBy?.fullName || '—'}</dd>
              </div>
            </dl>

            {(applicant.interestedNote || applicant.reviewNote) && (
              <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2 text-xs">
                {applicant.interestedNote && (
                  <div className="bg-slate-50 border border-slate-200/80 rounded p-2.5 text-slate-700">
                    <div className="font-medium text-slate-500 mb-0.5">Ghi chú ban đầu</div>
                    {applicant.interestedNote}
                  </div>
                )}
                {applicant.reviewNote && (
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded p-2.5 text-amber-900">
                    <div className="font-medium text-amber-800 mb-0.5">Ghi chú kiểm duyệt</div>
                    {applicant.reviewNote}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Tabs Workspace */}
        <div className="lg:col-span-8 panel overflow-hidden">
          <div className="flex border-b border-slate-200 px-2 bg-[#fafbfc]">
            {[
              { key: 'care', label: `Nhật ký chăm sóc (${applicant.careLogs?.length || 0})` },
              { key: 'review', label: 'Kiểm duyệt hồ sơ' },
              { key: 'history', label: `Lịch sử thay đổi (${applicant.statusHistories?.length || 0})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${
                  activeTab === t.key
                    ? 'border-dnu-navy text-dnu-navy'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {/* TAB 1: CARE LOGS */}
            {activeTab === 'care' && (
              <div className="space-y-6">
                {canCare && (
                  <form
                    onSubmit={handleAddCareLog}
                    className="bg-[#f9fafb] border border-slate-200 rounded-md p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold text-slate-700">Thêm lượt chăm sóc</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select
                        value={careForm.channel}
                        onChange={(e) => setCareForm({ ...careForm, channel: e.target.value })}
                        className="input-base py-1.5 text-[13px]"
                      >
                        {Object.entries(CHANNEL_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select
                        value={careForm.outcome}
                        onChange={(e) => setCareForm({ ...careForm, outcome: e.target.value })}
                        className="input-base py-1.5 text-[13px]"
                      >
                        <option>Nghe máy - Quan tâm</option>
                        <option>Hẹn gọi lại</option>
                        <option>Không nghe máy</option>
                        <option>Đã gửi thông tin / Zalo</option>
                        <option>Nhắc bổ sung giấy tờ</option>
                        <option>Đã hướng dẫn nộp hồ sơ</option>
                        <option>Không còn nhu cầu</option>
                      </select>
                      <select
                        value={careForm.interestLevel}
                        onChange={(e) => setCareForm({ ...careForm, interestLevel: e.target.value })}
                        className="input-base py-1.5 text-[13px]"
                      >
                        <option value="HOT">Quan tâm: Cao</option>
                        <option value="WARM">Quan tâm: Trung bình</option>
                        <option value="COLD">Quan tâm: Thấp</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={careForm.note}
                      onChange={(e) => setCareForm({ ...careForm, note: e.target.value })}
                      placeholder="Ghi ngắn gọn nội dung trao đổi với thí sinh hoặc phụ huynh..."
                      className="input-base text-[13px]"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <label className="flex items-center gap-2 text-xs text-slate-600">
                        <span>Hẹn gọi lại:</span>
                        <input
                          type="date"
                          value={careForm.nextFollowUpAt}
                          onChange={(e) => setCareForm({ ...careForm, nextFollowUpAt: e.target.value })}
                          className="px-2.5 py-1 border border-slate-300 rounded-md bg-white text-xs text-slate-700"
                        />
                      </label>
                      <button type="submit" disabled={careSaving} className="btn-primary text-xs py-1.5 px-3.5">
                        {careSaving ? 'Đang lưu...' : 'Lưu nhật ký'}
                      </button>
                    </div>
                  </form>
                )}

                {applicant.careLogs?.length === 0 ? (
                  <div className="py-8 text-center text-[13px] text-slate-400">
                    Chưa có lượt chăm sóc nào.
                  </div>
                ) : (
                  <div className="relative pl-5 border-l border-slate-200 space-y-5 ml-1.5">
                    {applicant.careLogs.map((log) => (
                      <div key={log.id} className="relative">
                        <span className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-white border-2 border-dnu-navy" />
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2 text-[13px]">
                            <span className="font-semibold text-slate-900">{log.outcome}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {CHANNEL_META[log.channel] || log.channel}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-700 mt-1 leading-relaxed">{log.note}</p>
                        <div className="text-xs text-slate-400 mt-1.5 flex flex-wrap items-center gap-3">
                          <span>Cán bộ: {log.consultant?.fullName}</span>
                          {log.nextFollowUpAt && (
                            <span className="text-amber-700">
                              Hẹn tiếp: {formatDate(log.nextFollowUpAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: REVIEW & CHECKLIST */}
            {activeTab === 'review' && (
              <form onSubmit={handleReviewSubmit} className="space-y-5">
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Danh mục giấy tờ đối chiếu
                  </div>
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                    {DOC_CHECKLIST_ITEMS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-3 px-3.5 py-2.5 text-[13px] cursor-pointer hover:bg-slate-50/70"
                      >
                        <input
                          type="checkbox"
                          disabled={!canReview}
                          checked={Boolean(checklist[item.key])}
                          onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                          className="w-4 h-4 rounded border-slate-300 text-dnu-navy focus:ring-dnu-navy"
                        />
                        <span className={checklist[item.key] ? 'text-slate-900 font-medium' : 'text-slate-600'}>
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Trạng thái hồ sơ
                    </label>
                    <select
                      disabled={!canReview}
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value)}
                      className="input-base disabled:bg-slate-100"
                    >
                      {Object.entries(STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ghi chú kiểm duyệt{' '}
                    {['NEEDS_SUPPLEMENT', 'CLOSED'].includes(reviewStatus) && (
                      <span className="text-rose-600">*</span>
                    )}
                  </label>
                  <textarea
                    disabled={!canReview}
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Ghi rõ giấy tờ còn thiếu hoặc kết quả rà soát..."
                    className="input-base disabled:bg-slate-100"
                  />
                </div>

                {canReview ? (
                  <button type="submit" disabled={reviewSaving} className="btn-primary">
                    {reviewSaving ? 'Đang lưu...' : 'Cập nhật kiểm duyệt'}
                  </button>
                ) : (
                  <p className="text-xs text-slate-400">
                    Tài khoản hiện tại chỉ có quyền xem thông tin kiểm duyệt.
                  </p>
                )}
              </form>
            )}

            {/* TAB 3: AUDIT / STATUS HISTORY */}
            {activeTab === 'history' && (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                    <tr>
                      <th className="py-2 px-3 text-left">Thời gian</th>
                      <th className="py-2 px-3 text-left">Thao tác</th>
                      <th className="py-2 px-3 text-left">Chi tiết</th>
                      <th className="py-2 px-3 text-left">Người thực hiện</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applicant.statusHistories?.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {formatDateTime(h.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {ACTION_META[h.action] || h.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {h.fromStatus && h.toStatus && h.fromStatus !== h.toStatus && (
                            <span className="font-medium text-dnu-navy mr-1.5">
                              {STATUS_META[h.fromStatus]?.label || h.fromStatus} →{' '}
                              {STATUS_META[h.toStatus]?.label || h.toStatus}:
                            </span>
                          )}
                          <span>{h.reason || '—'}</span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {h.changedBy?.fullName || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
