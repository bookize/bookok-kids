// Mock datasets for Book,ok Adult Book Concierge (/recommend)
// Provides realistic Korean adult book recommendations, TOCs, and library holdings
// so every result state and Kakao Map flow works prior to backend integration.

import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import type {
  LibraryAvailabilityResponse,
  LibraryItem,
  RecommendationRequest,
  RecommendationResponse,
  RecommendedBookItem,
} from "./types";

const WORK_PRESET: RecommendedBookItem[] = [
  {
    rank: 1,
    isbn: "9791165341909",
    title: "일 잘하는 사람은 단순하게 합니다",
    author: "박소연",
    publisher: "더퀘스트",
    coverUrl: "https://image.yes24.com/goods/96674941/XL",
    rating: 4.7,
    pageCount: 280,
    matchScore: 95,
    purposeTag: "실용/문제해결",
    headline: "추상적인 열정론 대신 바로 쓸 수 있는 일의 구조화 기술",
    reason:
      "목차의 「2장. 기획은 머리가 아니라 구조로 하는 것」과 「3장. 협업의 9할은 질문과 요약이다」에서 뻔한 마인드셋을 걷어내고 실무에서 바로 먹히는 의사소통 기준을 다뤄요.",
    reasonType: "llm",
    citedChapter: "2장. 기획은 머리가 아니라 구조로 하는 것",
    tableOfContents: [
      "1장. 일 잘하는 사람들의 한 가지 공통점",
      "2장. 기획은 머리가 아니라 구조로 하는 것",
      "3장. 협업의 9할은 질문과 요약이다",
      "4장. 시간을 버는 우선순위와 거절의 기술",
      "5장. 지치지 않고 성장하는 나만의 일의 기준",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%9D%BC+%EC%9E%98%ED%95%98%EB%8A%94+%EC%82%AC%EB%9E%8C%EC%9D%80+%EB%8B%A8%EC%88%9C%ED%95%98%EA%B2%8C+%ED%95%A9%EB%8B%88%EB%8B%A4",
    ebookUrl:
      "https://www.yes24.com/Product/Search?domain=EBOOK&query=%EC%9D%BC+%EC%9E%98%ED%95%98%EB%8A%94+%EC%82%AC%EB%9E%8C%EC%9D%80+%EB%8B%A8%EC%88%9C%ED%95%98%EA%B2%8C+%ED%95%A9%EB%8B%88%EB%8B%A4",
  },
  {
    rank: 2,
    isbn: "9791191043723",
    title: "거인의 노트",
    author: "김익한",
    publisher: "다산북스",
    coverUrl: "https://image.yes24.com/goods/117761522/XL",
    rating: 4.6,
    pageCount: 312,
    matchScore: 91,
    purposeTag: "실용/문제해결",
    headline: "기록을 통해 생각을 정리하고 실행력을 끌어올리는 사고법",
    reason:
      "목차의 「3장. 생각을 내 것으로 만드는 요약의 힘」에서 단순 메모를 넘어 업무 맥락을 내 자산으로 재구성하는 구체적인 루틴을 제시해요.",
    reasonType: "llm",
    citedChapter: "3장. 생각을 내 것으로 만드는 요약의 힘",
    tableOfContents: [
      "1장. 왜 기록하는 사람만이 성장하는가",
      "2장. 나를 성장시키는 기록의 방법",
      "3장. 생각을 내 것으로 만드는 요약의 힘",
      "4장. 일과 삶을 바꾸는 실행 기록법",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EA%B1%B0%EC%9D%B8%EC%9D%98+%EB%85%B8%ED%8A%B8",
  },
  {
    rank: 3,
    isbn: "9791190030847",
    title: "기브 앤 테이크",
    author: "애덤 그랜트",
    publisher: "생각연구소",
    coverUrl: "https://image.yes24.com/goods/11064415/XL",
    rating: 4.8,
    pageCount: 344,
    matchScore: 88,
    purposeTag: "지적탐구/인문",
    headline: "조직과 관계 속에서 오래 이기는 사람들의 행동 패턴 분석",
    reason:
      "목차의 「4장. 호구가 되지 않고도 성공하는 기버의 전략」은 뻔한 성공담 대신 데이터와 심리 실험으로 관계와 성과의 균형을 짚어줘요.",
    reasonType: "llm",
    citedChapter: "4장. 호구가 되지 않고도 성공하는 기버의 전략",
    tableOfContents: [
      "1장. 성공 사다리의 꼭대기에 서는 사람들",
      "2장. 공작새와 늑대를 가려내는 눈",
      "3장. 관계의 파이를 키우는 네트워크의 비밀",
      "4장. 호구가 되지 않고도 성공하는 기버의 전략",
      "5장. 선한 영향력이 일의 무기가 되는 순간",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EA%B8%B0%EB%B8%8C+%EC%95%A4+%ED%85%8C%EC%9D%B4%ED%81%AC",
  },
];

const BURNOUT_PRESET: RecommendedBookItem[] = [
  {
    rank: 1,
    isbn: "9791191891287",
    title: "메리골드 마음 세탁소",
    author: "윤정은",
    publisher: "북로망스",
    coverUrl: "https://image.yes24.com/goods/117716109/XL",
    rating: 4.7,
    pageCount: 272,
    matchScore: 94,
    purposeTag: "위로/치유",
    headline: "마음의 얼룩을 조용히 씻어내며 숨을 고르게 하는 이야기",
    reason:
      "목차의 「1장. 지친 마음이 잠시 쉬어가는 언덕」에서 애써 해결책을 쥐어주려 하지 않고, 지친 하루를 있는 그대로 어루만지는 따뜻한 서사를 만날 수 있어요.",
    reasonType: "llm",
    citedChapter: "1장. 지친 마음이 잠시 쉬어가는 언덕",
    tableOfContents: [
      "프롤로그. 밤에만 문을 여는 세탁소",
      "1장. 지친 마음이 잠시 쉬어가는 언덕",
      "2장. 잊고 싶었던 기억을 지우는 법",
      "3장. 다시 나로 살아갈 용기",
      "에필로그. 내일의 나에게 건네는 말",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EB%A9%94%EB%A6%AC%EA%B3%A8%EB%93%9C+%EB%A7%88%EC%9D%8C+%EC%84%B8%ED%83%81%EC%86%8C",
  },
  {
    rank: 2,
    isbn: "9788936477196",
    title: "사물의 뒷모습",
    author: "안규철",
    publisher: "현대문학",
    coverUrl: "https://image.yes24.com/goods/97782908/XL",
    rating: 4.8,
    pageCount: 248,
    matchScore: 90,
    purposeTag: "지적탐구/인문",
    headline: "분주한 일상에서 잠시 멈춰 서게 만드는 고요한 사유 에세이",
    reason:
      "목차의 「2부. 멈춰 선 자리에서 보이는 것들」에서 성과와 속도에 매몰된 시선을 부드럽게 늦추며 마음이 숨 쉴 틈을 열어줘요.",
    reasonType: "llm",
    citedChapter: "2부. 멈춰 선 자리에서 보이는 것들",
    tableOfContents: [
      "1부. 사물들의 말",
      "2부. 멈춰 선 자리에서 보이는 것들",
      "3부. 보이지 않는 것을 그리는 법",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%82%AC%EB%AC%BC%EC%9D%98+%EB%92%B7%EB%AA%A8%EC%8A%B5",
  },
  {
    rank: 3,
    isbn: "9791168340770",
    title: "아주 희미한 빛으로도",
    author: "최은영",
    publisher: "문학동네",
    coverUrl: "https://image.yes24.com/goods/120987616/XL",
    rating: 4.8,
    pageCount: 304,
    matchScore: 87,
    purposeTag: "몰입/스토리",
    headline: "조용한 온기로 마음의 결을 단단하게 다독여 주는 소설집",
    reason:
      "목차의 「3편. 몫」과 「5편. 아주 희미한 빛으로도」는 무리하게 힘을 내라고 채근하지 않으면서도 조용히 곁을 지켜주는 위로를 건네줘요.",
    reasonType: "llm",
    citedChapter: "5편. 아주 희미한 빛으로도",
    tableOfContents: [
      "1편. 가장자리의 사람",
      "2편. 파종",
      "3편. 몫",
      "4편. 일 년",
      "5편. 아주 희미한 빛으로도",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%95%84%EC%A3%BC+%ED%9D%AC%EB%AF%B8%ED%95%9C+%EB%B9%9B%EC%9C%BC%EB%A1%9C%EB%8F%84",
  },
];

const LIGHT_FOCUS_PRESET: RecommendedBookItem[] = [
  {
    rank: 1,
    isbn: "9788954682152",
    title: "작별하지 않는다",
    author: "한강",
    publisher: "문학동네",
    coverUrl: "https://image.yes24.com/goods/103495056/XL",
    rating: 4.8,
    pageCount: 328,
    matchScore: 93,
    purposeTag: "몰입/스토리",
    headline: "짧은 호흡의 문장으로도 단숨에 몰입하게 되는 흡입력",
    reason:
      "목차의 「1장. 눈이 내린다」부터 여백이 많은 문체로 구성되어, 집중력이 흩어진 날에도 한 장면씩 따라가며 자연스럽게 몰입할 수 있어요.",
    reasonType: "llm",
    citedChapter: "1장. 눈이 내린다",
    tableOfContents: [
      "1장. 눈이 내린다",
      "2장. 밤의 숲으로",
      "3장. 작은 불꽃",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%9E%91%EB%B3%84%ED%95%98%EC%A7%80+%EC%95%8A%EB%8A%94%EB%8B%A4",
  },
  {
    rank: 2,
    isbn: "9791191056556",
    title: "불편한 편의점",
    author: "김호연",
    publisher: "나무옆의자",
    coverUrl: "https://image.yes24.com/goods/99308021/XL",
    rating: 4.7,
    pageCount: 268,
    matchScore: 90,
    purposeTag: "몰입/스토리",
    headline: "에피소드마다 15분씩 끊어 읽기 좋은 경쾌한 장편 소설",
    reason:
      "목차의 「2장. 제육볶음과 참참참」처럼 짧은 에피소드가 독립적으로 이어져 출퇴근길이나 잠들기 전 가볍게 완독하기 좋아요.",
    reasonType: "llm",
    citedChapter: "2장. 제육볶음과 참참참",
    tableOfContents: [
      "1장. 산해진미 도시락",
      "2장. 제육볶음과 참참참",
      "3장. 정숙씨의 1+1",
      "4장. 껍질 벗긴 밤",
      "5장. 항상 그 자리에",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EB%B6%88%ED%8E%B8%ED%95%9C+%ED%8E%B8%EC%9D%98%EC%A0%90",
  },
  {
    rank: 3,
    isbn: "9791198517425",
    title: "도둑맞은 집중력",
    author: "요한 하리",
    publisher: "어크로스",
    coverUrl: "https://image.yes24.com/goods/118579613/XL",
    rating: 4.7,
    pageCount: 464,
    matchScore: 86,
    purposeTag: "지적탐구/인문",
    headline: "왜 요즘 책이 잘 안 읽히는지 명쾌한 원인과 회복법 제시",
    reason:
      "목차의 「1장. 너무 빠른 속도, 너무 많은 전환」에서 숏폼과 멀티태스킹이 뇌의 집중력을 어떻게 빼앗는지 흥미진진한 르포로 풀어내요.",
    reasonType: "llm",
    citedChapter: "1장. 너무 빠른 속도, 너무 많은 전환",
    tableOfContents: [
      "1장. 너무 빠른 속도, 너무 많은 전환",
      "2장. 몰입의 손상",
      "3장. 독서의 쇠퇴",
      "4장. 주의를 되찾는 법",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EB%8F%84%EB%91%91%EB%A7%9E%EC%9D%80+%EC%A7%91%EC%A4%91%EB%A0%A5",
  },
];

const PARENTING_TOGETHER_PRESET: RecommendedBookItem[] = [
  {
    rank: 1,
    isbn: "9788936434120",
    title: "아몬드",
    author: "손원평",
    publisher: "창비",
    coverUrl: "https://image.yes24.com/goods/37300128/XL",
    rating: 4.8,
    pageCount: 264,
    matchScore: 95,
    purposeTag: "몰입/스토리",
    headline: "어른과 아이가 함께 읽고 감정에 대해 대화하기 가장 좋은 소설",
    reason:
      "목차의 「1부. 감정을 모르는 소년」부터 짧은 챕터로 전개되어 아이와 한 챕터씩 읽고 '너라면 어땠을까?' 대화를 나누기 좋아요.",
    reasonType: "llm",
    citedChapter: "1부. 감정을 모르는 소년",
    tableOfContents: [
      "1부. 감정을 모르는 소년",
      "2부. 곤을 만나다",
      "3부. 두 소년의 우정",
      "4부. 아몬드가 움직이기 시작했다",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%95%84%EB%AA%AC%EB%93%9C",
  },
  {
    rank: 2,
    isbn: "9788949123172",
    title: "긴긴밤",
    author: "루리",
    publisher: "문학동네",
    coverUrl: "https://image.yes24.com/goods/97082756/XL",
    rating: 4.9,
    pageCount: 144,
    matchScore: 92,
    purposeTag: "위로/치유",
    headline: "아이의 눈높이와 어른의 마음을 동시에 울리는 짧은 명작 동화",
    reason:
      "목차의 「마지막 남은 흰바위코뿔소」에서 서로 다른 존재가 연대하며 바다로 나아가는 여정을 144쪽의 부담 없는 분량으로 담아냈어요.",
    reasonType: "llm",
    citedChapter: "마지막 남은 흰바위코뿔소",
    tableOfContents: [
      "프롤로그. 파라다이스 동물원",
      "마지막 남은 흰바위코뿔소",
      "이름 없는 코뿔소와 펭귄",
      "바다를 향한 긴긴밤",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EA%B8%B4%EA%B8%B4%EB%B0%A4",
  },
  {
    rank: 3,
    isbn: "9791188331796",
    title: "어린이라는 세계",
    author: "김소영",
    publisher: "사계절",
    coverUrl: "https://image.yes24.com/goods/95410680/XL",
    rating: 4.9,
    pageCount: 256,
    matchScore: 89,
    purposeTag: "지적탐구/인문",
    headline: "아이를 '함께 책을 읽는 독립된 독자'로 존중하는 시선",
    reason:
      "목차의 「2장. 어린이는 왜 같은 책을 또 읽을까」에서 부모가 아이의 독서 취향을 이해하고 함께 책을 고르는 다정한 기준을 알려줘요.",
    reasonType: "llm",
    citedChapter: "2장. 어린이는 왜 같은 책을 또 읽을까",
    tableOfContents: [
      "1장. 어린이의 자리에 서서",
      "2장. 어린이는 왜 같은 책을 또 읽을까",
      "3장. 다정한 어른과 단단한 어린이",
      "4장. 오늘도 책을 펼치는 세계",
    ].join("\n"),
    buyUrl:
      "https://www.yes24.com/Product/Search?domain=BOOK&query=%EC%96%B4%EB%A6%B0%EC%9D%B4%EB%9D%BC%EB%8A%94+%EC%84%B8%EA%B3%84",
  },
];

function cloneBooks(books: RecommendedBookItem[]): RecommendedBookItem[] {
  return books.map((b) => ({ ...b }));
}

export function getMockRecommendations(
  req: RecommendationRequest,
  requestId = `mock_${Date.now()}`
): RecommendationResponse {
  const c = req.concern;

  if (/자살|자해|죽고\s*싶|삶을\s*끝/.test(c)) {
    return {
      requestId,
      concernApplied: true,
      crisisFlag: true,
      recommendations: [],
    };
  }

  let selected = WORK_PRESET;
  let primaryTag = "실용/문제해결";
  let secondaryTag = "지적탐구/인문";
  let keywords = ["일잘러", "구조화", "실무", "자기계발"];

  if (/번아웃|위로|지쳐|지친|힘들|휴식|우울/.test(c)) {
    selected = BURNOUT_PRESET;
    primaryTag = "위로/치유";
    secondaryTag = "몰입/스토리";
    keywords = ["번아웃", "위로", "휴식", "에세이"];
  } else if (/집중|가볍|짧은|출퇴근|몰입|소설/.test(c)) {
    selected = LIGHT_FOCUS_PRESET;
    primaryTag = "몰입/스토리";
    secondaryTag = "지적탐구/인문";
    keywords = ["집중력", "가벼운 독서", "몰입", "소설"];
  } else if (/아이|아들|딸|자녀|육아|함께/.test(c)) {
    selected = PARENTING_TOGETHER_PRESET;
    primaryTag = "위로/치유";
    secondaryTag = "지적탐구/인문";
    keywords = ["가족 독서", "대화", "성장", "함께 읽기"];
  }

  return {
    requestId,
    concernApplied: true,
    crisisFlag: false,
    analyzedIntent: {
      primaryTag,
      secondaryTag,
      extractedKeywords: keywords,
    },
    recommendations: cloneBooks(selected),
  };
}

export function getMockScenarioResponse(
  scenario: "ready" | "degraded" | "empty" | "crisis",
  concern = "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요"
): RecommendationResponse {
  if (scenario === "crisis") {
    return {
      requestId: "mock_crisis",
      concernApplied: true,
      crisisFlag: true,
      recommendations: [],
    };
  }

  if (scenario === "empty") {
    return {
      requestId: "mock_empty",
      concernApplied: true,
      crisisFlag: false,
      analyzedIntent: {
        primaryTag: "실용/문제해결",
        extractedKeywords: ["세부 조건 일치 도서 없음"],
      },
      recommendations: [],
      relaxSuggestions: [
        { label: "원하는 분량을 '상관없음'으로 넓혀보기", patch: { pageRange: "any" } },
        { label: "선호 카테고리를 '자기계발 · 인문'으로 넓혀보기", patch: { categories: ["self_dev", "humanities"] } },
      ],
    };
  }

  if (scenario === "degraded") {
    const templateBooks = cloneBooks(WORK_PRESET).map((book) => ({
      ...book,
      reasonType: "template" as const,
      reason: `도서 소개 요약: 「${book.citedChapter || "핵심 장"}」 내용을 중심으로 선택하신 연령대와 분야의 최근 인기 대출 도서를 안내해 드려요.`,
    }));

    return {
      requestId: "mock_degraded",
      concernApplied: false,
      crisisFlag: false,
      isNearMatch: true,
      analyzedIntent: {
        primaryTag: "인기 대출 도서",
        extractedKeywords: ["일시적 분석 지연", "연령·분야 기준"],
      },
      recommendations: templateBooks,
      relaxSuggestions: [
        { label: "고민 반영 다시 시도하기", patch: {} },
      ],
    };
  }

  return getMockRecommendations(
    {
      ageGroup: "30s",
      pageRange: "201-350",
      categories: ["humanities", "self_dev"],
      concern,
    },
    "mock_ready"
  );
}

const GANGNAM_MOCK_LIBRARIES: Omit<LibraryItem, "hasBook" | "loanAvailable">[] = [
  {
    libCode: "111030",
    libName: "강남구립논현도서관",
    address: "서울특별시 강남구 학동로43길 17",
    homepage: "https://library.gangnam.go.kr/nhlib",
    tel: "02-3443-7650",
    operatingTime: "09:00 ~ 22:00 (주말 09:00 ~ 17:00)",
    closed: "매주 화요일, 법정공휴일",
    fallbackCoords: { lat: 37.5159, lng: 127.0372 },
  },
  {
    libCode: "111026",
    libName: "강남구립역삼도서관",
    address: "서울특별시 강남구 역삼로7길 16",
    homepage: "https://library.gangnam.go.kr/yslib",
    tel: "02-508-1139",
    operatingTime: "09:00 ~ 18:00",
    closed: "매주 화요일, 법정공휴일",
    fallbackCoords: { lat: 37.4954, lng: 127.0334 },
  },
  {
    libCode: "111033",
    libName: "강남구립도곡정보문화도서관",
    address: "서울특별시 강남구 도곡로18길 57",
    homepage: "https://library.gangnam.go.kr/dglib",
    tel: "02-2176-0780",
    operatingTime: "09:00 ~ 22:00",
    closed: "매월 둘째·넷째 월요일",
    fallbackCoords: { lat: 37.4906, lng: 127.0398 },
  },
  {
    libCode: "111029",
    libName: "강남구립대치도서관",
    address: "서울특별시 강남구 삼성로 212",
    homepage: "https://library.gangnam.go.kr/dclib",
    tel: "02-565-6666",
    operatingTime: "09:00 ~ 18:00",
    closed: "매주 화요일",
    fallbackCoords: { lat: 37.4987, lng: 127.0626 },
  },
  {
    libCode: "111003",
    libName: "서울특별시교육청 개포도서관",
    address: "서울특별시 강남구 선릉로4길 30",
    homepage: "https://gplib.sen.go.kr",
    tel: "02-3460-8200",
    operatingTime: "09:00 ~ 20:00",
    closed: "매월 둘째·넷째 수요일",
    fallbackCoords: { lat: 37.4841, lng: 127.0619 },
  },
];

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function findRegionLabel(regionCode: string): string {
  for (const sido of REGIONS) {
    const subs = SUB_REGIONS[sido.code] || [];
    const hit = subs.find((s) => s.code === regionCode);
    if (hit) {
      const shortSido = sido.name
        .replace("특별시", "")
        .replace("광역시", "")
        .replace("특별자치시", "")
        .replace("특별자치도", "")
        .replace("도", "");
      return `${shortSido} ${hit.name}`;
    }
  }
  return "서울 강남구";
}

export function getMockLibraries(
  isbn: string,
  regionCode = "11230"
): LibraryAvailabilityResponse {
  const baseDate = getYesterdayDateString();
  const isGangnam = !regionCode || regionCode === "11230";

  if (isGangnam) {
    const seed = isbn.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const libraries: LibraryItem[] = GANGNAM_MOCK_LIBRARIES.map((lib, idx) => {
      const mod = (seed + idx) % 4;
      if (mod === 0 || mod === 1) {
        return { ...lib, hasBook: true, loanAvailable: true };
      }
      if (mod === 2) {
        return { ...lib, hasBook: true, loanAvailable: false };
      }
      return { ...lib, hasBook: false, loanAvailable: false };
    });

    return {
      status: "ok",
      baseDate,
      libraries,
    };
  }

  const label = findRegionLabel(regionCode);
  const subName = label.split(" ").pop() || label;
  const regionLibraries: LibraryItem[] = [
    {
      libCode: `${regionCode}01`,
      libName: `${subName} 중앙도서관`,
      address: `${label} 중앙로 100`,
      homepage: `https://search.naver.com/search.naver?query=${encodeURIComponent(
        `${subName} 중앙도서관`
      )}`,
      operatingTime: "09:00 ~ 21:00",
      closed: "매주 월요일",
      hasBook: true,
      loanAvailable: true,
      fallbackCoords: { lat: 37.5665, lng: 126.978 },
    },
    {
      libCode: `${regionCode}02`,
      libName: `${subName} 구립정보도서관`,
      address: `${label} 문화길 24`,
      homepage: `https://search.naver.com/search.naver?query=${encodeURIComponent(
        `${subName} 정보도서관`
      )}`,
      operatingTime: "09:00 ~ 18:00",
      closed: "매주 화요일",
      hasBook: true,
      loanAvailable: false,
      fallbackCoords: { lat: 37.561, lng: 126.985 },
    },
    {
      libCode: `${regionCode}03`,
      libName: `${subName} 어린이·청소년도서관`,
      address: `${label} 도서관길 12`,
      homepage: `https://search.naver.com/search.naver?query=${encodeURIComponent(
        `${subName} 도서관`
      )}`,
      operatingTime: "09:00 ~ 18:00",
      closed: "법정공휴일",
      hasBook: false,
      loanAvailable: false,
      fallbackCoords: { lat: 37.571, lng: 126.972 },
    },
  ];

  return {
    status: "ok",
    baseDate,
    libraries: regionLibraries,
  };
}
