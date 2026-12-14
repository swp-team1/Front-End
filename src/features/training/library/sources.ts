/**
 * Tài liệu tham khảo của danh mục bài tập tĩnh. Đây là nguồn để đọc thêm và đối chiếu, KHÔNG phải
 * ý kiến đã được huấn luyện viên của trung tâm duyệt. Bài nghiên cứu ghi theo tác giả đầu và năm,
 * đường dẫn tới PubMed hoặc trang gốc.
 */
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
const openstax = (page: string) =>
  `https://openstax.org/books/anatomy-and-physiology-2e/pages/${page}`;

export const SOURCES = {
  // Giải phẫu: chức năng của từng nhóm cơ.
  osBack: {
    label: 'OpenStax Giải phẫu và Sinh lý 2e, mục 11.3 (cơ lưng)',
    url: openstax('11-3-axial-muscles-of-the-head-neck-and-back'),
  },
  osAbs: {
    label: 'OpenStax Giải phẫu và Sinh lý 2e, mục 11.4 (cơ thành bụng)',
    url: openstax('11-4-axial-muscles-of-the-abdominal-wall-and-thorax'),
  },
  osUpper: {
    label: 'OpenStax Giải phẫu và Sinh lý 2e, mục 11.5 (cơ đai vai và chi trên)',
    url: openstax('11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'),
  },
  osLower: {
    label: 'OpenStax Giải phẫu và Sinh lý 2e, mục 11.6 (cơ đai chậu và chi dưới)',
    url: openstax('11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs'),
  },

  // Số hiệp, số lần, thời gian nghỉ.
  acsm2026: {
    label: 'ACSM 2026 (Currier và cộng sự), khuyến nghị kê đơn tập kháng lực',
    url: pubmed(41843416),
  },
  acsm2011: {
    label: 'ACSM 2011 (Garber và cộng sự), lượng và chất lượng vận động',
    url: pubmed(21694556),
  },

  // Thân trên.
  noteboom2024: { label: 'Noteboom 2024, tải khớp vai khi đẩy ngực', url: pubmed(38974522) },
  rodriguezRidao2020: {
    label: 'Rodríguez-Ridao 2020, năm độ dốc ghế đẩy ngực',
    url: pubmed(33049982),
  },
  trebs2010: { label: 'Trebs 2010, đẩy ngực ở nhiều góc ghế', url: pubmed(20512064) },
  mckenzie2022: { label: 'McKenzie 2022, dips trên ghế, xà kép và vòng', url: pubmed(36293792) },
  dickie2017: { label: 'Dickie 2017, hoạt động cơ khi hít xà', url: pubmed(28011412) },
  coratella2020: { label: 'Coratella 2020, dang tạ ngang và nâng tạ trước', url: pubmed(32824894) },
  coratella2023: { label: 'Coratella 2023, kiểu cầm khi cuốn tay trước', url: pubmed(36976950) },
  mcgill2009: { label: 'McGill 2009, cơ thân khi xách và mang vật nặng', url: pubmed(19528856) },

  // Thân dưới.
  martinFuentes2020: {
    label: 'Martín-Fuentes 2020, tổng quan EMG deadlift',
    url: pubmed(32107499),
  },
  collings2026: {
    label: 'Collings 2026, lực cơ khép đùi trong các bài tập',
    url: pubmed(41931009),
  },
  kubo2019: { label: 'Kubo 2019, độ sâu squat và thể tích cơ', url: pubmed(31230110) },
  coratella2021: { label: 'Coratella 2021, các biến thể squat', url: pubmed(33477561) },
  mccaw1999: { label: 'McCaw 1999, độ rộng chân khi squat', url: pubmed(10188748) },
  pereira2010: { label: 'Pereira 2010, xoay ngoài hông khi squat', url: pubmed(20651607) },
  coratella2022: { label: 'Coratella 2022, các kiểu gập hông với tạ đòn', url: pubmed(35162922) },
  contreras2015: { label: 'Contreras 2015, hip thrust so với back squat', url: pubmed(26214739) },
  brazil2021: { label: 'Brazil 2021, cơ sinh học của hip thrust', url: pubmed(33780488) },
  neto2019: { label: 'Neto 2019, tổng quan hệ thống về hip thrust', url: pubmed(31191088) },
  neto2020: { label: 'Neto 2020, tổng quan hoạt động cơ mông', url: pubmed(32132843) },
  farrokhi2008: { label: 'Farrokhi 2008, tư thế thân khi bước chùng', url: pubmed(18591759) },
  simenz2012: { label: 'Simenz 2012, các biến thể bước lên bục', url: pubmed(22237139) },
  kinoshita2023: { label: 'Kinoshita 2023, nhón bắp chân đứng và ngồi', url: pubmed(38156065) },
  vanGelder2015: { label: 'Van Gelder 2015, EMG khi vung tạ ấm', url: pubmed(26618061) },

  // Thân giữa.
  escamilla2010: { label: 'Escamilla 2010, cơ thân trong bài bụng', url: pubmed(20436242) },
  escamilla2016: { label: 'Escamilla 2016, bài nằm sấp, ngửa và nghiêng', url: pubmed(27302152) },
  ekstrom2007: { label: 'Ekstrom 2007, cơ thân và hông trong 9 bài tập', url: pubmed(18560185) },
  youdas2014: { label: 'Youdas 2014, các biến thể giữ thân nghiêng', url: pubmed(25177418) },
  cugliari2017: { label: 'Cugliari 2017, bài thân giữa với dây treo', url: pubmed(28469744) },

  // Chạy bộ.
  hamner2010: { label: 'Hamner 2010, vai trò từng cơ khi chạy', url: pubmed(20691972) },
  heiderscheit2011: { label: 'Heiderscheit 2011, tần số bước khi chạy', url: pubmed(20581720) },
  frandsen2025: {
    label: 'Frandsen 2025, buổi chạy dài đột ngột và chấn thương',
    url: pubmed(40623829),
  },
  vanHooren2018: { label: 'Van Hooren 2018, giai đoạn hồi sau tập', url: pubmed(29663142) },
  cdcIntensity: {
    label: 'CDC, đo cường độ vận động (thử nói chuyện)',
    url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html',
  },
  nhsWarmUp: {
    label: 'NHS, khởi động trước khi tập',
    url: 'https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/',
  },

  // Đạp xe.
  raasch1997: { label: 'Raasch 1997, phối hợp cơ khi đạp xe', url: pubmed(9165393) },
  bini2011: { label: 'Bini 2011, độ cao yên và rủi ro chấn thương gối', url: pubmed(21615188) },
  bini2022: { label: 'Bini 2022, tổng quan cách chỉnh độ cao yên', url: pubmed(34706617) },
} as const satisfies Record<string, { label: string; url: string }>;

export type SourceId = keyof typeof SOURCES;

/** Nguồn cho ghi chú "số hiệp, số lần, thời gian nghỉ chỉ là gợi ý". */
export const SUGGESTION_SOURCES: SourceId[] = ['acsm2026', 'acsm2011'];
