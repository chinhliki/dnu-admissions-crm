import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Pencil, Trash2, X, Lock, ZoomIn, Mic, MicOff } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  STATUS_META,
  CHANNEL_META,
  ACTION_META,
  ROUND_META,
  QC_LABEL_META,
  REGIONS,
  PRIORITY_AREAS,
  PERSONALITY_STYLES,
  SOURCES,
  DOC_CHECKLIST_ITEMS,
  isAnyManager,
  canReviewRole,
  getDocProgress,
  formatDate,
  formatDateTime,
} from '../utils/labels';
import { StatusDot, InterestTag } from '../components/StatusBadge';
import DocumentUploaderSection from '../components/DocumentUploaderSection';
import DocumentPreviewModal from '../components/DocumentPreviewModal';

export default function ApplicantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [applicant, setApplicant] = useState(null);
  const [duplicates, setDuplicates] = useState([]);
  const [majors, setMajors] = useState([]);
  const [consultants, setConsultants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const initialTab = ['care', 'documents', 'review', 'history'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'care';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [uploadDocType, setUploadDocType] = useState('cccd');
  const [previewDocId, setPreviewDocId] = useState(null);

  // Care Log form
  const [careForm, setCareForm] = useState({
    channel: 'CALL',
    roundNumber: 1,
    outcome: 'Nghe máy - Quan tâm',
    note: '',
    transcript: '',
    interestLevel: '',
    newStatus: '',
  });
  const [careSaving, setCareSaving] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const voiceRef = useRef(null);

  // Review form
  const [reviewStatus, setReviewStatus] = useState('DOCS_SUBMITTED');
  const [reviewNote, setReviewNote] = useState('');
  const [checklist, setChecklist] = useState({});
  const [reviewSaving, setReviewSaving] = useState(false);

  // Edit profile modal
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // Reassign inline
  const [reassigning, setReassigning] = useState(false);

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const canCare = isAnyManager(user?.role) || user?.role === 'CONSULTANT';
  const canReview = canReviewRole(user?.role);
  const canManage = isAnyManager(user?.role);
  const isLockedForConsultant =
    user?.role === 'CONSULTANT' && ['APPROVED', 'ENROLLED'].includes(applicant?.status);
  const canEditApplicant =
    canManage || (user?.role === 'CONSULTANT' && !isLockedForConsultant);
  const canManageDocuments = canManage;

  const docLockNotice =
    user?.role === 'REVIEWER'
      ? 'Chế độ kiểm duyệt: Bạn có thể bấm vào từng ảnh để phóng to, xoay và đối chiếu thông tin. Nếu ảnh mờ hoặc thiếu, hãy chuyển trạng thái sang "Cần bổ sung".'
      : user?.role === 'CONSULTANT'
      ? 'Cán bộ tư vấn chỉ có quyền xem, phóng to và tải ảnh hồ sơ thí sinh đã nộp (không có quyền tải lên, cập nhật hoặc xóa ảnh).'
      : '';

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
      const uploadedTypes = new Set((data.documents || []).map((d) => d.docType));
      const rawCk = data.docChecklist && typeof data.docChecklist === 'object' ? data.docChecklist : {};
      const sanitizedCk = {};
      DOC_CHECKLIST_ITEMS.forEach((item) => {
        sanitizedCk[item.key] = Boolean(rawCk[item.key]) && uploadedTypes.has(item.key);
      });
      setChecklist(sanitizedCk);
      setCareForm((f) => ({
        ...f,
        roundNumber: data.currentRound || 1,
        interestLevel: data.interestLevel,
        newStatus: '',
      }));
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải thông tin hồ sơ.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    api.get('/majors').then((r) => setMajors(r.data.data || [])).catch(() => {});
    if (canManage) {
      api
        .get('/users?role=CONSULTANT&activeOnly=true')
        .then((r) => setConsultants(r.data.data || []))
        .catch(() => {});
    }
  }, [canManage]);

  const openEditModal = () => {
    if (!applicant) return;
    setEditError('');
    setEditForm({
      fullName: applicant.fullName || '',
      dob: applicant.dob ? new Date(applicant.dob).toISOString().slice(0, 10) : '',
      gender: applicant.gender || '',
      phone: applicant.phone || '',
      cccd: applicant.cccd || '',
      email: applicant.email || '',
      region: applicant.region || '',
      province: applicant.province || '',
      highSchool: applicant.highSchool || '',
      priorityArea: applicant.priorityArea || '',
      scoreTohop: applicant.scoreTohop ?? '',
      gpaGrade12: applicant.gpaGrade12 ?? '',
      fatherName: applicant.fatherName || '',
      fatherPhone: applicant.fatherPhone || '',
      fatherJob: applicant.fatherJob || '',
      motherName: applicant.motherName || '',
      motherPhone: applicant.motherPhone || '',
      motherJob: applicant.motherJob || '',
      personalityStyle: applicant.personalityStyle || '',
      hobbies: applicant.hobbies || '',
      currentRound: applicant.currentRound || 1,
      majorId: applicant.majorId || '',
      source: applicant.source || 'Nhập trực tiếp',
      interestedNote: applicant.interestedNote || '',
    });
    setShowEdit(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditError('');
    setEditSaving(true);
    try {
      await api.put(`/applicants/${id}`, editForm);
      setShowEdit(false);
      setFeedback({ type: 'success', text: 'Đã cập nhật thông tin hồ sơ thí sinh.' });
      fetchDetail();
    } catch (err) {
      setEditError(err.response?.data?.message || 'Không thể cập nhật thông tin hồ sơ.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleReassign = async (newConsultantId) => {
    if (!newConsultantId || newConsultantId === applicant?.assignedToId) return;
    setReassigning(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/applicants/assign', {
        mode: 'manual',
        applicantIds: [id],
        consultantId: newConsultantId,
      });
      setFeedback({ type: 'success', text: res.data.message || 'Đã chuyển cán bộ phụ trách.' });
      fetchDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Không thể điều chuyển phụ trách.' });
    } finally {
      setReassigning(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Xác nhận xóa vĩnh viễn hồ sơ ${applicant.code} (${applicant.fullName})?`)) {
      return;
    }
    try {
      await api.delete(`/applicants/${id}`);
      navigate('/applicants');
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Không thể xóa hồ sơ.' });
    }
  };

  const toggleCareVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Trình duyệt không hỗ trợ thu âm Web Speech API (khuyên dùng Chrome/Edge).');
      return;
    }
    if (recordingVoice && voiceRef.current) {
      voiceRef.current.stop();
      setRecordingVoice(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'vi-VN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = event.results[event.results.length - 1][0].transcript;
      setCareForm((prev) => ({ ...prev, transcript: `${prev.transcript} ${text}`.trim() }));
    };
    rec.onend = () => setRecordingVoice(false);
    rec.onerror = () => setRecordingVoice(false);
    voiceRef.current = rec;
    setRecordingVoice(true);
    rec.start();
  };

  const handleAddCareLog = async (e) => {
    e.preventDefault();
    setCareSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = { ...careForm };
      if (!payload.newStatus) delete payload.newStatus;
      const res = await api.post(`/applicants/${id}/care-logs`, payload);
      const qc = res.data.qcAnalysis;
      setCareForm((f) => ({ ...f, note: '', transcript: '', newStatus: '' }));
      setFeedback({
        type: 'success',
        text: qc
          ? `Đã lưu nhật ký Vòng ${careForm.roundNumber} · AI QC: ${qc.qcScore}/100 (${qc.qcIssueTitle}) · Dự đoán nộp HS: ${qc.submitProbability}%.`
          : 'Đã ghi nhận lượt chăm sóc.',
      });
      fetchDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Không thể lưu nhật ký chăm sóc.' });
    } finally {
      setCareSaving(false);
    }
  };

  const handleDeleteDocument = async (doc) => {
    if (!canManageDocuments) return;
    if (!window.confirm(`Xóa tệp "${doc.fileName}" khỏi hồ sơ thí sinh?`)) return;
    setFeedback({ type: '', text: '' });
    try {
      await api.delete(`/applicants/${id}/documents/${doc.id}`);
      if (previewDocId === doc.id) setPreviewDocId(null);
      setFeedback({ type: 'success', text: 'Đã xóa tệp hồ sơ.' });
      fetchDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Không thể xóa tệp.' });
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.patch(`/applicants/${id}/review`, {
        status: reviewStatus,
        docChecklist: checklist,
        reviewNote,
      });
      setFeedback({ type: 'success', text: 'Đã cập nhật trạng thái kiểm duyệt hồ sơ.' });
      fetchDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Không thể cập nhật kiểm duyệt.' });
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

  const uploadedDocTypes = [...new Set((applicant.documents || []).map((d) => d.docType))];
  const docProgress = getDocProgress(applicant.docChecklist, uploadedDocTypes);
  const liveReviewProgress = getDocProgress(checklist, uploadedDocTypes);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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

        <div className="flex flex-wrap items-center gap-2.5">
          <InterestTag level={applicant.interestLevel} />
          <StatusDot status={applicant.status} />
          {(canEditApplicant || isLockedForConsultant || canManage) && (
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
          )}
          {canEditApplicant ? (
            <button onClick={openEditModal} className="btn-secondary text-xs py-1.5 px-2.5">
              <Pencil className="w-3.5 h-3.5 text-slate-500" />
              Sửa thông tin
            </button>
          ) : (
            isLockedForConsultant && (
              <span
                title="Hồ sơ đã duyệt/nhập học, chỉ Quản lý mới được chỉnh sửa"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-500 text-xs"
              >
                <Lock className="w-3 h-3" />
                Đã khóa chỉnh sửa
              </span>
            )
          )}
          {canManage && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-600 transition"
              title="Xóa hồ sơ"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa
            </button>
          )}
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

      {feedback.text && (
        <div
          className={`px-4 py-2.5 rounded-md text-[13px] border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.text}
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
                <dt className="text-slate-500 shrink-0">Ngày sinh / Giới tính</dt>
                <dd className="text-slate-800 text-right">
                  {applicant.dob ? formatDate(applicant.dob) : '—'}
                  {applicant.gender ? ` · ${applicant.gender}` : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Tỉnh / Vùng</dt>
                <dd className="text-slate-800 text-right">
                  {applicant.province || '—'}
                  {applicant.region ? ` (${applicant.region})` : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Trường THPT</dt>
                <dd className="text-slate-800 text-right">{applicant.highSchool || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Điểm TH / GPA 12</dt>
                <dd className="text-slate-800 tabular-nums text-right">
                  {applicant.scoreTohop ?? '—'}đ / {applicant.gpaGrade12 ?? '—'}
                  {applicant.priorityArea ? ` · ${applicant.priorityArea}` : ''}
                </dd>
              </div>
              {applicant.scholarshipTier && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Học bổng dự kiến</dt>
                  <dd className="text-emerald-700 font-medium text-right">{applicant.scholarshipTier}</dd>
                </div>
              )}
              {(applicant.fatherName || applicant.motherName) && (
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Gia đình (Bố &amp; Mẹ)
                  </div>
                  {applicant.fatherName && (
                    <div className="text-slate-700">
                      Bố: <strong>{applicant.fatherName}</strong>
                      {applicant.fatherPhone ? ` · ${applicant.fatherPhone}` : ''}
                      {applicant.fatherJob ? ` (${applicant.fatherJob})` : ''}
                    </div>
                  )}
                  {applicant.motherName && (
                    <div className="text-slate-700">
                      Mẹ: <strong>{applicant.motherName}</strong>
                      {applicant.motherPhone ? ` · ${applicant.motherPhone}` : ''}
                      {applicant.motherJob ? ` (${applicant.motherJob})` : ''}
                    </div>
                  )}
                </div>
              )}
              {(applicant.personalityStyle || applicant.hobbies) && (
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Tính cách &amp; Sở thích
                  </div>
                  {applicant.personalityStyle && <div className="text-slate-700">{applicant.personalityStyle}</div>}
                  {applicant.hobbies && <div className="text-slate-500">{applicant.hobbies}</div>}
                </div>
              )}
            </dl>
          </div>

          {applicant.qcScore !== null && applicant.qcScore !== undefined && (
            <div className="p-5 bg-[#fafbfd]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-dnu-navy">
                  AI QC Tư vấn (TF-IDF)
                </span>
                <span className="text-xs font-bold text-dnu-navy tabular-nums">
                  {Math.round(applicant.qcScore)}/100 · Chốt: {Math.round(applicant.predictedSubmitProb || 0)}%
                </span>
              </div>
              {applicant.qcIssueLabel && (
                <span
                  className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded mb-2 ${
                    QC_LABEL_META[applicant.qcIssueLabel]?.cls || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {QC_LABEL_META[applicant.qcIssueLabel]?.label || applicant.qcIssueLabel}
                </span>
              )}
              {applicant.aiNextAction && (
                <p className="text-xs text-slate-600 leading-relaxed">{applicant.aiNextAction}</p>
              )}
            </div>
          )}

          <div className="p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Theo dõi xử lý
            </div>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Nguồn tiếp nhận</dt>
                <dd className="text-slate-800 text-right">{applicant.source}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Phụ trách</dt>
                <dd className="text-right">
                  {canManage ? (
                    <select
                      disabled={reassigning}
                      value={applicant.assignedToId || ''}
                      onChange={(e) => handleReassign(e.target.value)}
                      className="px-2 py-1 border border-slate-300 rounded text-xs bg-white text-slate-800 max-w-[180px] focus:outline-none focus:border-dnu-navy"
                    >
                      <option value="">-- Chưa phân công --</option>
                      {consultants.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-medium text-slate-900">
                      {applicant.assignedTo?.fullName || 'Chưa phân công'}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Kiểm duyệt bởi</dt>
                <dd className="text-slate-800 text-right">{applicant.reviewedBy?.fullName || '—'}</dd>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-500">Mục hồ sơ đã nộp</span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {docProgress.submitted} / {docProgress.total} mục
                    {applicant.documents?.length > 0 ? ` · ${applicant.documents.length} ảnh` : ''}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      docProgress.submitted >= 4 ? 'bg-emerald-600' : 'bg-dnu-navy'
                    }`}
                    style={{ width: `${docProgress.pct}%` }}
                  />
                </div>
                {docProgress.missingLabels.length > 0 && (
                  <div className="text-[11px] text-slate-400 mt-1.5">
                    Chưa nộp: {docProgress.missingLabels.join(', ')}
                  </div>
                )}
                {applicant.documents?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('documents')}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-dnu-navy hover:underline"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    Xem ảnh hồ sơ thí sinh ({applicant.documents.length})
                  </button>
                )}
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
          <div className="flex border-b border-slate-200 px-2 bg-[#fafbfc] overflow-x-auto">
            {[
              { key: 'care', label: `Nhật ký chăm sóc (${applicant.careLogs?.length || 0})` },
              { key: 'documents', label: `Ảnh hồ sơ online (${applicant.documents?.length || 0})` },
              { key: 'review', label: `Kiểm duyệt hồ sơ (${liveReviewProgress.verified}/${liveReviewProgress.total})` },
              { key: 'history', label: `Lịch sử thay đổi (${applicant.statusHistories?.length || 0})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap transition ${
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
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Thêm lượt chăm sóc (AI tự chấm điểm QC &amp; gợi ý)
                      </div>
                      <button
                        type="button"
                        onClick={toggleCareVoice}
                        className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border transition ${
                          recordingVoice
                            ? 'bg-rose-50 border-rose-300 text-rose-700 font-medium'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {recordingVoice ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {recordingVoice ? 'Dừng thu Voice' : 'Thu âm Voice'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                      <select
                        value={careForm.roundNumber}
                        onChange={(e) => setCareForm({ ...careForm, roundNumber: Number(e.target.value) })}
                        className="input-base py-1.5 text-[12.5px]"
                      >
                        <option value={1}>Vòng 1: Làm quen</option>
                        <option value={2}>Vòng 2: 3 Phân</option>
                        <option value={3}>Vòng 3: 7 Chốt</option>
                        <option value={4}>Vòng 4: Nhập học</option>
                      </select>
                      <select
                        value={careForm.channel}
                        onChange={(e) => setCareForm({ ...careForm, channel: e.target.value })}
                        className="input-base py-1.5 text-[12.5px]"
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
                        className="input-base py-1.5 text-[12.5px]"
                      >
                        <option>Nghe máy - Quan tâm</option>
                        <option>Cần liên hệ lại</option>
                        <option>Không nghe máy</option>
                        <option>Đã gửi thông tin / Zalo</option>
                        <option>Nhắc bổ sung giấy tờ</option>
                        <option>Đã hướng dẫn nộp hồ sơ</option>
                        <option>Không còn nhu cầu</option>
                      </select>
                      <select
                        value={careForm.interestLevel}
                        onChange={(e) => setCareForm({ ...careForm, interestLevel: e.target.value })}
                        className="input-base py-1.5 text-[12.5px]"
                      >
                        <option value="HOT">Quan tâm: Cao (Nóng)</option>
                        <option value="WARM">Quan tâm: Trung bình</option>
                        <option value="COLD">Quan tâm: Thấp</option>
                      </select>
                      <select
                        value={careForm.newStatus}
                        onChange={(e) => setCareForm({ ...careForm, newStatus: e.target.value })}
                        className="input-base py-1.5 text-[12.5px]"
                      >
                        <option value="">Trạng thái: Giữ nguyên</option>
                        <option value="CONTACTING">→ Đang tư vấn</option>
                        <option value="INTERESTED">→ Tiềm năng</option>
                        <option value="DOCS_SUBMITTED">→ Đã nộp hồ sơ</option>
                        <option value="CLOSED">→ Đã đóng</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={careForm.note}
                      onChange={(e) => setCareForm({ ...careForm, note: e.target.value })}
                      placeholder="Ghi ngắn gọn nội dung trao đổi với thí sinh / phụ huynh..."
                      className="input-base text-[13px]"
                    />
                    <textarea
                      rows={2}
                      value={careForm.transcript}
                      onChange={(e) => setCareForm({ ...careForm, transcript: e.target.value })}
                      placeholder="Bản ghi hội thoại / tin nhắn / Voice transcript (tùy chọn – AI NLP dùng chấm QC tư vấn)..."
                      className="input-base text-xs"
                    />
                    <div className="flex justify-end">
                      <button type="submit" disabled={careSaving} className="btn-primary text-xs py-1.5 px-3.5">
                        {careSaving ? 'Đang lưu & chấm AI QC...' : 'Lưu nhật ký & Chấm QC'}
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
                          <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                            <span className="font-semibold text-slate-900">{log.outcome}</span>
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {CHANNEL_META[log.channel] || log.channel}
                            </span>
                            {log.roundNumber && (
                              <span
                                className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${
                                  ROUND_META[log.roundNumber]?.cls || 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {ROUND_META[log.roundNumber]?.short || `V${log.roundNumber}`}
                              </span>
                            )}
                            {log.qcScore !== null && log.qcScore !== undefined && (
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#edf2f8] text-dnu-navy">
                                AI QC: {Math.round(log.qcScore)}đ
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-700 mt-1 leading-relaxed">{log.note}</p>
                        {log.transcript && (
                          <p className="text-xs text-slate-500 mt-1 bg-slate-50 border border-slate-200/70 rounded px-2.5 py-1.5 italic">
                            Hội thoại/Voice: &ldquo;{log.transcript}&rdquo;
                          </p>
                        )}
                        {log.qcAnalysis?.recommendation && (
                          <div className="text-xs text-dnu-navy bg-[#f4f7fb] border-l-2 border-dnu-navy px-2.5 py-1.5 mt-1.5 rounded-r">
                            <strong>Gợi ý AI QC ({QC_LABEL_META[log.qcIssueLabel]?.label || log.qcIssueLabel}):</strong>{' '}
                            {log.qcAnalysis.recommendation}
                          </div>
                        )}
                        <div className="text-xs text-slate-400 mt-1.5">
                          <span>Cán bộ: {log.consultant?.fullName}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ONLINE ADMISSION DOCUMENTS */}
            {activeTab === 'documents' && (
              <DocumentUploaderSection
                applicantId={applicant.id}
                applicantStatus={applicant.status}
                docChecklist={applicant.docChecklist}
                documents={applicant.documents || []}
                initialDocType={uploadDocType}
                canUpload={canManageDocuments}
                canDelete={canManageDocuments}
                lockNotice={docLockNotice}
                onOpenPreview={(docId) => setPreviewDocId(docId)}
                onDeleteDoc={handleDeleteDocument}
                onUpdated={fetchDetail}
              />
            )}

            {/* TAB 3: REVIEW & CHECKLIST */}
            {activeTab === 'review' && (
              <form onSubmit={handleReviewSubmit} className="space-y-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Danh mục giấy tờ đối chiếu
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded tabular-nums ${
                          liveReviewProgress.verified >= 4
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Đã tích duyệt {liveReviewProgress.verified} / {liveReviewProgress.total} mục
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        · Có ảnh: {liveReviewProgress.uploaded}/{liveReviewProgress.total}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('documents')}
                      className="text-xs font-medium text-dnu-navy hover:underline"
                    >
                      Mở kho ảnh hồ sơ ({applicant.documents?.length || 0}) →
                    </button>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-3">
                    <div
                      className={`h-full rounded-full transition-all ${
                        liveReviewProgress.verified >= 4 ? 'bg-emerald-600' : 'bg-dnu-navy'
                      }`}
                      style={{ width: `${liveReviewProgress.verifiedPct}%` }}
                    />
                  </div>
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                    {DOC_CHECKLIST_ITEMS.map((item) => {
                      const typeDocs = (applicant.documents || []).filter((d) => d.docType === item.key);
                      const docCount = typeDocs.length;
                      const hasImage = docCount > 0;
                      const canTickItem = canReview && hasImage;
                      return (
                        <div
                          key={item.key}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px] ${
                            hasImage ? 'hover:bg-slate-50/70' : 'bg-slate-50/40'
                          }`}
                        >
                          <label
                            className={`flex items-center gap-3 flex-1 min-w-0 ${
                              canTickItem ? 'cursor-pointer' : 'cursor-not-allowed'
                            }`}
                            title={
                              !hasImage
                                ? 'Mục này chưa có ảnh/tệp tải lên nên chưa thể đánh dấu tích kiểm duyệt'
                                : ''
                            }
                          >
                            <input
                              type="checkbox"
                              disabled={!canTickItem}
                              checked={Boolean(checklist[item.key]) && hasImage}
                              onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                              className="w-4 h-4 rounded border-slate-300 text-dnu-navy focus:ring-dnu-navy disabled:opacity-40 disabled:cursor-not-allowed"
                            />
                            <span
                              className={
                                Boolean(checklist[item.key]) && hasImage
                                  ? 'text-slate-900 font-medium'
                                  : hasImage
                                  ? 'text-slate-700'
                                  : 'text-slate-400'
                              }
                            >
                              {item.label}
                            </span>
                          </label>
                          {hasImage ? (
                            <button
                              type="button"
                              onClick={() => setPreviewDocId(typeDocs[0].id)}
                              className="inline-flex items-center gap-1 text-xs text-dnu-navy font-medium hover:underline shrink-0"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                              Xem ảnh ({docCount})
                            </button>
                          ) : canManageDocuments ? (
                            <button
                              type="button"
                              onClick={() => {
                                setUploadDocType(item.key);
                                setActiveTab('documents');
                              }}
                              className="text-xs text-slate-400 hover:text-dnu-navy shrink-0"
                            >
                              Chưa có ảnh · Tải lên
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 shrink-0">Cần có ảnh mới được tích</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11.5px] text-slate-400 mt-2">
                    Lưu ý: Chỉ những mục giấy tờ đã có ảnh/PDF tải lên mới được mở khóa để ấn dấu tích kiểm duyệt.
                  </p>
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

      {/* EDIT APPLICANT MODAL */}
      {showEdit && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl shadow-lg overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">
                Chỉnh sửa hồ sơ · {applicant.code}
              </h2>
              <button
                onClick={() => setShowEdit(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 overflow-y-auto space-y-4">
              {editError && (
                <div className="px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                  <input
                    required
                    value={editForm.fullName || ''}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại *</label>
                  <input
                    required
                    value={editForm.phone || ''}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ngày sinh</label>
                  <input
                    type="date"
                    value={editForm.dob || ''}
                    onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Giới tính</label>
                  <select
                    value={editForm.gender || ''}
                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                    className="input-base"
                  >
                    <option value="">-- Chưa chọn --</option>
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số CCCD</label>
                  <input
                    value={editForm.cccd || ''}
                    onChange={(e) => setEditForm({ ...editForm, cccd: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email || ''}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tỉnh / Thành phố</label>
                  <input
                    value={editForm.province || ''}
                    onChange={(e) => setEditForm({ ...editForm, province: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Trường THPT</label>
                  <input
                    value={editForm.highSchool || ''}
                    onChange={(e) => setEditForm({ ...editForm, highSchool: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ngành quan tâm</label>
                  <select
                    value={editForm.majorId || ''}
                    onChange={(e) => setEditForm({ ...editForm, majorId: e.target.value })}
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
                    value={editForm.source || ''}
                    onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vùng miền / Khu vực ưu tiên</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select value={editForm.region || ''} onChange={(e) => setEditForm({ ...editForm, region: e.target.value })} className="input-base px-2">
                      <option value="">-- Vùng --</option>
                      {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                    <select value={editForm.priorityArea || ''} onChange={(e) => setEditForm({ ...editForm, priorityArea: e.target.value })} className="input-base px-2">
                      <option value="">-- KV --</option>
                      {PRIORITY_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Điểm tổ hợp 3 môn / GPA 12</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input type="number" step="0.25" min="0" max="30" placeholder="Điểm TH" value={editForm.scoreTohop ?? ''} onChange={(e) => setEditForm({ ...editForm, scoreTohop: e.target.value })} className="input-base px-2" />
                    <input type="number" step="0.1" min="0" max="10" placeholder="GPA 12" value={editForm.gpaGrade12 ?? ''} onChange={(e) => setEditForm({ ...editForm, gpaGrade12: e.target.value })} className="input-base px-2" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bố (Họ tên / SĐT)</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input placeholder="Họ tên bố" value={editForm.fatherName || ''} onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })} className="input-base px-2" />
                    <input placeholder="SĐT bố" value={editForm.fatherPhone || ''} onChange={(e) => setEditForm({ ...editForm, fatherPhone: e.target.value })} className="input-base px-2" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mẹ (Họ tên / SĐT)</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input placeholder="Họ tên mẹ" value={editForm.motherName || ''} onChange={(e) => setEditForm({ ...editForm, motherName: e.target.value })} className="input-base px-2" />
                    <input placeholder="SĐT mẹ" value={editForm.motherPhone || ''} onChange={(e) => setEditForm({ ...editForm, motherPhone: e.target.value })} className="input-base px-2" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tính cách / Phong cách</label>
                  <select value={editForm.personalityStyle || ''} onChange={(e) => setEditForm({ ...editForm, personalityStyle: e.target.value })} className="input-base">
                    <option value="">-- Chọn phong cách --</option>
                    {PERSONALITY_STYLES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vòng CRM hiện tại</label>
                  <select value={editForm.currentRound || 1} onChange={(e) => setEditForm({ ...editForm, currentRound: Number(e.target.value) })} className="input-base">
                    <option value={1}>Vòng 1: Làm quen</option>
                    <option value={2}>Vòng 2: 3 Phân</option>
                    <option value={3}>Vòng 3: 7 Chốt</option>
                    <option value={4}>Vòng 4: Nhập học</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sở thích yêu thích</label>
                  <input value={editForm.hobbies || ''} onChange={(e) => setEditForm({ ...editForm, hobbies: e.target.value })} className="input-base" placeholder="Lập trình, chăm sóc sức khỏe, kinh doanh..." />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ghi chú ban đầu</label>
                <textarea
                  rows={2}
                  value={editForm.interestedNote || ''}
                  onChange={(e) => setEditForm({ ...editForm, interestedNote: e.target.value })}
                  className="input-base"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowEdit(false)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={editSaving} className="btn-primary">
                  {editSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* DOCUMENT PREVIEW LIGHTBOX (ZOOM / PAN / ROTATE) */}
      <DocumentPreviewModal
        applicantId={applicant.id}
        documents={applicant.documents || []}
        activeDocId={previewDocId}
        onSelectDoc={(docId) => setPreviewDocId(docId)}
        onClose={() => setPreviewDocId(null)}
        canDelete={canManageDocuments}
        onDelete={handleDeleteDocument}
      />
    </div>
  );
}
