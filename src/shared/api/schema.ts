// 이 파일은 scripts/api/generate-types.mjs 가 만든다. 손으로 고치지 말고 스크립트를 다시 실행한다.
// 기준: bookok-api openapi.json (bookok-api 0.1.0)

export interface Assessment {
  id: string;
  scoringVersion: number;
  passageId: string;
  passageTitle: string;
  passageContent: string;
  passageGenre: string;
  wordCount: number;
  gradeLevel: number;
  gradeLabel: string;
  normWpm: number;
  readingTimeSeconds: number;
  rawWpm: number;
  effectiveWpm: number;
  fluencyReason: "ok" | "toddler" | "too_fast";
  scoreVocabulary: number;
  scoreFactual: number;
  scoreInferential: number;
  scoreCritical: number;
  /** 유아이거나 너무 빠르면 null */
  scoreFluency: number | null;
  totalBliScore: number;
  bliTier: string;
  /** 영역 코드. 차이가 없으면 balanced */
  weakestArea: string;
  weakestAreaLabel: string;
  strengthArea: string;
  strengthAreaLabel: string;
  /** 부모용 총평(마크다운). AI가 실패하면 템플릿 */
  aiDiagnosisSummary: string;
  coachingTip: string;
  answers: GradedAnswer[];
  prescribedKeywords: string[];
  prescribedBooks: PrescribedBook[];
  createdAt: string;
}

export interface AssessmentListResponse {
  items: Assessment[];
  nextCursor: string | null;
}

export interface BlockItem {
  id: number;
  nickname: string | null;
  createdAt: string;
}

export interface BlockListResponse {
  items: BlockItem[];
}

export interface BookDetailItem {
  /** ISBN-13(숫자 13자리) */
  isbn13: string;
  /** 제목(부제 제외) */
  title: string;
  /** 첫 저자. 역할 표기 제거, 없으면 '저자 미상' */
  author: string;
  /** 출판사. 없으면 빈 문자열 */
  publisher: string;
  /** 표지 이미지 URL(예스24). 없으면 빈 문자열 */
  coverUrl: string;
  /** 출간일 YYYY-MM-DD. 모르면 빈 문자열 */
  pubDate: string;
  /** 표준 카테고리 코드(`GET /api/v1/categories`) */
  categoryCode: string;
  /** 예스24 원본 분류. 매핑 규칙이 바뀌어도 다시 분류하는 데 쓴다 */
  sourceCategory: string;
  /** 5점 만점, 0.5 단위로 환산한 평점. 없으면 null */
  rating?: number | null;
  /** 쪽수. 없으면 null */
  pageCount?: number | null;
  /** 예스24 상품 상세 링크(제휴 링크 아님). 가공하지 않고 그대로 연다 */
  buyUrl: string;
  /** 책 소개. 예스24 원문(HTML 태그가 섞일 수 있다) */
  description: string;
  /** 목차. 예스24 원문(HTML 태그가 섞일 수 있다) */
  toc: string;
}

export interface BookListResponse {
  items: BookSummaryItem[];
}

export interface BookSearchResponse {
  /** 검색 결과 전체 건수 */
  totalResults: number;
  page: number;
  pageSize: number;
  items: BookSummaryItem[];
}

export interface BookSummaryItem {
  /** ISBN-13(숫자 13자리) */
  isbn13: string;
  /** 제목(부제 제외) */
  title: string;
  /** 첫 저자. 역할 표기 제거, 없으면 '저자 미상' */
  author: string;
  /** 출판사. 없으면 빈 문자열 */
  publisher: string;
  /** 표지 이미지 URL(예스24). 없으면 빈 문자열 */
  coverUrl: string;
  /** 출간일 YYYY-MM-DD. 모르면 빈 문자열 */
  pubDate: string;
  /** 표준 카테고리 코드(`GET /api/v1/categories`) */
  categoryCode: string;
  /** 예스24 원본 분류. 매핑 규칙이 바뀌어도 다시 분류하는 데 쓴다 */
  sourceCategory: string;
  /** 5점 만점, 0.5 단위로 환산한 평점. 없으면 null */
  rating?: number | null;
  /** 쪽수. 없으면 null */
  pageCount?: number | null;
  /** 예스24 상품 상세 링크(제휴 링크 아님). 가공하지 않고 그대로 연다 */
  buyUrl: string;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface Challenge {
  title: string;
  review?: string | null;
}

export interface CheckWordRequest {
  sessionToken: string;
  questionId: string;
  /** 섞인 보기 기준 번호 */
  selected: number;
}

export interface CheckWordResponse {
  questionId: string;
  /** 서버가 고정한 첫 답(다시 보내도 바뀌지 않는다) */
  selected: number;
  isCorrect: boolean;
  correctAnswer: number;
  explanation: string;
}

export interface ChildResponse {
  id: number;
  name: string | null;
  nickname: string | null;
  birthdate: string | null;
  gender: string | null;
  preferredTopics: string[] | null;
  ageGroup: "영아" | "유아" | "초등저학년" | "초등고학년" | null;
}

export interface CommentItem {
  id: number;
  parentId: number | null;
  isDeleted: boolean;
  content: string | null;
  authorNickname: string | null;
  isMine: boolean;
  createdAt: string;
}

/** 오래된 순. 내가 차단한 회원의 댓글은 빠진다. */
export interface CommentListResponse {
  items: CommentItem[];
  nextCursor: number | null;
}

export interface ConsentRequest {
  consentType: "terms" | "privacy" | "age14" | "marketing" | "concern_ai" | "kids_terms" | "kids_community";
  version: string;
  app: "kids" | "adult" | "web";
}

export interface ConsentResponse {
  consentType: "terms" | "privacy" | "age14" | "marketing" | "concern_ai" | "kids_terms" | "kids_community";
  version: string;
  app: "kids" | "adult" | "web";
  agreedAt: string;
  withdrawnAt: string | null;
}

/** 차단할 회원을 그 회원의 글 또는 댓글로 고른다(둘 중 하나). */
export interface CreateBlockRequest {
  postId?: number | null;
  commentId?: number | null;
}

/** 자녀 추가. 법정대리인(부모)의 동의 버전을 함께 받아 동의 기록 1행을 남긴다. */
export interface CreateChildRequest {
  name: string;
  birthdate?: string | null;
  gender?: "남아" | "여아" | null;
  preferredTopics?: string[] | null;
  ageGroup?: "영아" | "유아" | "초등저학년" | "초등고학년" | null;
  guardianConsentVersion: string;
}

export interface CreateCommentRequest {
  content: string;
  parentId?: number | null;
}

/** 기간은 주간 7일, 월간 31일 이내(시작·끝 포함). */
export interface CreateGoalRequest {
  goalType: "weekly" | "monthly";
  targetBooks: number;
  startDate: string;
  endDate: string;
}

export interface CreatePostRequest {
  category: "유아동 독서 고민" | "유아동 교육 고민" | "자유게시판";
  title: string;
  content: string;
  imageKey?: string | null;
}

/**
 * `isbn13`(책 기록)과 `challenge`(오늘의 챌린지) 중 하나만 보낸다.
 * 
 * 평점·난이도·읽은 시간·관찰 기록은 책 기록에만 쓴다. 읽은 시각은 서버가 정한다(지금).
 */
export interface CreateReadBookRequest {
  isbn13?: string | null;
  rating?: number | null;
  difficultyRating?: "쉬움" | "적당" | "어려움" | null;
  readingTimeMinutes?: number | null;
  observation?: Record<string, string> | null;
  challenge?: Challenge | null;
}

/** 신고(`report`)는 대상 글·댓글과 사유, 문의(`inquiry`)는 제목과 내용. */
export interface CreateReportRequest {
  type?: "report" | "inquiry";
  targetType?: "post" | "comment" | null;
  targetId?: number | null;
  title?: string | null;
  content: string;
}

/** 평점과 본문 모두 필요하다(옛 앱과 같다). */
export interface CreateReviewRequest {
  rating: number;
  reviewText: string;
}

/** 보여 줄 팝업이 없으면 `popup`이 null이다. "하루 동안 보지 않기"는 앱이 기기에 저장한다. */
export interface CurrentPopupResponse {
  popup: PopupItem | null;
}

/**
 * 탈퇴 요청. Apple로 로그인한 적 있는 회원만 두 값을 보낸다.
 * 
 * 앱이 탈퇴 직전에 Apple 로그인을 다시 받아 얻은 authorization code(5분 안에 1번만 쓸 수 있다)와,
 * 그 code를 받은 앱. 서버가 앱에 맞는 client_id로 토큰을 바꿔 바로 해지한다.
 */
export interface DeleteMeRequest {
  app?: "kids" | "adult" | "web" | null;
  appleAuthorizationCode?: string | null;
}

export interface DeletionResponse {
  deletedAt: string;
  purgeAfter: string;
}

export interface ErrorResponse {
  error: string;
}

/** 채점한 문항. 옛 진단(이관)도 같은 모양으로 읽는다. */
export interface GradedAnswer {
  questionId: string;
  area: string;
  areaLabel?: string;
  question?: string;
  options?: string[];
  selected?: number;
  correctAnswer?: number;
  isCorrect?: boolean;
  unsure?: boolean;
  evidence?: string;
  explanation?: string;
  timeSpentSec?: number;
  /** 낱말 문항이면 유형, 지문 문항은 null */
  questionType?: string | null;
}

export interface ImageUploadResponse {
  imageKey: string;
}

export interface InvalidInputError {
  error: string;
  field?: string | null;
}

export interface KidsAnalysisScore {
  subject: "어휘력" | "이해력" | "상상력" | "탐구심" | "독서습관";
  score: number;
}

/**
 * 응답의 책 정보. ISBN 도서의 제목·저자·표지는 예스24에서 채우고, 못 채우면 null이다.
 * 
 * `isbn13`이 null이면 직접 입력 도서(이관된 옛 기록)이고 제목·저자는 저장된 값이다.
 * `category`는 표준 카테고리 코드(GET /api/v1/categories)다.
 */
export interface KidsBook {
  id: string;
  isbn13: string | null;
  title: string | null;
  author: string | null;
  coverUrl: string | null;
  category: string;
}

export interface KidsBookDetail {
  /** ISBN-13(숫자 13자리) */
  isbn13: string;
  /** 제목(부제 제외) */
  title: string;
  /** 첫 저자. 역할 표기 제거, 없으면 '저자 미상' */
  author: string;
  /** 출판사. 없으면 빈 문자열 */
  publisher: string;
  /** 표지 이미지 URL(예스24). 없으면 빈 문자열 */
  coverUrl: string;
  /** 출간일 YYYY-MM-DD. 모르면 빈 문자열 */
  pubDate: string;
  /** 표준 카테고리 코드(`GET /api/v1/categories`) */
  categoryCode: string;
  /** 예스24 원본 분류. 어린이·유아·초등·청소년이 들어 있는 책만 내린다 */
  sourceCategory: string;
  /** 5점 만점, 0.5 단위. 없으면 null */
  rating?: number | null;
  /** 쪽수. 없으면 null */
  pageCount?: number | null;
  /** 예스24 상품 상세 링크(제휴 링크 아님). 앱은 보호자 확인 뒤 연다 */
  buyUrl: string;
  /** 책 소개. 예스24 원문(HTML 태그가 섞일 수 있다) */
  description: string;
  /** 목차. 예스24 원문(HTML 태그가 섞일 수 있다) */
  toc: string;
}

export interface KidsBookListResponse {
  items: KidsBookSummary[];
}

export interface KidsBookSearchResponse {
  /** 요청한 쪽 번호 */
  page: number;
  /** 다음 쪽이 있는가. 다음 쪽에도 키즈 도서가 없을 수 있다 */
  hasNext: boolean;
  /** 예스24 검색 한 쪽(50권) 중 키즈 분류 도서. 0~50권 */
  items: KidsBookSummary[];
}

export interface KidsBookSummary {
  /** ISBN-13(숫자 13자리) */
  isbn13: string;
  /** 제목(부제 제외) */
  title: string;
  /** 첫 저자. 역할 표기 제거, 없으면 '저자 미상' */
  author: string;
  /** 출판사. 없으면 빈 문자열 */
  publisher: string;
  /** 표지 이미지 URL(예스24). 없으면 빈 문자열 */
  coverUrl: string;
  /** 출간일 YYYY-MM-DD. 모르면 빈 문자열 */
  pubDate: string;
  /** 표준 카테고리 코드(`GET /api/v1/categories`) */
  categoryCode: string;
  /** 예스24 원본 분류. 어린이·유아·초등·청소년이 들어 있는 책만 내린다 */
  sourceCategory: string;
  /** 5점 만점, 0.5 단위. 없으면 null */
  rating?: number | null;
  /** 쪽수. 없으면 null */
  pageCount?: number | null;
  /** 예스24 상품 상세 링크(제휴 링크 아님). 앱은 보호자 확인 뒤 연다 */
  buyUrl: string;
}

/** 이전 대화 한 줄. `user`는 회원이 보낸 말, `assistant`는 AI 사서의 이전 답이다. */
export interface KidsChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface KidsConsultRequest {
  /** 부모님의 독서 고민(앞뒤 공백 제거 후 1~1000자) */
  question: string;
}

export interface KidsGoalItem {
  id: string;
  childId: number;
  goalType: "weekly" | "monthly";
  targetBooks: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  readCount: number;
  createdAt: string | null;
}

export interface KidsGoalListResponse {
  items: KidsGoalItem[];
}

export interface KidsLibrarianReply {
  /** AI의 답(마크다운). 추천 도서 태그는 지운다 */
  reply: string;
  /** 답에서 추천한 책, 최대 3권 */
  books: KidsRecommendedBook[];
}

export interface KidsLibrarianRequest {
  /** 이번에 보내는 말(앞뒤 공백 제거 후 1~1000자) */
  message: string;
  /** 이전 대화(오래된 것부터, 이번 `message` 제외, 최대 10개) */
  history?: KidsChatMessage[];
}

/** 책 유형 제안. 실제 책 제목이 아니다. */
export interface KidsPlanBookSuggestion {
  genre: string;
  suggestion: string;
  reason: string;
}

export interface KidsPlanRequest {
  /** 분석 키워드(최대 10개, 각 1~30자) */
  keywords?: string[];
  /** 부족한 장르(최대 10개, 각 1~30자) */
  missingGenres?: string[];
}

export interface KidsReadingAnalysis {
  /** 부모용 분석 리포트(마크다운) */
  summary: string;
  /** 영역별 참고 점수(AI 추정, 공식 진단 아님). 순서는 어휘력·이해력·상상력·탐구심·독서습관 */
  scores: KidsAnalysisScore[];
  /** 다음 독서를 넓힐 키워드(최대 5개) */
  keywords: string[];
  /** 넓혀 볼 분야 하나(AI 코치 한마디) */
  recommendedCategory: "그림책" | "과학/자연" | "역사/인물" | "철학 · 인성" | "예술/음악" | "수학 · 논리" | "창작 · 문학";
  /** 부모님께 드리는 코칭 한 문장 */
  coachingMessage: string;
  /** 분석에 쓴 최근 독서 기록 수(최대 5) */
  basedOnBooks: number;
}

export interface KidsReadingPlan {
  summary: string;
  /** 4주 목표 권수 */
  monthlyGoal: number;
  /** 4주 계획. AI가 실패한 모양이면 빈 목록 */
  weeklyPlans: KidsWeeklyPlan[];
  tips: string[];
  strengthAreas: string[];
  improvementAreas: string[];
}

export interface KidsRecommendationGroup {
  /** 관심사 id(insect·animal·friendship·family·emotion·adventure·science·school·career). 연령 기준 추천이면 null */
  interestId: string | null;
  /** 관심사 이름 또는 연령 구간(유아·초등 저학년·초등 고학년) */
  label: string;
  /** 최대 8권. 다른 묶음과 겹치는 책은 없다 */
  books: KidsBookSummary[];
}

export interface KidsRecommendationResponse {
  /** `interests` 자녀 관심사(최대 3개) 기준, `age` 관심사가 없어 연령 기준 */
  basis: "interests" | "age";
  /** 관심사 기준이면 관심사마다 한 묶음(저장한 순서), 연령 기준이면 한 묶음 */
  groups: KidsRecommendationGroup[];
}

/** 추천 도서. 예스24에서 찾은 키즈 분류 도서 중 AI가 고른 책만 내린다(지어낸 책 없음). */
export interface KidsRecommendedBook {
  isbn13: string;
  title: string;
  /** 첫 저자. 모르면 null */
  author: string | null;
  publisher: string | null;
  coverUrl: string | null;
  /** 5점 만점 0.5 단위. 없으면 null */
  rating: number | null;
  /** 예스24 상품 링크. 앱은 보호자 확인 뒤 연다 */
  buyUrl: string | null;
}

export interface KidsWeeklyPlan {
  week: number;
  theme: string;
  goals: string[];
  recommendedBooks: KidsPlanBookSuggestion[];
  activities: string[];
}

/** 책 한 권의 주변 소장 도서관과 대출 가능 여부. */
export interface LibrariesResponse {
  /** `ok`: 소장 도서관 1곳 이상 / `none`: 이 동네에 소장 도서관 없음(`libraries`는 빈 배열) / `unavailable`: 정보나루 장애로 일시적으로 확인 불가(`libraries`는 빈 배열) */
  status: "ok" | "none" | "unavailable";
  /** 대출 가능 여부 기준일(YYYY-MM-DD, 한국 시간 기준 전날). 정보나루가 하루 단위로 갱신하므로 실시간이 아니다. 화면에 '어제 기준'으로 표기 */
  baseDate: string;
  /** 소장 도서관 0~5곳. 정보나루가 돌려준 순서 */
  libraries: LibraryItem[];
}

/** 책을 소장한 도서관 1곳. */
export interface LibraryItem {
  /** 도서관 이름 */
  name: string;
  /** 도서관 주소 */
  address: string;
  /** 도서관 홈페이지 URL. 없으면 `null`. 이 링크의 클릭은 기록하지 않는다 */
  homepage: string | null;
  /** 위도(WGS84). 정보나루에 값이 없으면 `null` */
  latitude: number | null;
  /** 경도(WGS84). 정보나루에 값이 없으면 `null` */
  longitude: number | null;
  /** `baseDate` 기준 대출 가능 여부. `true`: 대출 가능, `false`: 소장했지만 대출 중, `null`: 이 도서관만 확인 실패(소장 정보는 유효) */
  loanAvailable: boolean | null;
}

export interface LikeResponse {
  liked: boolean;
  likeCount: number;
}

export interface MeResponse {
  id: string;
  nickname: string | null;
  authProvider: string;
  createdAt: string;
}

export interface Passage {
  id: string;
  title: string;
  content: string;
  gradeLevel: number;
  gradeLabel: string;
  genre: string;
  interestTags: string[];
  /** 어절 수 */
  wordCount: number;
  charCount: number;
  sourceAttribution: string | null;
  /** 핵심 어휘(지문 제작 때 정한 JSON 그대로) */
  keyVocabularies: unknown;
  /** 학년별 참고 읽기 속도(어절/분) */
  normWpm: number;
}

export interface PopupItem {
  id: string;
  title: string;
  content: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface PostDetail {
  id: number;
  category: string;
  title: string;
  preview: string;
  authorNickname: string;
  isNotice: boolean;
  isMine: boolean;
  hasImage: boolean;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  createdAt: string;
  content: string;
  imageUrl: string | null;
  likedByMe: boolean;
}

/** 한 쪽 20개. 지운 글과 내가 차단한 회원의 글은 빠진다. */
export interface PostListResponse {
  items: PostSummary[];
  page: number;
  hasNext: boolean;
}

export interface PostSummary {
  id: number;
  category: string;
  title: string;
  preview: string;
  authorNickname: string;
  isNotice: boolean;
  isMine: boolean;
  hasImage: boolean;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}

/** 처방 도서. 책 정보는 예스24에서 채운다(DB에는 ISBN만). 조회하지 못하면 제목 등이 null. */
export interface PrescribedBook {
  isbn13: string;
  title: string | null;
  author: string | null;
  publisher: string | null;
  coverUrl: string | null;
  rating: number | null;
  buyUrl: string | null;
  /** 처방 영역 이름 */
  prescriptionArea: string;
  prescriptionReason: string;
}

/**
 * 429. `reason`이 있으면 웹이 안내 문구를 고른다.
 * 
 * - minute: 1분 한도. 잠시 후 다시
 * - daily: 사용자(IP·세션) 하루 한도. 내일 다시
 * - global: 서비스 전체 하루 한도(비상 차단). 내일 다시
 */
export interface RateLimitedError {
  error: string;
  reason?: "minute" | "daily" | "global" | null;
}

export interface RatingCount {
  rating: number;
  count: number;
}

export interface ReadBookItem {
  id: string;
  readDate: string;
  rating: number | null;
  difficultyRating: string | null;
  readingTimeMinutes: number | null;
  observation: Record<string, string>;
  isChallenge: boolean;
  challengeTitle: string | null;
  challengeReview: string | null;
  book: KidsBook | null;
}

export interface ReadBookListResponse {
  items: ReadBookItem[];
  nextCursor: string | null;
}

/** 홈 연속 독서일·배지, 솔루션 화면 통계, 서재 권수용 요약. DB만 읽는다(예스24 호출 없음). */
export interface ReadBookSummary {
  totalCount: number;
  thisMonthCount: number;
  lastMonthCount: number;
  categoryCounts: CategoryCount[];
  readDates: string[];
}

export interface ReportItem {
  id: string;
  type: string;
  title: string;
  content: string;
  targetType: string | null;
  status: string;
  replyContent: string | null;
  createdAt: string;
}

export interface ReportListResponse {
  items: ReportItem[];
  nextCursor: string | null;
}

export interface ReviewItem {
  id: string;
  rating: number | null;
  reviewText: string | null;
  nickname: string | null;
  createdAt: string;
  isMine: boolean;
}

/** `averageRating`·`totalCount`·`ratingCounts`는 이 책의 서평 전체 기준이다(페이지와 무관). */
export interface ReviewListResponse {
  averageRating: number | null;
  totalCount: number;
  ratingCounts: RatingCount[];
  items: ReviewItem[];
  nextCursor: string | null;
}

export interface ScrapItem {
  book: KidsBook;
  createdAt: string;
}

export interface ScrapListResponse {
  items: ScrapItem[];
  nextCursor: string | null;
}

export interface SessionQuestion {
  id: string;
  /** vocabulary·factual·inferential·critical */
  area: string;
  question: string;
  /** 섞인 순서의 보기 4개 */
  options: string[];
}

export interface SessionWordQuestion {
  id: string;
  /** vocabulary·factual·inferential·critical */
  area: string;
  question: string;
  /** 섞인 순서의 보기 4개 */
  options: string[];
  /** cloze·synonym·antonym·meaning·spelling·odd_one_out */
  questionType: string;
}

export interface StartSessionRequest {
  /** 0 유아, 1~6 초등 학년 */
  gradeLevel: number;
}

export interface StartSessionResponse {
  /** 확인·제출에 그대로 보낸다. 2시간 유효 */
  sessionToken: string;
  passage: Passage;
  /** 지문 문항 */
  questions: SessionQuestion[];
  /** 지문 없이 푸는 낱말 퀴즈. 낱말 문항이 모자란 학년은 빈 목록(지문 어휘 문항을 낸다) */
  wordQuestions: SessionWordQuestion[];
}

export interface SubmitAnswer {
  questionId: string;
  /** 섞인 보기 기준 번호. 미응답·모르겠어요는 -1 */
  selected: number;
  timeSpentSec?: number;
  /** '잘 모르겠어요'를 직접 골랐다 */
  unsure?: boolean;
}

export interface SubmitRequest {
  sessionToken: string;
  /** 지문을 읽은 시간. 서버가 확인한 경과 시간을 넘으면 줄인다 */
  readingTimeSeconds: number;
  /** 지문 문항 답. 낱말 문항은 확인 때 고정한 답으로 채점한다 */
  answers: SubmitAnswer[];
}

/**
 * 보낸 필드만 고친다. 하나 이상 보내야 한다.
 * 
 * 이름·별명은 null로 지울 수 없다. 생년월일·성별·관심 주제·연령 구분은 null로 지운다.
 * 연령 구분을 null로 지우거나, `ageGroup` 없이 생년월일만 고치면 생년월일로 계산한 값이 나간다.
 * 생년월일·성별·관심 주제·연령 구분은 Cloud SQL 전환(`KIDS_CLOUDSQL_ENABLED`) 뒤에만 고칠 수 있다.
 */
export interface UpdateChildRequest {
  name?: string | null;
  nickname?: string | null;
  birthdate?: string | null;
  gender?: "남아" | "여아" | null;
  preferredTopics?: string[] | null;
  ageGroup?: "영아" | "유아" | "초등저학년" | "초등고학년" | null;
}

/** 보낸 필드만 고친다(null 불가, 하나 이상). 기간은 고친 뒤 값으로 다시 검사한다. */
export interface UpdateGoalRequest {
  goalType?: "weekly" | "monthly" | null;
  targetBooks?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  isActive?: boolean | null;
}

export interface UpdateMeRequest {
  nickname: string;
}

/** 키즈 앱이 쓰는 bookok-api 경로의 계약. 키는 openapi 경로 그대로, 메서드는 소문자 */
export interface ApiPaths {
  "/api/v1/books": {
    /** 도서 검색 */
    get: { query: { q: string; page?: number }; response: BookSearchResponse };
  };
  "/api/v1/books/{isbn}": {
    /** 도서 상세 */
    get: { path: { isbn: string }; response: BookDetailItem };
  };
  "/api/v1/books/{isbn}/libraries": {
    /** 주변 도서관 소장·대출 가능 여부 */
    get: { path: { isbn: string }; query: { region: string }; response: LibrariesResponse };
  };
  "/api/v1/books/rankings": {
    /** 홈 베스트셀러·신간 */
    get: { query?: { kind?: "bestseller" | "new" }; response: BookListResponse };
  };
  "/api/v1/kids/blocks": {
    /** 차단한 회원 목록 */
    get: { response: BlockListResponse };
    /** 작성자 차단 */
    post: { body: CreateBlockRequest; response: void };
  };
  "/api/v1/kids/blocks/{block_id}": {
    /** 차단 해제 */
    delete: { path: { block_id: number | string }; response: void };
  };
  "/api/v1/kids/books": {
    /** 키즈 도서 검색 */
    get: { query: { q: string; page?: number }; response: KidsBookSearchResponse };
  };
  "/api/v1/kids/books/{isbn}": {
    /** 키즈 도서 상세 */
    get: { path: { isbn: string }; response: KidsBookDetail };
  };
  "/api/v1/kids/books/{isbn13}/reviews": {
    /** 책 서평 목록 */
    get: { path: { isbn13: string }; query?: { limit?: number; cursor?: string | null }; response: ReviewListResponse };
    /** 서평 쓰기 */
    post: { path: { isbn13: string }; body: CreateReviewRequest; response: ReviewItem };
  };
  "/api/v1/kids/books/rankings": {
    /** 키즈 홈 베스트셀러·신간 */
    get: { query?: { kind?: "bestseller" | "new"; age?: "child" | "toddler" | "age_0_3" | "age_4_6" | "grade_1_2" | "grade_5_6" }; response: KidsBookListResponse };
  };
  "/api/v1/kids/children": {
    /** 내 자녀 목록 */
    get: { response: ChildResponse[] };
    /** 자녀 추가 */
    post: { body: CreateChildRequest; response: ChildResponse };
  };
  "/api/v1/kids/children/{child_id}": {
    /** 자녀 정보 수정 */
    patch: { path: { child_id: number | string }; body: UpdateChildRequest; response: ChildResponse };
    /** 자녀 삭제 */
    delete: { path: { child_id: number | string }; response: void };
  };
  "/api/v1/kids/children/{child_id}/consult": {
    /** 자녀 독서 고민 상담 */
    post: { path: { child_id: number | string }; body: KidsConsultRequest; response: KidsLibrarianReply };
  };
  "/api/v1/kids/children/{child_id}/literacy/assessments": {
    /** 자녀 문해력 진단 이력 */
    get: { path: { child_id: number | string }; query?: { limit?: number; cursor?: string | null }; response: AssessmentListResponse };
    /** 문해력 진단 제출(채점·저장) */
    post: { path: { child_id: number | string }; body: SubmitRequest; response: Assessment };
  };
  "/api/v1/kids/children/{child_id}/literacy/sessions": {
    /** 문해력 진단 시작 */
    post: { path: { child_id: number | string }; body: StartSessionRequest; response: StartSessionResponse };
  };
  "/api/v1/kids/children/{child_id}/literacy/word-answers": {
    /** 낱말 문항 답 확인 */
    post: { path: { child_id: number | string }; body: CheckWordRequest; response: CheckWordResponse };
  };
  "/api/v1/kids/children/{child_id}/read-books": {
    /** 자녀 독서 기록 목록 */
    get: { path: { child_id: number | string }; query?: { limit?: number; cursor?: string | null; isbn13?: string | null }; response: ReadBookListResponse };
    /** 자녀 독서 기록 등록 */
    post: { path: { child_id: number | string }; body: CreateReadBookRequest; response: ReadBookItem };
  };
  "/api/v1/kids/children/{child_id}/read-books/summary": {
    /** 자녀 독서 기록 요약 */
    get: { path: { child_id: number | string }; response: ReadBookSummary };
  };
  "/api/v1/kids/children/{child_id}/reading-analysis": {
    /** 자녀 독서 성향 분석 */
    post: { path: { child_id: number | string }; response: KidsReadingAnalysis };
  };
  "/api/v1/kids/children/{child_id}/reading-goals": {
    /** 자녀 독서 목표 목록 */
    get: { path: { child_id: number | string }; query?: { active?: boolean | null }; response: KidsGoalListResponse };
    /** 자녀 독서 목표 추가 */
    post: { path: { child_id: number | string }; body: CreateGoalRequest; response: KidsGoalItem };
  };
  "/api/v1/kids/children/{child_id}/reading-plan": {
    /** 자녀 4주 독서 플랜 */
    post: { path: { child_id: number | string }; body: KidsPlanRequest; response: KidsReadingPlan };
  };
  "/api/v1/kids/children/{child_id}/recommendations": {
    /** 자녀 맞춤 추천 도서 */
    get: { path: { child_id: number | string }; query?: { sort?: "popular" | "latest" }; response: KidsRecommendationResponse };
  };
  "/api/v1/kids/comments/{comment_id}": {
    /** 내 댓글 지우기 */
    delete: { path: { comment_id: number | string }; response: void };
  };
  "/api/v1/kids/community/images": {
    /** 커뮤니티 이미지 올리기 */
    post: { rawBody: { contentType: "image/jpeg" | "image/png" }; response: ImageUploadResponse };
  };
  "/api/v1/kids/librarian/messages": {
    /** 키즈 AI 사서에게 말 걸기 */
    post: { body: KidsLibrarianRequest; response: KidsLibrarianReply };
  };
  "/api/v1/kids/popups/current": {
    /** 첫 화면 팝업 */
    get: { response: CurrentPopupResponse };
  };
  "/api/v1/kids/posts": {
    /** 커뮤니티 글 목록 */
    get: { query?: { category?: "유아동 독서 고민" | "유아동 교육 고민" | "자유게시판" | null; sort?: "latest" | "popular"; q?: string | null; page?: number }; response: PostListResponse };
    /** 커뮤니티 글쓰기 */
    post: { body: CreatePostRequest; response: PostDetail };
  };
  "/api/v1/kids/posts/{post_id}": {
    /** 커뮤니티 글 상세 */
    get: { path: { post_id: number | string }; response: PostDetail };
    /** 내 글 지우기 */
    delete: { path: { post_id: number | string }; response: void };
  };
  "/api/v1/kids/posts/{post_id}/comments": {
    /** 댓글 목록 */
    get: { path: { post_id: number | string }; query?: { limit?: number; cursor?: number | null }; response: CommentListResponse };
    /** 댓글·답글 쓰기 */
    post: { path: { post_id: number | string }; body: CreateCommentRequest; response: CommentItem };
  };
  "/api/v1/kids/posts/{post_id}/image": {
    /** 커뮤니티 글 이미지 */
    get: { path: { post_id: number | string }; response: Blob };
  };
  "/api/v1/kids/posts/{post_id}/like": {
    /** 좋아요 */
    put: { path: { post_id: number | string }; response: LikeResponse };
    /** 좋아요 취소 */
    delete: { path: { post_id: number | string }; response: LikeResponse };
  };
  "/api/v1/kids/reading-goals/{goal_id}": {
    /** 자녀 독서 목표 수정 */
    patch: { path: { goal_id: string }; body: UpdateGoalRequest; response: KidsGoalItem };
    /** 자녀 독서 목표 삭제 */
    delete: { path: { goal_id: string }; response: void };
  };
  "/api/v1/kids/reports": {
    /** 내 신고·문의 목록 */
    get: { query?: { limit?: number; cursor?: string | null }; response: ReportListResponse };
    /** 신고·문의 */
    post: { body: CreateReportRequest; response: ReportItem };
  };
  "/api/v1/kids/scraps": {
    /** 내 찜 목록 */
    get: { query?: { limit?: number; cursor?: string | null; isbn13?: string | null }; response: ScrapListResponse };
  };
  "/api/v1/kids/scraps/{isbn13}": {
    /** 찜하기 */
    put: { path: { isbn13: string }; response: void };
    /** 찜 해제 */
    delete: { path: { isbn13: string }; response: void };
  };
  "/api/v1/me": {
    /** Get Me */
    get: { response: MeResponse };
    /** Update Me */
    patch: { body: UpdateMeRequest; response: MeResponse };
    /** Delete Me */
    delete: { body?: DeleteMeRequest | null; response: DeletionResponse };
  };
  "/api/v1/me/consents": {
    /** List Consents */
    get: { response: ConsentResponse[] };
    /** Add Consent */
    post: { body: ConsentRequest; response: ConsentResponse };
  };
  "/api/v1/me/restore": {
    /** Restore Me */
    post: { response: MeResponse };
  };
}
