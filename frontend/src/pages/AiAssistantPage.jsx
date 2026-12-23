import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Sliders, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  PRIORITY_AREAS,
  PRIORITY_OBJECTS,
  PERSONALITY_STYLES,
  QC_LABEL_META,
  isTopManager,
} from '../utils/labels';

const QUICK_PROMPTS = [
  {
    label: 'Thích lập trình AI, điểm 23.5đ',
    message: 'Em sinh năm 2009, thích lập trình AI và làm phần mềm, điểm thi thử khối A00 khoảng 23.5 điểm, muốn hỏi ngành phù hợp và học bổng Đại Nam.',
    scoreTohop: '23.5',
    gpaGrade12: '8.6',
    personalityStyle: 'Logic - Phân tích',
    hobbies: 'Lập trình & AI',
    currentRound: 2,
  },
  {
    label: 'Muốn học Y khoa, điểm 21.5đ (Check Bộ GD&ĐT)',
    message: 'Em rất muốn học Y khoa nhưng điểm thi thử khối B00 mới được 21.5 điểm, học bạ 7.8. Có đủ điều kiện Bộ Giáo dục không ạ?',
    scoreTohop: '21.5',
    gpaGrade12: '7.8',
    personalityStyle: 'Tận tâm - Chăm sóc',
    hobbies: 'Chăm sóc sức khỏe & Y sinh',
    currentRound: 2,
  },
  {
    label: 'Phụ huynh lo học phí, phân vân chốt hồ sơ',
    message: 'Em thích Marketing và Truyền thông, điểm 22 điểm nhưng bố mẹ lo học phí cao muốn học công lập, em chưa chốt nộp hồ sơ ngay.',
    scoreTohop: '22',
    gpaGrade12: '8.2',
    personalityStyle: 'Hướng ngoại - Năng động',
    hobbies: 'Kinh doanh online & Marketing',
    currentRound: 3,
  },
];

export default function AiAssistantPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('bot');
  const [rounds, setRounds] = useState([]);
  const [datasetInfo, setDatasetInfo] = useState(null);

  // Tab 1: Bot AI Agent
  const [botInput, setBotInput] = useState({
    message: '',
    scoreTohop: '22.5',
    gpaGrade12: '8.3',
    priorityArea: 'KV2-NT',
    priorityObject: 'Không',
    personalityStyle: 'Logic - Phân tích',
    hobbies: 'Lập trình & AI',
    currentRound: 2,
  });
  const [botResult, setBotResult] = useState(null);
  const [botLoading, setBotLoading] = useState(false);

  // Tab 2: AI QC Voice/Chat Analyzer
  const [qcInput, setQcInput] = useState({
    roundNumber: 3,
    text: 'Thí sinh: Em thích ngành Công nghệ thông tin bên Đại học Đại Nam nhưng bố mẹ em lo học phí hơi cao, muốn em đợi thêm rồi mới nộp hồ sơ. TVT: Trường có Học bổng Khuyến khích 50% cho điểm >= 23, để anh gửi bảng chi tiết và hướng dẫn em nộp ảnh hồ sơ online giữ suất nhé.',
  });
  const [qcResult, setQcResult] = useState(null);
  const [qcLoading, setQcLoading] = useState(false);

  // Voice Speech-to-Text (Web Speech API vi-VN)
  const [recordingFor, setRecordingFor] = useState('');
  const recognitionRef = useRef(null);

  // Tab 3: Round threshold editor
  const [roundSaving, setRoundSaving] = useState(null);
  const [roundMsg, setRoundMsg] = useState('');

  useEffect(() => {
    api.get('/ai/rounds').then((r) => setRounds(r.data.data || [])).catch(() => {});
    api.get('/ai/dataset-info').then((r) => setDatasetInfo(r.data.data || null)).catch(() => {});
  }, []);

  const toggleVoice = (target) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Trình duyệt hiện tại chưa hỗ trợ thu âm giọng nói Web Speech API (khuyên dùng Chrome hoặc Edge).');
      return;
    }

    if (recordingFor === target && recognitionRef.current) {
      recognitionRef.current.stop();
      setRecordingFor('');
      return;
    }

    if (recognitionRef.current) recognitionRef.current.stop();
    const rec = new SpeechRecognition();
    rec.lang = 'vi-VN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const latest = event.results[event.results.length - 1][0].transcript;
      if (target === 'bot') {
        setBotInput((prev) => ({ ...prev, message: `${prev.message} ${latest}`.trim() }));
      } else {
        setQcInput((prev) => ({ ...prev, text: `${prev.text} ${latest}`.trim() }));
      }
    };
    rec.onend = () => setRecordingFor('');
    rec.onerror = () => setRecordingFor('');
    recognitionRef.current = rec;
    setRecordingFor(target);
    rec.start();
  };

  const handleRunBot = async (e) => {
    if (e) e.preventDefault();
    setBotLoading(true);
    try {
      const res = await api.post('/ai/bot-advise', botInput);
      setBotResult(res.data.data);
    } finally {
      setBotLoading(false);
    }
  };

  const handleRunQc = async (e) => {
    if (e) e.preventDefault();
    if (!qcInput.text.trim()) return;
    setQcLoading(true);
    try {
      const res = await api.post('/ai/qc-analyze', qcInput);
      setQcResult(res.data.data);
    } finally {
      setQcLoading(false);
    }
  };

  const handleSaveRound = async (rc) => {
    setRoundSaving(rc.roundNumber);
    setRoundMsg('');
    try {
      await api.put(`/ai/rounds/${rc.roundNumber}`, {
        targetConversionPct: rc.targetConversionPct,
        minPassScore: rc.minPassScore,
        description: rc.description,
      });
      setRoundMsg(`Đã lưu ngưỡng mới cho ${rc.name}.`);
    } catch (err) {
      setRoundMsg(err.response?.data?.message || 'Không thể lưu cấu hình vòng.');
    } finally {
      setRoundSaving(null);
    }
  };

  const canEditRounds = isTopManager(user?.role);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Bot AI Agent Tư vấn &amp; Kiểm soát QC NLP</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Đối chiếu 59 ngành ĐH Đại Nam theo Quy chế Bộ GD&amp;ĐT, học bổng, chấm điểm QC hội thoại/voice bằng TF-IDF NLP và cấu hình ngưỡng từng vòng.
          </p>
        </div>
        {datasetInfo && (
          <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-md px-3 py-1.5 tabular-nums shrink-0">
            Dataset 2k9: <strong className="text-slate-800">{datasetInfo.totalRecords?.toLocaleString()}</strong> mẫu ·{' '}
            <strong className="text-slate-800">{datasetInfo.totalMajors}</strong> ngành
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        {[
          { key: 'bot', label: 'Bot AI Tư vấn 59 ngành & Điểm Bộ GD&ĐT' },
          { key: 'qc', label: 'AI QC Hội thoại / Voice (TF-IDF NLP)' },
          { key: 'rounds', label: 'Cấu hình Vòng CRM & Ngưỡng tự chọn' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap transition ${
              tab === t.key
                ? 'border-dnu-navy text-dnu-navy'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BOT AI AGENT */}
      {tab === 'bot' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleRunBot} className="lg:col-span-5 panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Thông tin thí sinh 2k9 &amp; câu hỏi</h2>
              <button
                type="button"
                onClick={() => toggleVoice('bot')}
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border transition ${
                  recordingFor === 'bot'
                    ? 'bg-rose-50 border-rose-300 text-rose-700 font-medium'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {recordingFor === 'bot' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {recordingFor === 'bot' ? 'Dừng thu voice' : 'Nhập bằng Voice'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => setBotInput((prev) => ({ ...prev, ...qp }))}
                  className="text-[11.5px] px-2.5 py-1 rounded bg-slate-100 hover:bg-[#edf2f8] text-slate-700 hover:text-dnu-navy transition"
                >
                  {qp.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Điểm 3 môn tổ hợp</label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="30"
                  value={botInput.scoreTohop}
                  onChange={(e) => setBotInput({ ...botInput, scoreTohop: e.target.value })}
                  className="input-base py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">GPA lớp 12 (thang 10)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={botInput.gpaGrade12}
                  onChange={(e) => setBotInput({ ...botInput, gpaGrade12: e.target.value })}
                  className="input-base py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Khu vực ưu tiên</label>
                <select
                  value={botInput.priorityArea}
                  onChange={(e) => setBotInput({ ...botInput, priorityArea: e.target.value })}
                  className="input-base py-1.5"
                >
                  {PRIORITY_AREAS.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Đối tượng ưu tiên</label>
                <select
                  value={botInput.priorityObject}
                  onChange={(e) => setBotInput({ ...botInput, priorityObject: e.target.value })}
                  className="input-base py-1.5"
                >
                  {PRIORITY_OBJECTS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tính cách / Phong cách</label>
                <select
                  value={botInput.personalityStyle}
                  onChange={(e) => setBotInput({ ...botInput, personalityStyle: e.target.value })}
                  className="input-base py-1.5"
                >
                  {PERSONALITY_STYLES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Vòng tư vấn hiện tại</label>
                <select
                  value={botInput.currentRound}
                  onChange={(e) => setBotInput({ ...botInput, currentRound: Number(e.target.value) })}
                  className="input-base py-1.5"
                >
                  <option value={1}>Vòng 1: Làm quen</option>
                  <option value={2}>Vòng 2: 3 Phân</option>
                  <option value={3}>Vòng 3: 7 Chốt (≥30% Submit)</option>
                  <option value={4}>Vòng 4: Nhập học</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sở thích / Lĩnh vực yêu thích</label>
              <input
                value={botInput.hobbies}
                onChange={(e) => setBotInput({ ...botInput, hobbies: e.target.value })}
                placeholder="VD: Lập trình, chăm sóc sức khỏe, kinh doanh online, tiếng Trung..."
                className="input-base py-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Câu hỏi hoặc tình huống trao đổi với thí sinh / phụ huynh
              </label>
              <textarea
                rows={3}
                value={botInput.message}
                onChange={(e) => setBotInput({ ...botInput, message: e.target.value })}
                placeholder="Nhập câu hỏi thí sinh hoặc nội dung cuộc gọi để Bot AI đề xuất ngành, kiểm tra quy chế Bộ GD&ĐT và kịch bản tư vấn..."
                className="input-base"
              />
            </div>

            <button type="submit" disabled={botLoading} className="btn-primary w-full">
              <Send className="w-4 h-4" />
              {botLoading ? 'Bot AI đang phân tích 59 ngành...' : 'Phân tích & Gợi ý tư vấn'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {!botResult ? (
              <div className="panel p-10 text-center text-sm text-slate-400">
                Chọn 1 tình huống mẫu hoặc nhập điểm, tính cách và câu hỏi bên trái để Bot AI Agent tư vấn trên toàn bộ 59 ngành ĐH Đại Nam.
              </div>
            ) : (
              <>
                <div className="panel p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-dnu-navy">
                      Phản hồi từ Bot AI Agent · {botResult.roundGuidance?.roundName}
                    </h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
                      Xác suất nộp HS: {botResult.qcSummary?.submitProbability}%
                    </span>
                  </div>
                  <div className="text-[13px] text-slate-700 whitespace-pre-line leading-relaxed bg-[#f9fafb] border border-slate-200 rounded-md p-3.5">
                    {botResult.replyText}
                  </div>
                </div>

                <div className="panel overflow-hidden">
                  <div className="px-4 py-3 bg-[#f9fafb] border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Top 5 ngành phù hợp nhất (trong 59 ngành ĐH Đại Nam)
                    </h3>
                    <span className="text-xs text-slate-400">Đối chiếu TT 08/2022/TT-BGDĐT</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12.5px]">
                      <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-white">
                        <tr>
                          <th className="py-2 px-3 text-left">Ngành / Tổ hợp</th>
                          <th className="py-2 px-3 text-left">Sàn Bộ / ĐH Đại Nam</th>
                          <th className="py-2 px-3 text-left">Điều kiện &amp; Học bổng</th>
                          <th className="py-2 px-3 text-right">Độ khớp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {botResult.topMajors.map((m) => (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-900">{m.name}</div>
                              <div className="text-[11px] text-slate-400">
                                <span className="font-mono">{m.code}</span> · {m.combinations} · ~{m.tuitionPerTerm}tr/kỳ
                              </div>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums text-slate-700">
                              <div>Bộ: <strong>{m.eligibility.minScoreMoet}đ</strong></div>
                              <div className="text-[11px] text-slate-400">
                                ĐH Đại Nam: {m.eligibility.minScoreDnu}đ (HB: {m.eligibility.minHocBaDnu})
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1.5">
                                {m.eligibility.overallEligible ? (
                                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Đủ điều kiện ({m.eligibility.finalScore}đ)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-700">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Chưa đạt sàn Bộ/Trường
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{m.eligibility.scholarshipTier}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-dnu-navy tabular-nums">
                              {m.fitScore}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AI QC VOICE / CHAT ANALYZER */}
      {tab === 'qc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleRunQc} className="lg:col-span-6 panel p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800">
                Phân tích lịch sử trò chuyện / tin nhắn / Voice cuộc gọi
              </h2>
              <button
                type="button"
                onClick={() => toggleVoice('qc')}
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border transition ${
                  recordingFor === 'qc'
                    ? 'bg-rose-50 border-rose-300 text-rose-700 font-medium'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {recordingFor === 'qc' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {recordingFor === 'qc' ? 'Đang thu âm... Bấm dừng' : 'Thu âm Voice (vi-VN)'}
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vòng tư vấn</label>
              <select
                value={qcInput.roundNumber}
                onChange={(e) => setQcInput({ ...qcInput, roundNumber: Number(e.target.value) })}
                className="input-base py-1.5"
              >
                <option value={1}>Vòng 1: Làm quen</option>
                <option value={2}>Vòng 2: 3 Phân</option>
                <option value={3}>Vòng 3: 7 Chốt</option>
                <option value={4}>Vòng 4: Nhập học</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nội dung cuộc gọi (chuyển từ Voice) hoặc lịch sử chat Zalo/Facebook
              </label>
              <textarea
                rows={6}
                required
                value={qcInput.text}
                onChange={(e) => setQcInput({ ...qcInput, text: e.target.value })}
                className="input-base"
                placeholder="Dán nội dung hội thoại hoặc bấm Thu âm Voice..."
              />
            </div>

            <button type="submit" disabled={qcLoading} className="btn-primary w-full">
              {qcLoading ? 'Đang chấm điểm QC bằng TF-IDF NLP...' : 'Chạy mô hình AI QC dự đoán & gợi ý'}
            </button>

            <div className="text-[11.5px] text-slate-500 bg-slate-50 border border-slate-200 rounded p-3 leading-relaxed">
              <strong>Kiến trúc NLP thực nghiệm:</strong> Bản web online chạy trực tiếp mô hình <strong>TF-IDF (Unigram + Bigram) + Cosine Similarity</strong> siêu nhẹ (phản hồi &lt;10ms). Bộ so sánh chuyên sâu <strong>TF-IDF vs Word2Vec vs PhoBERT vs ViSoBERT</strong> trên tập 10.000 dòng 2k9 được đóng gói sẵn trong thư mục <code className="font-mono text-slate-700">ai-nlp/</code>.
            </div>
          </form>

          <div className="lg:col-span-6 space-y-4">
            {!qcResult ? (
              <div className="panel p-10 text-center text-sm text-slate-400">
                Bấm <strong>Chạy mô hình AI QC</strong> để xem điểm QC (0–100), từ khóa TF-IDF phát hiện, độ phủ quy trình 3 Phân – 7 Chốt và gợi ý kịch bản tư vấn.
              </div>
            ) : (
              <div className="panel p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-xs text-slate-500">Vấn đề AI phát hiện</div>
                    <div className="mt-1">
                      <span
                        className={`inline-block text-xs font-semibold px-2.5 py-1 rounded ${
                          QC_LABEL_META[qcResult.qcIssueLabel]?.cls || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {qcResult.qcIssueTitle}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-4 tabular-nums">
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Điểm QC</div>
                      <div className="text-xl font-bold text-dnu-navy">{qcResult.qcScore}/100</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Dự đoán nộp HS</div>
                      <div className="text-xl font-bold text-emerald-700">{qcResult.submitProbability}%</div>
                    </div>
                  </div>
                </div>

                {/* 3 Phan coverage */}
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Độ phủ quy trình &ldquo;3 Phân – 7 Chốt&rdquo;
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      { label: 'Phân 1: Ngành', ok: qcResult.threeAnalysisCoverage?.nganh },
                      { label: 'Phân 2: Điểm Bộ/ĐN', ok: qcResult.threeAnalysisCoverage?.diem },
                      { label: 'Phân 3: Học bổng', ok: qcResult.threeAnalysisCoverage?.hocBong },
                      { label: '7 Chốt: Nộp HS', ok: qcResult.hasCloseAttempt },
                    ].map((it) => (
                      <div
                        key={it.label}
                        className={`px-2.5 py-2 rounded border text-center font-medium ${
                          it.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        {it.ok ? '✓ ' : '○ '}
                        {it.label}
                      </div>
                    ))}
                  </div>
                </div>

                {qcResult.detectedKeywords?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-700 mb-1.5">
                      Từ khóa TF-IDF nổi bật bắt được
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {qcResult.detectedKeywords.map((kw) => (
                        <span key={kw} className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-[#f4f7fb] border border-slate-200 border-l-[3px] border-l-dnu-navy rounded p-3.5 text-[13px] text-slate-700">
                  <div className="text-xs font-semibold text-dnu-navy mb-1">
                    Gợi ý hành động &amp; kịch bản tư vấn tiếp theo
                  </div>
                  {qcResult.recommendation}
                </div>

                {qcResult.missingSteps?.length > 0 && (
                  <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-3">
                    <strong>Ý cần bổ sung trong lượt gọi tới:</strong> {qcResult.missingSteps.join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONFIGURABLE ROUND THRESHOLDS */}
      {tab === 'rounds' && (
        <div className="panel overflow-hidden">
          <div className="px-5 py-3.5 bg-[#f9fafb] border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Sliders className="w-4 h-4 text-dnu-navy" />
              Thang đo &amp; Ngưỡng tỷ lệ chuyển đổi tự chọn theo từng vòng
            </div>
            {!canEditRounds && (
              <span className="text-xs text-slate-400">Chỉ QL Cấp 3 &amp; IT được chỉnh sửa ngưỡng</span>
            )}
          </div>

          {roundMsg && (
            <div className="mx-5 mt-4 px-3.5 py-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              {roundMsg}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {rounds.map((rc, idx) => (
              <div key={rc.id} className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-5">
                  <div className="text-xs font-semibold text-dnu-navy uppercase">Vòng {rc.roundNumber}</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">{rc.name}</div>
                  <p className="text-xs text-slate-500 mt-1">{rc.description}</p>
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Ngưỡng chuyển đổi mục tiêu (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    disabled={!canEditRounds}
                    value={rc.targetConversionPct}
                    onChange={(e) => {
                      const next = [...rounds];
                      next[idx] = { ...rc, targetConversionPct: Number(e.target.value) };
                      setRounds(next);
                    }}
                    className="input-base py-1.5 disabled:bg-slate-100 tabular-nums"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Điểm đạt thang đo (/100)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    disabled={!canEditRounds}
                    value={rc.minPassScore}
                    onChange={(e) => {
                      const next = [...rounds];
                      next[idx] = { ...rc, minPassScore: Number(e.target.value) };
                      setRounds(next);
                    }}
                    className="input-base py-1.5 disabled:bg-slate-100 tabular-nums"
                  />
                </div>

                <div className="lg:col-span-2 flex justify-end">
                  {canEditRounds && (
                    <button
                      type="button"
                      disabled={roundSaving === rc.roundNumber}
                      onClick={() => handleSaveRound(rc)}
                      className="btn-primary text-xs py-2 px-3.5 w-full lg:w-auto"
                    >
                      {roundSaving === rc.roundNumber ? 'Đang lưu...' : 'Lưu ngưỡng'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
