/**
 * Engine AI NLP & Bot Agent Tư vấn Tuyển sinh ĐH Đại Nam (Production nhẹ cho Render Free 512MB):
 * 1) Tiền xử lý tiếng Việt + Vector hóa TF-IDF (Unigram & Bigram) + Cosine Similarity
 * 2) AI QC Tư vấn: Chấm điểm chất lượng hội thoại / tin nhắn / voice transcript, phát hiện vấn đề,
 *    đánh giá độ phủ quy trình "3 Phân - 7 Chốt", dự đoán xác suất nộp hồ sơ và gợi ý kịch bản tư vấn.
 * 3) Đối chiếu quy chế Bộ GD&ĐT (TT 08/2022/TT-BGDĐT) + điểm ĐH Đại Nam + mức học bổng.
 * 4) Bot AI Agent: Gợi ý top ngành trong 59 ngành theo tính cách, sở thích, điểm số & vòng tư vấn.
 */

const STOPWORDS = new Set([
  'và', 'của', 'là', 'có', 'cho', 'với', 'được', 'trong', 'các', 'một', 'những',
  'này', 'đó', 'thì', 'mà', 'ở', 'tại', 'từ', 'về', 'như', 'khi', 'nên', 'để',
  'rất', 'cũng', 'đã', 'đang', 'sẽ', 'nhé', 'ạ', 'ơi', 'à', 'nhỉ', 'em', 'anh',
  'chị', 'thầy', 'cô', 'mình', 'bạn', 'nhà', 'trường', 'bên',
]);

function normalizeText(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}<>/\\|@#$%^&*+=~`–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeVietnamese(text = '') {
  const clean = normalizeText(text);
  if (!clean) return [];
  const words = clean.split(' ').filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const tokens = [...words];
  // Thêm Bigram tiếng Việt (VD: "học_phí", "nộp_hồ", "bộ_giáo", "học_bổng")
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]}_${words[i + 1]}`);
  }
  return tokens;
}

// Bộ mẫu tham chiếu có trọng số cho 6 nhãn QC (đồng bộ 100% với bộ Dataset 10.000 thí sinh 2k9)
const QC_CLASS_PROFILES = {
  OK_DAT_CHUAN: {
    title: 'Đạt chuẩn QC – Tư vấn đầy đủ',
    docs: [
      'phân tích đủ 3 phần chương trình đào tạo điểm xét tuyển đạt chuẩn đại nam học bổng hoàn thiện nộp hồ sơ online giữ suất đồng ý gửi ảnh cccd học bạ',
      'gia đình đồng thuận phụ huynh đồng ý chốt nguyện vọng gửi hồ sơ xét tuyển trực tuyến xác nhận nhập học đủ điều kiện học bổng',
    ],
    recommendation:
      'Cuộc tư vấn đạt chuẩn quy trình. Nhắc thí sinh hoàn tất tải ảnh CCCD, học bạ lớp 12 và chuyển Bộ phận QC kiểm duyệt hồ sơ.',
  },
  LO_HOC_PHI: {
    title: 'Băn khoăn học phí / tài chính',
    docs: [
      'học phí cao đắt quá không đủ tiền thu nhập gia đình khó khăn giảm học phí miễn giảm đóng theo kỳ đóng từng đợt vay vốn sinh viên chi phí sinh hoạt tốn kém',
      'lo lắng học phí mỗi kỳ hơi cao bố mẹ không đủ điều kiện tài chính chính sách học bổng hỗ trợ trả góp học phí',
    ],
    recommendation:
      'Áp dụng bước Phân tích Tài chính (3 Phân): gửi bảng học phí minh bạch từng kỳ, tính cụ thể mức học bổng thí sinh đủ điều kiện (10%–100%) và nhấn mạnh lộ trình đóng theo kỳ + cơ hội thực tập có lương.',
  },
  PHU_HUYNH_PHAN_DOI: {
    title: 'Phụ huynh băn khoăn / chưa đồng thuận',
    docs: [
      'bố mẹ không đồng ý phụ huynh phản đối muốn học trường công lập gần nhà lo xa nhà hà nội gia đình bàn bạc thêm cuối tuần hỏi ý kiến bố mẹ chưa cho học',
      'phụ huynh lo lắng trường tư thục uy tín việc làm sau ra trường bố mẹ chưa đồng ý đăng ký nộp hồ sơ',
    ],
    recommendation:
      'Chủ động xin gọi trực tiếp cho bố/mẹ (dùng SĐT phụ huynh trên hồ sơ), gửi minh chứng tỷ lệ việc làm, ký túc xá an toàn, cam kết đầu ra và mời phụ huynh tham quan trực tiếp ĐH Đại Nam.',
  },
  THIEU_DIEM_SAN_BO: {
    title: 'Chưa đạt ngưỡng điểm sàn Bộ GD&ĐT',
    docs: [
      'chưa đạt ngưỡng điểm sàn bộ giáo dục thiếu điểm điểm thấp hơn chuẩn y khoa dược học điều dưỡng không đủ điểm sàn chuyển ngành xét học bạ tổ hợp khác',
      'điểm thi thử thấp chưa đủ điều kiện ngưỡng đảm bảo chất lượng đầu vào bộ giáo dục băn khoăn sợ trượt nguyện vọng',
    ],
    recommendation:
      'Tuân thủ nghiêm quy chế Bộ GD&ĐT: KHÔNG cam kết sai quy định với khối Sức khỏe/Luật. Gợi ý phương án xét tổ hợp điểm cao hơn, xét học bạ (nếu đủ học lực theo quy chế) hoặc tư vấn ngành gần cùng khối.',
  },
  TVT_THIEU_3_PHAN: {
    title: 'Cảnh báo QC: TVT bỏ sót bước 3 Phân',
    docs: [
      'alo đăng ký nộp hồ sơ đi kẻo hết chỉ tiêu chưa rõ chương trình học chưa biết tổ hợp xét tuyển chưa rõ học bổng tìm hiểu thêm gọi vội ép nộp chưa giải thích',
      'tvt không giới thiệu ngành học không phân tích điểm chuẩn không nói học bổng chỉ giục nộp hồ sơ thí sinh còn mơ hồ',
    ],
    recommendation:
      'Cảnh báo QC cho TVT: Cuộc gọi còn thiếu nội dung "3 Phân" (Ngành học – Đối chiếu điểm Bộ/Trường – Chính sách học bổng). Cần gọi bổ sung và gửi tài liệu đầy đủ trước khi chốt.',
  },
  CHUA_CHOT_DUOC_HO_SO: {
    title: 'Thí sinh còn phân vân – chưa chốt nộp hồ sơ',
    docs: [
      'đang phân vân giữa hai trường đợi thi tốt nghiệp xong mới quyết định suy nghĩ thêm chưa chốt nộp ngay giữ chỉ tiêu tham khảo thêm nhiều trường khác',
      'đủ điểm đủ điều kiện nhưng thí sinh lưỡng lự chưa gửi ảnh học bạ chưa hoàn thiện đăng ký online vòng 7 chốt',
    ],
    recommendation:
      'Áp dụng kịch bản "7 Chốt": tạo điểm nhấn khác biệt của ĐH Đại Nam (thực hành sớm, học bổng giữ chỗ theo đợt), so sánh trực diện với trường thí sinh đang phân vân và hướng dẫn nộp hồ sơ online trong 3 phút.',
  },
};

// Tính sẵn IDF trên bộ từ vựng tham chiếu
const { IDF_MAP, CLASS_VECTORS } = (() => {
  const allDocs = [];
  const classEntries = Object.entries(QC_CLASS_PROFILES);
  classEntries.forEach(([label, cfg]) => {
    cfg.docs.forEach((doc) => allDocs.push({ label, tokens: tokenizeVietnamese(doc) }));
  });

  const df = new Map();
  allDocs.forEach(({ tokens }) => {
    const uniq = new Set(tokens);
    uniq.forEach((t) => df.set(t, (df.get(t) || 0) + 1));
  });

  const N = allDocs.length;
  const idf = new Map();
  df.forEach((count, term) => {
    idf.set(term, Math.log((N + 1) / (count + 1)) + 1);
  });

  const vectorize = (tokens) => {
    const tf = new Map();
    tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    const vec = new Map();
    let normSq = 0;
    tf.forEach((freq, term) => {
      const w = (1 + Math.log(freq)) * (idf.get(term) || 1.2);
      vec.set(term, w);
      normSq += w * w;
    });
    return { vec, norm: Math.sqrt(normSq) || 1 };
  };

  const classVectors = {};
  classEntries.forEach(([label, cfg]) => {
    const mergedTokens = cfg.docs.flatMap((d) => tokenizeVietnamese(d));
    classVectors[label] = vectorize(mergedTokens);
  });

  return { IDF_MAP: idf, CLASS_VECTORS: classVectors };
})();

function vectorizeQuery(text) {
  const tokens = tokenizeVietnamese(text);
  const tf = new Map();
  tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
  const vec = new Map();
  let normSq = 0;
  tf.forEach((freq, term) => {
    const w = (1 + Math.log(freq)) * (IDF_MAP.get(term) || 1.15);
    vec.set(term, w);
    normSq += w * w;
  });
  return { vec, norm: Math.sqrt(normSq) || 1, tokens };
}

function cosineSim(a, b) {
  let dot = 0;
  const matched = [];
  a.vec.forEach((wA, term) => {
    const wB = b.vec.get(term);
    if (wB) {
      dot += wA * wB;
      matched.push({ term, weight: wA * wB });
    }
  });
  return {
    score: dot / (a.norm * b.norm),
    matched: matched.sort((x, y) => y.weight - x.weight).slice(0, 6).map((m) => m.term.replace(/_/g, ' ')),
  };
}

/**
 * Tính điểm ưu tiên chuẩn Quy chế Tuyển sinh Bộ GD&ĐT (TT 08/2022/TT-BGDĐT)
 */
function calculateMoetPriority(scoreTohop = 0, priorityArea = 'KV3', priorityObject = 'Không') {
  const raw = Number(scoreTohop) || 0;
  const areaMap = { KV1: 0.75, 'KV2-NT': 0.5, KV2: 0.25, KV3: 0 };
  const objMap = { UT1: 2.0, UT2: 1.0, Không: 0 };
  const base = (areaMap[priorityArea] || 0) + (objMap[priorityObject] || 0);
  if (base === 0) return 0;
  if (raw < 22.5) return Math.round(base * 100) / 100;
  const reduced = ((30 - Math.min(30, raw)) / 7.5) * base;
  return Math.round(Math.max(0, reduced) * 100) / 100;
}

/**
 * Đánh giá đủ điều kiện xét tuyển theo Quy định Bộ GD&ĐT + Điểm chuẩn & Học bổng ĐH Đại Nam
 */
function evaluateAdmissionEligibility({ major, scoreTohop, gpaGrade12, priorityArea = 'KV3', priorityObject = 'Không' }) {
  const raw = Number(scoreTohop) || 0;
  const gpa = Number(gpaGrade12) || 0;
  const bonus = calculateMoetPriority(raw, priorityArea, priorityObject);
  const finalScore = Math.round(Math.min(30, raw + bonus) * 100) / 100;
  const hocBa3Mon = Math.round(gpa * 3 * 100) / 100;

  const minMoet = major?.minScoreMoet ?? 15.0;
  const minDnu = major?.minScoreDnu ?? 17.0;
  const minHocBa = major?.minHocBaDnu ?? 18.0;

  const isHealthStrict = major?.group?.code === 'KHOI_SUCKHOE' || minMoet >= 19.0;
  const moetExamPassed = raw > 0 ? finalScore >= minMoet : null;
  const dnuExamPassed = raw > 0 ? finalScore >= minDnu : null;

  // Quy chế Bộ GD&ĐT cho xét học bạ khối Sức khỏe: Y/RHM/Dược yêu cầu học lực Giỏi (>=8.0); Điều dưỡng/KTYH yêu cầu Khá (>=6.5)
  let moetHocBaPassed = null;
  if (gpa > 0) {
    if (minMoet >= 21.0) moetHocBaPassed = gpa >= 8.0 && hocBa3Mon >= minHocBa;
    else if (minMoet >= 19.0) moetHocBaPassed = gpa >= 6.5 && hocBa3Mon >= minHocBa;
    else moetHocBaPassed = hocBa3Mon >= minHocBa;
  }

  let scholarshipTier = 'Hỗ trợ học phí tiêu chuẩn';
  if (finalScore >= 26.5 || (gpa >= 9.0 && finalScore >= 25.0)) scholarshipTier = 'Học bổng Tài năng 100%';
  else if (finalScore >= 23.5 || gpa >= 8.5) scholarshipTier = 'Học bổng Khuyến khích 50%';
  else if (isHealthStrict && (moetExamPassed || moetHocBaPassed)) scholarshipTier = 'Học bổng Y tế 15%';
  else if (finalScore >= minDnu + 1.0 || hocBa3Mon >= minHocBa + 2.0) scholarshipTier = 'Học bổng Tân sinh viên 10%';

  return {
    rawScore: raw,
    priorityBonus: bonus,
    finalScore,
    gpaGrade12: gpa,
    hocBa3Mon,
    minScoreMoet: minMoet,
    minScoreDnu: minDnu,
    minHocBaDnu: minHocBa,
    moetExamPassed,
    dnuExamPassed,
    moetHocBaPassed,
    overallEligible: Boolean(
      (moetExamPassed && dnuExamPassed) || moetHocBaPassed
    ),
    scholarshipTier,
    moetRuleNote:
      minMoet >= 21.0
        ? `Ngành thuộc khối Sức khỏe đặc thù: bắt buộc đạt ngưỡng sàn Bộ GD&ĐT ≥ ${minMoet}đ (thi THPT) hoặc Học lực lớp 12 xếp loại Giỏi (≥ 8.0) khi xét học bạ.`
        : minMoet >= 19.0
        ? `Ngành khối Sức khỏe: ngưỡng sàn Bộ GD&ĐT ≥ ${minMoet}đ (thi THPT) hoặc Học lực lớp 12 từ Khá trở lên (≥ 6.5) khi xét học bạ.`
        : `Tuân thủ quy chế Bộ GD&ĐT: xét tuyển linh hoạt điểm thi THPT (≥ ${minDnu}đ) hoặc học bạ lớp 12 (tổng 3 môn ≥ ${minHocBa}đ).`,
  };
}

/**
 * Phân tích QC tư vấn từ nội dung hội thoại / tin nhắn / voice transcript bằng TF-IDF + Cosine Similarity
 */
function analyzeConsultationQC({ text = '', outcome = '', roundNumber = 1, applicant = null }) {
  const combinedText = `${text || ''} ${outcome || ''}`.trim();
  const qVec = vectorizeQuery(combinedText);
  const norm = normalizeText(combinedText);

  // Chấm điểm tương đồng Cosine trên 6 lớp QC
  const scores = [];
  Object.entries(CLASS_VECTORS).forEach(([label, cVec]) => {
    const sim = cosineSim(qVec, cVec);
    scores.push({ label, score: sim.score, matched: sim.matched });
  });
  scores.sort((a, b) => b.score - a.score);

  // Kiểm tra độ phủ "3 Phân" (Ngành - Điểm Bộ/Trường - Học bổng) & "7 Chốt"
  const covNganh = /(ngành|chương trình|đào tạo|thực hành|việc làm|ra trường|tổ hợp)/.test(norm);
  const covDiem = /(điểm|học bạ|tổ hợp|ngưỡng|bộ giáo dục|điểm sàn|đủ điều kiện|ưu tiên)/.test(norm);
  const covHocBong = /(học bổng|học phí|miễn giảm|tài năng|khuyến khích|hỗ trợ|đóng theo kỳ)/.test(norm);
  const hasCloseAttempt = /(nộp hồ sơ|gửi ảnh|cccd|giữ suất|đăng ký online|đồng ý|chốt|nhập học)/.test(norm);

  let top = scores[0];
  // Nếu transcript quá ngắn và thiếu cả 3 phân -> cảnh báo TVT_THIEU_3_PHAN
  const covCount = [covNganh, covDiem, covHocBong].filter(Boolean).length;
  if (top.score < 0.06) {
    if (covCount === 0 && norm.length < 70) {
      top = { label: 'TVT_THIEU_3_PHAN', score: 0.45, matched: ['nội dung tư vấn quá ngắn'] };
    } else if (hasCloseAttempt && covCount >= 2) {
      top = { label: 'OK_DAT_CHUAN', score: 0.65, matched: ['đã tư vấn và chốt hồ sơ'] };
    } else {
      top = { label: 'CHUA_CHOT_DUOC_HO_SO', score: 0.35, matched: ['chưa chốt nộp hồ sơ'] };
    }
  }

  // Tính điểm QC (0 - 100) và xác suất chốt nộp hồ sơ (submitProbability %)
  let qcScore = 52 + covCount * 11 + (hasCloseAttempt ? 12 : 0) + (norm.length >= 60 ? 5 : 0);
  if (top.label === 'OK_DAT_CHUAN') qcScore = Math.max(qcScore, 84);
  if (top.label === 'TVT_THIEU_3_PHAN') qcScore = Math.min(qcScore, 60);
  qcScore = Math.max(30, Math.min(98, Math.round(qcScore)));

  let submitProb = 28 + roundNumber * 12 + covCount * 7 + (hasCloseAttempt ? 16 : 0);
  if (top.label === 'OK_DAT_CHUAN') submitProb = Math.max(submitProb, 82);
  if (top.label === 'THIEU_DIEM_SAN_BO') submitProb = Math.min(submitProb, 22);
  if (top.label === 'PHU_HUYNH_PHAN_DOI') submitProb = Math.min(submitProb, 38);
  if (top.label === 'LO_HOC_PHI') submitProb = Math.min(submitProb, 48);
  if (applicant?.status && ['DOCS_SUBMITTED', 'APPROVED', 'ENROLLED'].includes(applicant.status)) {
    submitProb = Math.max(submitProb, 92);
  }
  submitProb = Math.max(8, Math.min(98, Math.round(submitProb)));

  const profile = QC_CLASS_PROFILES[top.label] || QC_CLASS_PROFILES.CHUA_CHOT_DUOC_HO_SO;

  const missingSteps = [];
  if (!covNganh) missingSteps.push('Phân tích ngành & cơ hội việc làm');
  if (!covDiem) missingSteps.push('Đối chiếu ngưỡng điểm Bộ GD&ĐT & ĐH Đại Nam');
  if (!covHocBong) missingSteps.push('Tư vấn học bổng & lộ trình học phí');
  if (!hasCloseAttempt && roundNumber >= 3) missingSteps.push('Kêu gọi chốt nộp ảnh hồ sơ online (Vòng 7 Chốt)');

  return {
    qcScore,
    qcIssueLabel: top.label,
    qcIssueTitle: profile.title,
    confidence: Math.round(Math.min(0.97, Math.max(0.48, top.score * 2.1)) * 100),
    submitProbability: submitProb,
    detectedKeywords: top.matched,
    threeAnalysisCoverage: {
      nganh: covNganh,
      diem: covDiem,
      hocBong: covHocBong,
      coveredCount: covCount,
    },
    hasCloseAttempt,
    missingSteps,
    recommendation: profile.recommendation,
    allClassScores: scores.slice(0, 3).map((s) => ({
      label: s.label,
      title: QC_CLASS_PROFILES[s.label]?.title || s.label,
      similarity: Math.round(s.score * 100) / 100,
    })),
    modelUsed: 'TF-IDF (Unigram+Bigram) + Cosine Similarity (Production) · Tương thích nhãn PhoBERT/ViSoBERT',
  };
}

/**
 * Bot AI Agent Tư vấn Chọn ngành (59 ngành) – Đối chiếu Bộ GD&ĐT & ĐH Đại Nam – Dẫn dắt theo Vòng
 */
function runAdvisorBot({
  message = '',
  scoreTohop = 0,
  gpaGrade12 = 0,
  priorityArea = 'KV3',
  priorityObject = 'Không',
  personalityStyle = '',
  hobbies = '',
  currentRound = 1,
  majors = [],
}) {
  const queryText = `${message} ${personalityStyle} ${hobbies}`.trim();
  const qTokens = new Set(tokenizeVietnamese(queryText));
  const rawNorm = normalizeText(queryText);

  // Xếp hạng 59 ngành theo độ khớp ngữ nghĩa (tên ngành, tính cách, sở thích) + điều kiện điểm Bộ GD&ĐT/ĐH Đại Nam
  const genericDomainNoise = new Set([
    'khoa', 'nganh', 'hoc', 'dai', 'nam', 'khoi', 'to', 'hop', 'diem', 'bong',
    'phi', 'chinh', 'sach', 'ho', 'tro', 'sinh', 'vien', 'truong', 'khuyen', 'khich',
    'tai', 'nang', 'tan', 'nhom', 'quan', 'ly', 'va', 'tu', 'van',
  ]);
  const qUsefulTokens = new Set([...qTokens].filter((t) => !genericDomainNoise.has(t)));

  const scoredMajors = majors.map((m) => {
    const nameNorm = normalizeText(m.name);
    const tagsNorm = normalizeText(m.personalityTags || '');
    const bagText = `${m.name} ${m.faculty} ${m.group?.name || ''} ${m.personalityTags || ''} ${m.combinations || ''}`;
    const mTokens = [...new Set(tokenizeVietnamese(bagText))];

    let relevance = 0;
    const matchedTerms = [];

    // 1. Khớp trực tiếp tên ngành trong câu hỏi của thí sinh (ưu tiên rất cao)
    if (rawNorm && nameNorm.length >= 4 && rawNorm.includes(nameNorm)) {
      relevance += 45;
      matchedTerms.push(m.name);
    }

    // 2. Khớp các tag tính cách / từ khóa chuyên ngành
    const tagList = (m.personalityTags || '').split(/[,;/|]+/).map((s) => s.trim()).filter(Boolean);
    for (const tag of tagList) {
      const tNorm = normalizeText(tag);
      if (tNorm.length >= 2 && rawNorm.includes(tNorm)) {
        relevance += 14;
        matchedTerms.push(tag);
      }
    }

    // 3. Khớp n-gram (ưu tiên bigram chuyên ngành) loại trừ từ chung chung
    mTokens.forEach((t) => {
      if (qUsefulTokens.has(t)) {
        relevance += t.includes('_') ? 7.5 : 2.5;
        matchedTerms.push(t.replace(/_/g, ' '));
      }
    });

    const eligibility = evaluateAdmissionEligibility({
      major: m,
      scoreTohop,
      gpaGrade12,
      priorityArea,
      priorityObject,
    });

    // 4. Điểm cộng/trừ theo điều kiện Bộ GD&ĐT & ĐH Đại Nam (không làm chìm ngành thí sinh đích danh hỏi)
    let rawRank = relevance;
    if (scoreTohop > 0 || gpaGrade12 > 0) {
      if (eligibility.overallEligible) rawRank += 8;
      else rawRank -= 4;
    }

    return {
      id: m.id,
      code: m.code,
      name: m.name,
      faculty: m.faculty,
      groupName: m.group?.name || '',
      combinations: m.combinations,
      tuitionPerTerm: m.tuitionPerTerm,
      scholarshipPolicy: m.scholarshipPolicy,
      _rawRank: rawRank,
      _relevance: relevance,
      matchedTerms: [...new Set(matchedTerms)].slice(0, 4),
      eligibility,
    };
  });

  scoredMajors.sort((a, b) => b._rawRank - a._rawRank || b._relevance - a._relevance);
  const maxRank = Math.max(10, scoredMajors[0]?._rawRank || 10);
  const topMajors = scoredMajors.slice(0, 5).map(({ _rawRank, _relevance, ...rest }, idx) => {
    const scaled = Math.round(52 + Math.min(47, (Math.max(0, _rawRank) / maxRank) * 45) - idx * 2);
    return {
      ...rest,
      fitScore: Math.max(35, Math.min(99, scaled)),
    };
  });

  const qc = analyzeConsultationQC({ text: message, roundNumber: currentRound });
  const best = topMajors[0];

  const roundGuides = {
    1: {
      roundName: 'Vòng 1: Làm quen & Khám phá',
      nextStep: 'Khai thác thêm sở thích, điểm dự kiến học bạ/thi thử và trao đổi kỳ vọng của bố mẹ trước khi chuyển sang Vòng 2 (3 Phân).',
    },
    2: {
      roundName: 'Vòng 2: 3 Phân (Ngành – Điểm – Học bổng)',
      nextStep: 'Phân tích đủ 3 ý: lộ trình thực hành ngành học, đối chiếu điểm theo Quy chế Bộ GD&ĐT & ĐH Đại Nam, và mức học bổng phù hợp.',
    },
    3: {
      roundName: 'Vòng 3: 7 Chốt & Nộp hồ sơ (Mục tiêu ≥ 30% Submit)',
      nextStep: 'Giải đáp dứt điểm băn khoăn học phí/phụ huynh và hướng dẫn thí sinh gửi ảnh CCCD + Học bạ online để chốt nộp hồ sơ ngay.',
    },
    4: {
      roundName: 'Vòng 4: Kiểm duyệt & Nhập học',
      nextStep: 'Kiểm tra đủ 5 mục hồ sơ online, chuyển Bộ phận QC duyệt hợp lệ và hướng dẫn thủ tục nhập học.',
    },
  };

  const rGuide = roundGuides[currentRound] || roundGuides[1];

  const lines = [];
  lines.push(`[${rGuide.roundName}] Dựa trên phân tích NLP từ thông tin bạn cung cấp:`);
  if (best) {
    lines.push(
      `• Ngành phù hợp hàng đầu: ${best.code} – ${best.name} (${best.groupName}, tổ hợp: ${best.combinations || 'A00, D01'}).`
    );
    if (scoreTohop > 0 || gpaGrade12 > 0) {
      lines.push(
        `• Đối chiếu Bộ GD&ĐT & ĐH Đại Nam: Tổng điểm xét tuyển (đã cộng ưu tiên ${best.eligibility.priorityBonus}đ theo TT 08/2022/TT-BGDĐT) là ${best.eligibility.finalScore}đ; học bạ TB lớp 12: ${gpaGrade12 || 'chưa nhập'}. Kết luận: ${
          best.eligibility.overallEligible ? 'ĐỦ ĐIỀU KIỆN XÉT TUYỂN' : 'CẦN CÂN NHẮC NGÀNH PHÙ HỢP HƠN HOẶC BỔ SUNG ĐIỂM'
        }.`
      );
      lines.push(`• Dự kiến học bổng: ${best.eligibility.scholarshipTier}.`);
    }
  }
  lines.push(`• Đánh giá QC & Gợi ý xử lý: ${qc.qcIssueTitle} — ${qc.recommendation}`);
  lines.push(`• Hành động vòng hiện tại: ${rGuide.nextStep}`);

  return {
    replyText: lines.join('\n'),
    roundGuidance: rGuide,
    topMajors,
    qcSummary: qc,
    readyToSubmit: Boolean(best?.eligibility?.overallEligible && currentRound >= 3),
  };
}

module.exports = {
  normalizeText,
  tokenizeVietnamese,
  calculateMoetPriority,
  evaluateAdmissionEligibility,
  analyzeConsultationQC,
  runAdvisorBot,
  QC_CLASS_PROFILES,
};
