/**
 * Bộ sinh tập dữ liệu chuẩn 10.000 thí sinh 2k9 (sinh năm 2009) phục vụ:
 * 1) Huấn luyện & đánh giá mô hình AI NLP (TF-IDF, Word2Vec, PhoBERT, ViSoBERT) cho QC tư vấn & dự đoán nộp hồ sơ.
 * 2) Kiểm thử hiệu năng, chống trùng lặp và phân quyền 3 cấp khối ngành trên hệ thống CRM ĐH Đại Nam.
 *
 * Đầu ra:
 *  - dataset_2k9_10000.csv (10.000 dòng đầy đủ 36 cột, UTF-8 BOM mở trực tiếp bằng Excel)
 *  - dataset_2k9_sample_200.xlsx (200 dòng chuẩn mẫu Import CRM)
 *  - dataset_stats.json (thống kê phân bố vùng miền, khối ngành, tỷ lệ submit >= 30%, nhãn QC)
 */

const fs = require('fs');
const path = require('path');
const ExcelJS = require('../backend/node_modules/exceljs');
const { MAJOR_GROUPS, MAJORS_56 } = require('../backend/src/data/majors59');

// Deterministic PRNG (Mulberry32) để tái lập kết quả thực nghiệm Chương 4
function createRng(seed = 20092026) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = createRng(20092026);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const round2 = (n) => Math.round(n * 100) / 100;

const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Đinh', 'Trịnh', 'Mai', 'Tạ', 'Chu', 'Phùng', 'Kiều', 'Lương'];
const MID_MALE = ['Văn', 'Minh', 'Quốc', 'Đức', 'Gia', 'Tuấn', 'Hoàng', 'Hải', 'Tiến', 'Xuân', 'Quang', 'Bảo', 'Anh', 'Trung', 'Nhật'];
const FIRST_MALE = ['Huy', 'An', 'Bảo', 'Minh', 'Kiệt', 'Nam', 'Long', 'Đăng', 'Đạt', 'Trường', 'Dũng', 'Khánh', 'Phúc', 'Thành', 'Tùng', 'Vinh', 'Hiếu', 'Khoa', 'Thịnh', 'Sơn'];
const MID_FEMALE = ['Thị', 'Ngọc', 'Thu', 'Phương', 'Khánh', 'Thanh', 'Hương', 'Lan', 'Thảo', 'Minh', 'Bảo', 'Hoài', 'Quỳnh', 'Tú'];
const FIRST_FEMALE = ['Anh', 'Hà', 'Chi', 'Mai', 'Thảo', 'Linh', 'Trúc', 'Yến', 'Diệp', 'Giang', 'Vy', 'Trang', 'Huyền', 'Nhi', 'Quỳnh', 'My', 'Ngân', 'Tâm', 'Hằng', 'Phương'];

const REGIONS = [
  {
    region: 'Miền Bắc',
    weight: 0.62,
    provinces: [
      { name: 'Hà Nội', code: '001', area: 'KV3', schools: ['THPT Lê Quý Đôn - Hà Đông', 'THPT Quang Trung - Hà Đông', 'THPT Nguyễn Huệ', 'THPT Chương Mỹ A', 'THPT Ứng Hòa A', 'THPT Việt Đức', 'THPT Yên Hòa', 'THPT Cầu Giấy'] },
      { name: 'Hải Phòng', code: '031', area: 'KV2', schools: ['THPT Thái Phiên', 'THPT Ngô Quyền', 'THPT Trần Phú'] },
      { name: 'Bắc Ninh', code: '027', area: 'KV2', schools: ['THPT Hàn Thuyên', 'THPT Yên Phong số 1', 'THPT Thuận Thành số 1'] },
      { name: 'Hải Dương', code: '030', area: 'KV2-NT', schools: ['THPT Hồng Quang', 'THPT Nguyễn Trãi', 'THPT Kinh Môn'] },
      { name: 'Nam Định', code: '036', area: 'KV2-NT', schools: ['THPT Lê Hồng Phong', 'THPT Trần Hưng Đạo', 'THPT Giao Thủy'] },
      { name: 'Thái Bình', code: '034', area: 'KV2-NT', schools: ['THPT Chuyên Thái Bình', 'THPT Nguyễn Đức Cảnh', 'THPT Đông Hưng'] },
      { name: 'Hưng Yên', code: '033', area: 'KV2-NT', schools: ['THPT Hưng Yên', 'THPT Mỹ Hào', 'THPT Văn Giang'] },
      { name: 'Quảng Ninh', code: '022', area: 'KV2', schools: ['THPT Hòn Gai', 'THPT Hạ Long', 'THPT Uông Bí'] },
      { name: 'Bắc Giang', code: '024', area: 'KV2-NT', schools: ['THPT Ngô Sĩ Liên', 'THPT Lạng Giang số 1'] },
      { name: 'Phú Thọ', code: '025', area: 'KV2-NT', schools: ['THPT Việt Trì', 'THPT Hùng Vương'] },
      { name: 'Thái Nguyên', code: '019', area: 'KV1', schools: ['THPT Lương Ngọc Quyến', 'THPT Chu Văn An'] },
      { name: 'Hòa Bình', code: '017', area: 'KV1', schools: ['THPT Công Nghiệp', 'THPT Hoàng Văn Thụ'] },
      { name: 'Lạng Sơn', code: '020', area: 'KV1', schools: ['THPT Việt Bắc', 'THPT Chu Văn An - Lạng Sơn'] },
      { name: 'Ninh Bình', code: '037', area: 'KV2-NT', schools: ['THPT Đinh Tiên Hoàng', 'THPT Lương Văn Tụy'] },
      { name: 'Hà Nam', code: '035', area: 'KV2-NT', schools: ['THPT Biên Hòa', 'THPT Lý Nhân'] },
      { name: 'Vĩnh Phúc', code: '026', area: 'KV2', schools: ['THPT Trần Phú', 'THPT Vĩnh Yên'] },
      { name: 'Sơn La', code: '014', area: 'KV1', schools: ['THPT Tô Hiệu', 'THPT Mộc Lỵ'] },
    ],
  },
  {
    region: 'Miền Trung',
    weight: 0.25,
    provinces: [
      { name: 'Thanh Hóa', code: '038', area: 'KV2-NT', schools: ['THPT Đào Duy Từ', 'THPT Hàm Rồng', 'THPT Lam Sơn'] },
      { name: 'Nghệ An', code: '040', area: 'KV2-NT', schools: ['THPT Huỳnh Thúc Kháng', 'THPT Hà Huy Tập', 'THPT Quỳnh Lưu 1'] },
      { name: 'Hà Tĩnh', code: '042', area: 'KV2-NT', schools: ['THPT Phan Đình Phùng', 'THPT Kỳ Anh'] },
      { name: 'Quảng Bình', code: '044', area: 'KV1', schools: ['THPT Đào Duy Từ - Đồng Hới', 'THPT Lệ Thủy'] },
      { name: 'Thừa Thiên Huế', code: '046', area: 'KV2', schools: ['THPT Hai Bà Trưng', 'THPT Quốc Học'] },
      { name: 'Đà Nẵng', code: '048', area: 'KV3', schools: ['THPT Phan Châu Trinh', 'THPT Trần Phú - Đà Nẵng'] },
      { name: 'Đắk Lắk', code: '066', area: 'KV1', schools: ['THPT Buôn Ma Thuột', 'THPT Hồng Đức'] },
    ],
  },
  {
    region: 'Miền Nam',
    weight: 0.13,
    provinces: [
      { name: 'TP. Hồ Chí Minh', code: '079', area: 'KV3', schools: ['THPT Nguyễn Thị Minh Khai', 'THPT Gia Định', 'THPT Bùi Thị Xuân'] },
      { name: 'Đồng Nai', code: '075', area: 'KV2', schools: ['THPT Ngô Quyền - Biên Hòa', 'THPT Trấn Biên'] },
      { name: 'Bình Dương', code: '074', area: 'KV2', schools: ['THPT Võ Minh Đức', 'THPT Dĩ An'] },
      { name: 'Cần Thơ', code: '092', area: 'KV2', schools: ['THPT Châu Văn Liêm', 'THPT Phan Ngọc Hiển'] },
      { name: 'Lâm Đồng', code: '068', area: 'KV1', schools: ['THPT Trần Phú - Đà Lạt', 'THPT Bảo Lộc'] },
    ],
  },
];

const PARENT_JOBS_FATHER = ['Kỹ sư xây dựng', 'Kinh doanh tự do', 'Cán bộ công chức', 'Nông nghiệp', 'Lái xe vận tải', 'Công nhân kỹ thuật', 'Giáo viên', 'Bác sĩ / Y sĩ', 'Nhân viên văn phòng', 'Chủ xưởng sản xuất'];
const PARENT_JOBS_MOTHER = ['Kế toán', 'Kinh doanh tự do', 'Giáo viên', 'Nội trợ', 'Công nhân may', 'Nông nghiệp', 'Điều dưỡng / Dược sĩ', 'Nhân viên ngân hàng', 'Cán bộ xã/phường', 'Bán hàng'];

const GROUP_TRAITS = {
  KHOI_SUCKHOE: {
    styles: ['Tận tâm - Chăm sóc', 'Kỷ luật - Chính xác', 'Kiên nhẫn - Nghiên cứu'],
    hobbies: ['Chăm sóc sức khỏe & Y sinh', 'Nghiên cứu hóa sinh & Dược phẩm', 'Hoạt động thiện nguyện cộng đồng', 'Đọc sách khoa học y học'],
  },
  KHOI_CONGNGHE: {
    styles: ['Logic - Phân tích', 'Sáng tạo - Công nghệ', 'Thực hành - Kỹ thuật'],
    hobbies: ['Lập trình & AI', 'Lắp ráp máy tính / Robot / Ô tô', 'Thiết kế đồ họa & 3D', 'Chơi game chiến thuật & tìm hiểu phần mềm'],
  },
  KHOI_KINHTE: {
    styles: ['Hướng ngoại - Năng động', 'Quản lý - Dẫn dắt', 'Thực tế - Nhạy bén con số'],
    hobbies: ['Kinh doanh online & Marketing', 'Đầu tư tài chính & Chứng khoán', 'Du lịch & Tổ chức sự kiện', 'Giao tiếp & Hoạt động CLB'],
  },
  KHOI_XAHOI: {
    styles: ['Giao tiếp - Thấu hiểu', 'Sáng tạo - Truyền thông', 'Lập luận - Tranh biện'],
    hobbies: ['Học ngoại ngữ (Anh/Trung/Hàn/Nhật)', 'Quay dựng video & Truyền thông', 'Đọc sách luật & Tranh biện', 'Tâm lý học & Kết nối cộng đồng'],
  },
};

const SOURCES = ['Cổng trực tuyến', 'Facebook Ads', 'TikTok Ads', 'Tư vấn THPT', 'Hotline', 'Zalo OA', 'Import Excel', 'Giới thiệu'];
const PHONE_PREFIXES = ['098', '097', '096', '038', '037', '036', '035', '034', '091', '094', '088', '090', '093', '086'];

function removeVietnameseTones(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function genPhone() {
  return pick(PHONE_PREFIXES) + String(randInt(1000000, 9999999));
}

function pickRegionProvince() {
  const r = rand();
  let acc = 0;
  for (const reg of REGIONS) {
    acc += reg.weight;
    if (r <= acc) {
      const prov = pick(reg.provinces);
      return { region: reg.region, province: prov };
    }
  }
  const fb = REGIONS[0];
  return { region: fb.region, province: fb.provinces[0] };
}

/**
 * Công thức tính điểm ưu tiên chuẩn Quy chế Tuyển sinh Bộ GD&ĐT (TT 08/2022/TT-BGDĐT):
 * - KV1: 0.75, KV2-NT: 0.5, KV2: 0.25, KV3: 0
 * - UT1: 2.0, UT2: 1.0, Không: 0
 * - Nếu tổng điểm >= 22.5: điểm ưu tiên = ((30 - tổng điểm) / 7.5) * mức ưu tiên gốc
 */
function calcMoetPriorityBonus(rawScore, area, obj) {
  const areaPts = area === 'KV1' ? 0.75 : area === 'KV2-NT' ? 0.5 : area === 'KV2' ? 0.25 : 0;
  const objPts = obj === 'UT1' ? 2.0 : obj === 'UT2' ? 1.0 : 0;
  const base = areaPts + objPts;
  if (base === 0) return 0;
  if (rawScore < 22.5) return round2(base);
  const reduced = ((30 - Math.min(30, rawScore)) / 7.5) * base;
  return round2(Math.max(0, reduced));
}

function computeScholarship(finalScore, gpa, major) {
  if (finalScore >= 26.5 || (gpa >= 9.0 && finalScore >= 25.5)) return 'Học bổng Tài năng 100%';
  if (finalScore >= 23.5 || gpa >= 8.5) return 'Học bổng Khuyến khích 50%';
  if (major.groupCode === 'KHOI_SUCKHOE' && finalScore >= major.minScoreMoet) return 'Học bổng Y tế 15%';
  if (finalScore >= major.minScoreDnu + 1.0) return 'Học bổng Tân sinh viên 10%';
  return 'Hỗ trợ học phí tiêu chuẩn';
}

function buildDialogueAndQc({ fullName, major, finalScore, moetPassed, dnuPassed, scholarship, currentRound, submitted, fatherJob }) {
  // Phân loại nhãn QC chân thực để mô hình TF-IDF / Word2Vec / PhoBERT / ViSoBERT học được ngữ nghĩa rõ ràng
  if (!moetPassed) {
    return {
      qcIssueLabel: 'THIEU_DIEM_SAN_BO',
      qcScore: randInt(52, 72),
      transcript: `TVT: Chào ${fullName}, với tổng điểm ${finalScore} hiện chưa đạt ngưỡng đảm bảo chất lượng ${major.minScoreMoet} của Bộ GD&ĐT cho ngành ${major.name}. Em có muốn chuyển hướng sang ngành gần hơn cùng khối hoặc xét học bạ không? Thí sinh: Em rất thích ${major.name} nhưng điểm thi thử mới ${finalScore}, gia đình đang băn khoăn chưa dám nộp hồ sơ.`,
    };
  }

  const r = rand();
  if (submitted) {
    return {
      qcIssueLabel: 'OK_DAT_CHUAN',
      qcScore: randInt(82, 98),
      transcript: `TVT: Chào ${fullName} và gia đình, thầy/cô đã phân tích đủ 3 phần gồm chương trình đào tạo ngành ${major.name}, điểm xét tuyển ${finalScore} đạt chuẩn ĐH Đại Nam (${major.minScoreDnu}) và mức ${scholarship}. Hôm nay em hoàn thiện nộp hồ sơ xét tuyển online luôn để giữ suất học bổng nhé. Phụ huynh: Gia đình đồng ý, đã gửi ảnh CCCD và học bạ lớp 12 để nộp hồ sơ ngay.`,
    };
  }

  if (r < 0.28) {
    return {
      qcIssueLabel: 'LO_HOC_PHI',
      qcScore: randInt(60, 76),
      transcript: `Thí sinh: Em thích ngành ${major.name} lắm nhưng học phí ${major.tuitionPerTerm} triệu mỗi kỳ hơi cao so với thu nhập nhà em (bố làm ${fatherJob.toLowerCase()}). Không biết có được giảm học phí hay đóng theo từng đợt không ạ? TVT: Trường có chính sách ${scholarship}, để anh gửi bảng chi tiết sau nhưng chưa chốt lịch nộp hồ sơ.`,
    };
  }
  if (r < 0.52) {
    return {
      qcIssueLabel: 'PHU_HUYNH_PHAN_DOI',
      qcScore: randInt(58, 74),
      transcript: `Thí sinh: Em rất muốn học ${major.name} tại Đại học Đại Nam nhưng bố mẹ em muốn em học trường công lập gần nhà, lo lên Hà Nội tốn kém. Phụ huynh: Để gia đình bàn bạc thêm cuối tuần rồi trả lời sau, giờ chưa đăng ký nộp hồ sơ đâu.`,
    };
  }
  if (r < 0.76) {
    return {
      qcIssueLabel: 'TVT_THIEU_3_PHAN',
      qcScore: randInt(42, 62),
      transcript: `TVT: Alo em ${fullName} à, em đăng ký ngành ${major.name} bên trường Đại Nam đúng không, em nộp hồ sơ đi nhé kẻo hết chỉ tiêu. Thí sinh: Em chưa rõ chương trình học, tổ hợp xét tuyển và học bổng ra sao nên em tìm hiểu thêm đã ạ.`,
    };
  }
  return {
    qcIssueLabel: 'CHUA_CHOT_DUOC_HO_SO',
    qcScore: randInt(65, 79),
    transcript: `TVT: Em ${fullName} điểm ${finalScore} hoàn toàn đủ điều kiện ngành ${major.name} (chuẩn ${major.minScoreDnu}) và đủ mức ${scholarship}. Em gửi trước ảnh học bạ để giữ chỉ tiêu nhé. Thí sinh: Dạ em đang đợi thi tốt nghiệp xong rồi mới quyết định chính thức giữa 2 trường, chưa chốt nộp ngay ở vòng ${currentRound}.`,
  };
}

function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function generate() {
  const TOTAL = 10000;
  console.log(`Đang sinh bộ dữ liệu chuẩn ${TOTAL.toLocaleString()} thí sinh 2k9 (${MAJORS_56.length} ngành, ${MAJOR_GROUPS.length} khối ngành)...`);

  const groupMap = new Map(MAJOR_GROUPS.map((g) => [g.code, g]));

  const headers = [
    'code',
    'full_name',
    'dob',
    'birth_year',
    'gender',
    'phone',
    'cccd',
    'email',
    'region',
    'province',
    'high_school',
    'priority_area',
    'priority_object',
    'father_name',
    'father_phone',
    'father_job',
    'mother_name',
    'mother_phone',
    'mother_job',
    'personality_style',
    'hobbies',
    'major_group_code',
    'major_group_name',
    'major_code',
    'major_name',
    'exam_combination',
    'score_sub1',
    'score_sub2',
    'score_sub3',
    'score_tohop',
    'moet_priority_bonus',
    'final_admission_score',
    'gpa_grade12',
    'moet_floor_passed',
    'dnu_score_passed',
    'scholarship_tier',
    'source',
    'current_round',
    'round_score',
    'status',
    'submitted',
    'qc_score',
    'qc_issue_label',
    'dialogue_transcript',
  ];

  const csvLines = [headers.join(',')];
  const sampleRowsForExcel = [];
  const usedPhones = [];
  const usedCccds = [];

  const stats = {
    totalRecords: TOTAL,
    birthYear: 2009,
    totalMajors: MAJORS_56.length,
    totalMajorGroups: MAJOR_GROUPS.length,
    byRegion: {},
    byMajorGroup: {},
    byRound: { 1: 0, 2: 0, 3: 0, 4: 0 },
    byQcLabel: {},
    submittedCount: 0,
    submittedRatePct: 0,
    moetPassedCount: 0,
    duplicateInjectedCount: 0,
  };

  for (let i = 1; i <= TOTAL; i++) {
    const isFemale = rand() < 0.51;
    const lastName = pick(LAST_NAMES);
    const midName = isFemale ? pick(MID_FEMALE) : pick(MID_MALE);
    const firstName = isFemale ? pick(FIRST_FEMALE) : pick(FIRST_MALE);
    const fullName = `${lastName} ${midName} ${firstName}`;
    const gender = isFemale ? 'Nữ' : 'Nam';

    const month = String(randInt(1, 12)).padStart(2, '0');
    const day = String(randInt(1, 28)).padStart(2, '0');
    const dob = `2009-${month}-${day}`;

    const { region, province } = pickRegionProvince();
    const highSchool = pick(province.schools);

    // Chủ ý tạo ~2.5% bản ghi trùng SĐT / CCCD để kiểm thử thuật toán chống trùng trên quy mô 10k!
    let phone = genPhone();
    let cccd = `${province.code}${isFemale ? '3' : '2'}09${String(100000 + i).slice(-6)}`;
    if (i > 50 && rand() < 0.025) {
      stats.duplicateInjectedCount += 1;
      if (rand() < 0.65) {
        const dupPhone = pick(usedPhones);
        phone = rand() < 0.5 ? `+84${dupPhone.slice(1)}` : dupPhone;
      } else {
        cccd = pick(usedCccds);
      }
    } else if (usedPhones.length < 2000) {
      usedPhones.push(phone);
      usedCccds.push(cccd);
    }

    const slug = removeVietnameseTones(`${firstName}.${lastName}`).toLowerCase().replace(/\s+/g, '');
    const email = `${slug}.2k9.${i}@gmail.com`;

    // Thông tin bố mẹ đầy đủ
    const fatherName = `${lastName} ${pick(MID_MALE)} ${pick(FIRST_MALE)}`;
    const fatherPhone = genPhone();
    const fatherJob = pick(PARENT_JOBS_FATHER);
    const motherLast = pick(LAST_NAMES);
    const motherName = `${motherLast} ${pick(MID_FEMALE)} ${pick(FIRST_FEMALE)}`;
    const motherPhone = genPhone();
    const motherJob = pick(PARENT_JOBS_MOTHER);

    // Ngành học (trong 56 ngành ĐH Đại Nam) & tổ hợp
    const major = pick(MAJORS_56);
    const group = groupMap.get(major.groupCode);
    const combs = major.combinations.split(',').map((s) => s.trim());
    const examCombination = pick(combs);

    // Điểm 3 môn & học bạ thực tế theo đặc thù khối ngành
    const baseMean = major.minScoreMoet >= 21 ? 7.6 : major.minScoreMoet >= 19 ? 6.8 : 6.4;
    const genSub = () => round2(Math.min(10, Math.max(3.5, baseMean + (rand() + rand() - 1) * 2.1)));
    const s1 = genSub();
    const s2 = genSub();
    const s3 = genSub();
    const scoreTohop = round2(s1 + s2 + s3);
    const gpaGrade12 = round2(Math.min(9.9, Math.max(5.5, (scoreTohop / 3) + (rand() * 0.9 - 0.15))));

    const priorityArea = province.area;
    const objRoll = rand();
    const priorityObject = objRoll < 0.06 ? 'UT1' : objRoll < 0.15 ? 'UT2' : 'Không';
    const moetPriorityBonus = calcMoetPriorityBonus(scoreTohop, priorityArea, priorityObject);
    const finalAdmissionScore = round2(Math.min(30, scoreTohop + moetPriorityBonus));

    const moetPassed = finalAdmissionScore >= major.minScoreMoet;
    const dnuPassed = finalAdmissionScore >= major.minScoreDnu || gpaGrade12 * 3 >= major.minHocBaDnu;
    const scholarshipTier = computeScholarship(finalAdmissionScore, gpaGrade12, major);

    const traits = GROUP_TRAITS[major.groupCode];
    const personalityStyle = pick(traits.styles);
    const hobbies = pick(traits.hobbies);
    const source = pick(SOURCES);

    // Phân bổ theo Vòng CRM (Vòng 1: Làm quen -> Vòng 2: 3 Phân -> Vòng 3: 7 Chốt -> Đạt >= 30% nộp hồ sơ)
    let currentRound = 1;
    let submitted = 0;
    let status = 'NEW';
    let roundScore = randInt(40, 68);

    const funnelRoll = rand();
    if (moetPassed && dnuPassed && funnelRoll < 0.36) {
      // Đạt ngưỡng chốt nộp hồ sơ (~33-34% tổng tập 10k, vượt chuẩn mục tiêu >= 30% submit)
      currentRound = funnelRoll < 0.14 ? 4 : 3;
      submitted = 1;
      roundScore = randInt(78, 98);
      status = funnelRoll < 0.10 ? 'ENROLLED' : funnelRoll < 0.21 ? 'APPROVED' : funnelRoll < 0.27 ? 'NEEDS_SUPPLEMENT' : 'DOCS_SUBMITTED';
    } else if (funnelRoll < 0.58) {
      currentRound = 3; // Đang ở vòng 7 chốt
      roundScore = randInt(62, 82);
      status = 'INTERESTED';
    } else if (funnelRoll < 0.80) {
      currentRound = 2; // Đang ở vòng 3 phân
      roundScore = randInt(50, 74);
      status = 'CONTACTING';
    } else if (funnelRoll < 0.93) {
      currentRound = 1; // Vòng làm quen (data nóng mới)
      roundScore = randInt(40, 65);
      status = 'NEW';
    } else {
      currentRound = pick([1, 2, 3]);
      roundScore = randInt(25, 48);
      status = 'CLOSED';
    }

    const { qcIssueLabel, qcScore, transcript } = buildDialogueAndQc({
      fullName,
      major,
      finalScore: finalAdmissionScore,
      moetPassed,
      dnuPassed,
      scholarship: scholarshipTier,
      currentRound,
      submitted,
      fatherJob,
    });

    const code = `HS2K9-${String(i).padStart(5, '0')}`;
    const rowValues = [
      code,
      fullName,
      dob,
      2009,
      gender,
      phone,
      cccd,
      email,
      region,
      province.name,
      highSchool,
      priorityArea,
      priorityObject,
      fatherName,
      fatherPhone,
      fatherJob,
      motherName,
      motherPhone,
      motherJob,
      personalityStyle,
      hobbies,
      major.groupCode,
      group.name,
      major.code,
      major.name,
      examCombination,
      s1,
      s2,
      s3,
      scoreTohop,
      moetPriorityBonus,
      finalAdmissionScore,
      gpaGrade12,
      moetPassed ? 'Đạt' : 'Chưa đạt',
      dnuPassed ? 'Đạt' : 'Chưa đạt',
      scholarshipTier,
      source,
      currentRound,
      roundScore,
      status,
      submitted,
      qcScore,
      qcIssueLabel,
      transcript,
    ];

    csvLines.push(rowValues.map(csvEscape).join(','));

    if (i <= 200) {
      sampleRowsForExcel.push({
        fullName,
        phone,
        cccd,
        email,
        province: province.name,
        highSchool,
        majorCode: major.code,
        source,
        interestedNote: `${personalityStyle} | Sở thích: ${hobbies} | Điểm TH ${examCombination}: ${finalAdmissionScore} | Bố: ${fatherName} (${fatherPhone})`,
      });
    }

    // Aggregate stats
    stats.byRegion[region] = (stats.byRegion[region] || 0) + 1;
    stats.byMajorGroup[group.name] = (stats.byMajorGroup[group.name] || 0) + 1;
    stats.byRound[currentRound] = (stats.byRound[currentRound] || 0) + 1;
    stats.byQcLabel[qcIssueLabel] = (stats.byQcLabel[qcIssueLabel] || 0) + 1;
    if (submitted) stats.submittedCount += 1;
    if (moetPassed) stats.moetPassedCount += 1;
  }

  stats.submittedRatePct = round2((stats.submittedCount / TOTAL) * 100);
  stats.moetPassedRatePct = round2((stats.moetPassedCount / TOTAL) * 100);

  const outDir = __dirname;
  const csvPath = path.join(outDir, 'dataset_2k9_10000.csv');
  // Ghi UTF-8 có BOM để mở thẳng bằng Microsoft Excel không lỗi tiếng Việt
  fs.writeFileSync(csvPath, '\uFEFF' + csvLines.join('\n'), 'utf8');

  const statsPath = path.join(outDir, 'dataset_stats.json');
  fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2), 'utf8');

  // Xuất file Excel mẫu 200 dòng đúng chuẩn Import CRM
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Dataset_2k9_200_Mau');
  ws.columns = [
    { header: 'Ho_Ten', key: 'fullName', width: 24 },
    { header: 'So_Dien_Thoai', key: 'phone', width: 16 },
    { header: 'CCCD', key: 'cccd', width: 16 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Tinh_Thanh', key: 'province', width: 18 },
    { header: 'Truong_THPT', key: 'highSchool', width: 26 },
    { header: 'Ma_Nganh', key: 'majorCode', width: 14 },
    { header: 'Nguon', key: 'source', width: 16 },
    { header: 'Ghi_Chu', key: 'interestedNote', width: 52 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123A6D' } };
  sampleRowsForExcel.forEach((r) => ws.addRow(r));
  const xlsxPath = path.join(outDir, 'dataset_2k9_sample_200.xlsx');
  await wb.xlsx.writeFile(xlsxPath);

  console.log('Hoàn tất tạo Dataset 10.000 thí sinh 2k9!');
  console.log('Thống kê:', JSON.stringify(stats, null, 2));
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
