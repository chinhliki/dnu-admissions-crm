import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  School,
  AlertTriangle,
  MessageSquarePlus,
  ClipboardCheck,
  History,
  CheckSquare,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  STATUS_META,
  INTEREST_META,
  CHANNEL_META,
  DOC_CHECKLIST_ITEMS,
  formatDate,
  formatDateTime,
} from '../utils/labels';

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
      setError(err.response?.data?.message || 'Không thể tải chi tiết hồ sơ.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchDetail(); }, [fetchDetail]);

  const handleAddCareLog = async (e) => {
    e.preventDefault();
    setCareSaving(true);
    setFeedbackMsg('');
    try {
      await api.post(`/applicants/${id}/care-logs`, careForm);
      setCareForm((f) => ({ ...f, note: '', nextFollowUpAt: '' }));
      setFeedbackMsg('Đã lưu nhật ký chăm sóc thí sinh thành công.');
      fetchDetail();
    } catch (err) {
      setFeedbackMsg(err.response?.data?.message || 'Lỗi lưu nhật ký chăm sóc.');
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
      setFeedbackMsg('Đã cập nhật trạng thái kiểm duyệt hồ sơ và ghi lịch sử.');
      fetchDetail();
    } catch (err) {
      setFeedbackMsg(err.response?.data?.message || 'Lỗi kiểm duyệt hồ sơ.');
    } finally {
      setReviewSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Đang tải hồ sơ thí sinh...</div>;
  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 space-y-3">
        <div className="font-bold">{error}</div>
        <Link to="/applicants" className="inline-flex items-center gap-1 text-sm font-semibold underline">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách hồ sơ
        </Link>
      </div>
    );
  }

  const st = STATUS_META[applicant.status] || { label: applicant.status, color: 'bg-slate-100 text-slate-700' };
  const intr = INTEREST_META[applicant.interestLevel] || INTEREST_META.WARM;
  const canCare = ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(user?.role);
  const canReview = ['ADMIN', 'MANAGER', 'REVIEWER'].includes(user?.role);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link to="/applicants" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-dnu-navy">
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách hồ sơ
        </Link>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${intr.color}`}>{intr.label}</span>
          <span className={`text-xs font-bold px-3 py-1 rounded-full border ${st.color}`}>{st.label}</span>
        </div>
      </div>

      {/* Duplicate Warning Banner */}
      {duplicates.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">Phát hiện {duplicates.length} hồ sơ có thông tin trùng lặp với thí sinh này!</div>
              <div className="text-xs text-amber-800 mt-0.5">
                Trùng với: {duplicates.map((d) => `${d.code} (${d.fullName} – ${d.phone})`).join(', ')}
              </div>
            </div>
          </div>
          {canReview && (
            <Link
              to="/duplicates"
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 text-center"
            >
              Đi tới Gộp hồ sơ trùng
            </Link>
          )}
        </div>
      )}

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-medium">
          {feedbackMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Profile 360 Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit">
          <div className="border-b pb-3">
            <div className="text-xs font-mono font-bold text-dnu-orange">{applicant.code}</div>
            <h1 className="text-xl font-extrabold text-dnu-navy mt-0.5">{applicant.fullName}</h1>
            <div className="text-xs text-slate-500 mt-1">
              Ngành quan tâm: <strong className="text-slate-700">{applicant.major?.name || 'Chưa chọn'}</strong>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2 text-slate-700">
              <Phone className="w-4 h-4 text-slate-400" />
              <span className="font-semibold">{applicant.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Mail className="w-4 h-4 text-slate-400" />
              <span>{applicant.email || 'Chưa có email'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="w-4 h-4 text-slate-400" />
              <span>{applicant.province || 'Chưa cập nhật tỉnh/thành'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <School className="w-4 h-4 text-slate-400" />
              <span>{applicant.highSchool || 'Chưa cập nhật trường THPT'}</span>
            </div>
          </div>

          <div className="border-t pt-3 space-y-1.5 text-xs text-slate-600">
            <div>Số CCCD: <strong className="text-slate-800">{applicant.cccd || '—'}</strong></div>
            <div>Nguồn tiếp nhận: <strong className="text-slate-800">{applicant.source}</strong></div>
            <div>Cán bộ phụ trách: <strong className="text-dnu-navy">{applicant.assignedTo?.fullName || 'Chưa phân công'}</strong></div>
            <div>Lịch hẹn chăm sóc: <strong className="text-amber-700">{formatDate(applicant.nextFollowUpAt)}</strong></div>
            <div>Người kiểm duyệt: <strong className="text-slate-800">{applicant.reviewedBy?.fullName || '—'}</strong></div>
            {applicant.reviewNote && (
              <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                <strong>Ghi chú kiểm duyệt:</strong> {applicant.reviewNote}
              </div>
            )}
            {applicant.interestedNote && (
              <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                <strong>Ghi chú ban đầu:</strong> {applicant.interestedNote}
              </div>
            )}
          </div>
        </div>

        {/* Right Tabs: Care Logs / Review / Status History */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200 bg-slate-50">
            <button
              onClick={() => setActiveTab('care')}
              className={`flex-1 py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition ${
                activeTab === 'care' ? 'border-dnu-navy text-dnu-navy bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <MessageSquarePlus className="w-4 h-4" />
              Lịch sử chăm sóc ({applicant.careLogs?.length || 0})
            </button>
            <button
              onClick={() => setActiveTab('review')}
              className={`flex-1 py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition ${
                activeTab === 'review' ? 'border-dnu-navy text-dnu-navy bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              Kiểm duyệt &amp; Trạng thái
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 py-3 px-4 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition ${
                activeTab === 'history' ? 'border-dnu-navy text-dnu-navy bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <History className="w-4 h-4" />
              Lưu vết ({applicant.statusHistories?.length || 0})
            </button>
          </div>

          <div className="p-5">
            {/* TAB 1: CARE LOGS */}
            {activeTab === 'care' && (
              <div className="space-y-5">
                {canCare && (
                  <form onSubmit={handleAddCareLog} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="text-xs font-bold uppercase text-dnu-navy">Ghi nhận lượt chăm sóc mới</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={careForm.channel}
                        onChange={(e) => setCareForm({ ...careForm, channel: e.target.value })}
                        className="px-3 py-2 border rounded-lg text-sm bg-white"
                      >
                        {Object.entries(CHANNEL_META).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <select
                        value={careForm.outcome}
                        onChange={(e) => setCareForm({ ...careForm, outcome: e.target.value })}
                        className="px-3 py-2 border rounded-lg text-sm bg-white"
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
                        className="px-3 py-2 border rounded-lg text-sm bg-white"
                      >
                        <option value="HOT">Mức độ: Hot</option>
                        <option value="WARM">Mức độ: Warm</option>
                        <option value="COLD">Mức độ: Cold</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={careForm.note}
                      onChange={(e) => setCareForm({ ...careForm, note: e.target.value })}
                      placeholder="Nhập chi tiết nội dung trao đổi với thí sinh / phụ huynh..."
                      className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-600">Đặt lịch hẹn chăm sóc tiếp:</span>
                        <input
                          type="date"
                          value={careForm.nextFollowUpAt}
                          onChange={(e) => setCareForm({ ...careForm, nextFollowUpAt: e.target.value })}
                          className="px-2.5 py-1.5 border rounded-lg bg-white text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={careSaving}
                        className="px-4 py-2 rounded-lg bg-dnu-navy hover:bg-blue-900 text-white text-xs font-bold"
                      >
                        {careSaving ? 'Đang lưu...' : 'Lưu nhật ký chăm sóc'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {applicant.careLogs?.length === 0 ? (
                    <div className="text-center py-6 text-sm text-slate-400">Chưa có lượt chăm sóc nào được ghi nhận.</div>
                  ) : (
                    applicant.careLogs.map((log) => (
                      <div key={log.id} className="border border-slate-200 rounded-xl p-3.5 bg-white">
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                              {CHANNEL_META[log.channel] || log.channel}
                            </span>
                            <span className="font-bold text-slate-800">{log.outcome}</span>
                          </div>
                          <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
                        </div>
                        <p className="text-sm text-slate-700">{log.note}</p>
                        <div className="text-xs text-slate-500 mt-2 flex items-center justify-between">
                          <span>Thực hiện bởi: <strong>{log.consultant?.fullName}</strong></span>
                          {log.nextFollowUpAt && <span className="text-amber-700 font-medium">Hẹn gọi lại: {formatDate(log.nextFollowUpAt)}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: REVIEW & CHECKLIST */}
            {activeTab === 'review' && (
              <form onSubmit={handleReviewSubmit} className="space-y-5">
                <div>
                  <div className="text-xs font-bold uppercase text-dnu-navy mb-2.5 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4" />
                    Danh mục rà soát tính đầy đủ của hồ sơ
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {DOC_CHECKLIST_ITEMS.map((item) => (
                      <label
                        key={item.key}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer ${
                          checklist[item.key] ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold' : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!canReview}
                          checked={Boolean(checklist[item.key])}
                          onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                          className="w-4 h-4 rounded"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Trạng thái hồ sơ</label>
                    <select
                      disabled={!canReview}
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value)}
                      className="w-full px-3 py-2.5 border rounded-lg text-sm bg-white disabled:bg-slate-100"
                    >
                      {Object.entries(STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ghi chú / Lý do kiểm duyệt {['NEEDS_SUPPLEMENT', 'CLOSED'].includes(reviewStatus) && <span className="text-rose-600">(* Bắt buộc)</span>}
                  </label>
                  <textarea
                    disabled={!canReview}
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Ghi rõ giấy tờ còn thiếu hoặc kết quả đối chiếu hồ sơ..."
                    className="w-full px-3 py-2 border rounded-lg text-sm disabled:bg-slate-100"
                  />
                </div>

                {canReview ? (
                  <button
                    type="submit"
                    disabled={reviewSaving}
                    className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
                  >
                    {reviewSaving ? 'Đang cập nhật...' : 'Lưu kết quả kiểm duyệt'}
                  </button>
                ) : (
                  <div className="text-xs text-slate-500 italic">
                    Chỉ Cán bộ kiểm duyệt, Quản lý tuyển sinh hoặc Quản trị viên mới có quyền cập nhật kết quả kiểm duyệt hồ sơ.
                  </div>
                )}
              </form>
            )}

            {/* TAB 3: AUDIT / STATUS HISTORY */}
            {activeTab === 'history' && (
              <div className="space-y-2.5">
                {applicant.statusHistories?.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-dnu-navy text-white font-bold mr-2">{h.action}</span>
                      {h.fromStatus && h.toStatus && h.fromStatus !== h.toStatus && (
                        <span className="font-semibold text-blue-700 mr-2">
                          {STATUS_META[h.fromStatus]?.label || h.fromStatus} → {STATUS_META[h.toStatus]?.label || h.toStatus}
                        </span>
                      )}
                      <span className="text-slate-700">{h.reason}</span>
                      <div className="text-slate-500 mt-1">Bởi: <strong>{h.changedBy?.fullName}</strong></div>
                    </div>
                    <div className="text-slate-400 shrink-0">{formatDateTime(h.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
