/**
 * 키즈 도서·찜·서평·소장 도서관 API
 * (bookok-api /api/v1/kids/books*, /api/v1/kids/scraps*, /api/v1/books/{isbn}/libraries)
 *
 * 키즈 도서 경로는 예스24 분류에 어린이·유아·초등·청소년이 들어 있는 책만 내린다(서버가 거른다).
 */
import { api, type QueryOf } from "./client";
import type { Book } from "@shared/types";
import type { BookDetailItem, BookSummaryItem, CreateReviewRequest, KidsBook, KidsBookDetail, KidsBookSummary, KidsRecommendedBook, PrescribedBook } from "./schema";

/* ───────────── 도서 ───────────── */

type RankingsQuery = QueryOf<"/api/v1/kids/books/rankings">;
/** 홈 목록 연령(계약의 age 값) */
export type KidsRankingAge = NonNullable<RankingsQuery["age"]>;

/** 검색(q 1~100자, page 1~20). 한 쪽은 0~50권이고 전체 건수 대신 hasNext 를 준다. */
export const searchKidsBooks = (q: string, page = 1) => api.get("/api/v1/kids/books", { query: { q, page }, auth: "optional" });

/** 홈 목록: 예스24 어린이·유아·세부 연령 카테고리의 베스트셀러·신간 최대 20권 */
export const getKidsRankings = (query: RankingsQuery = {}) => api.get("/api/v1/kids/books/rankings", { query, auth: "optional" });

/** 상세(ISBN-13·10). 키즈 분류가 아니면 404 not_found */
export const getKidsBook = (isbn: string) => api.get("/api/v1/kids/books/{isbn}", { path: { isbn } });

/* ───────────── 비로그인 보완(공개 경로) ───────────── */

/**
 * 키즈 도서 경로(/api/v1/kids/books*)는 서버가 비로그인을 받기 전(bookok-api#133)이면 401 을 준다. 로그인 전에도 목록·검색·상세를 볼 수 있게
 * 공개 도서 경로(/api/v1/books*)를 부르되, 서버 키즈 경로와 같은 규칙(예스24 분류에 어린이·유아·초등·청소년)으로 앱이 거른다.
 */
const KIDS_CATEGORY_PATTERN = /어린이|유아|초등|청소년/;

export const isKidsCategory = (sourceCategory?: string | null) => KIDS_CATEGORY_PATTERN.test(sourceCategory || "");

/** 공개 검색(한 쪽 10권, 최대 100쪽). 결과는 isKidsCategory 로 걸러 쓴다 */
export const searchPublicBooks = (q: string, page = 1) => api.get("/api/v1/books", { query: { q, page }, auth: false });

/** 공개 상세. 키즈 분류가 아니면 키즈 경로처럼 없는 책으로 본다 */
export async function getPublicKidsBook(isbn: string): Promise<BookDetailItem | null> {
  const book = await api.get("/api/v1/books/{isbn}", { path: { isbn }, auth: false });
  return isKidsCategory(book.sourceCategory) ? book : null;
}

/* ───────────── 찜 ───────────── */

export const listScraps = (query: QueryOf<"/api/v1/kids/scraps"> = {}) => api.get("/api/v1/kids/scraps", { query });

/** 이미 찜했어도 204 */
export const addScrap = (isbn13: string) => api.put("/api/v1/kids/scraps/{isbn13}", { path: { isbn13 } });

/** 찜하지 않았어도 204 */
export const removeScrap = (isbn13: string) => api.delete("/api/v1/kids/scraps/{isbn13}", { path: { isbn13 } });

export async function isScrapped(isbn13: string): Promise<boolean> {
  const res = await listScraps({ isbn13, limit: 1 });
  return res.items.length > 0;
}

/* ───────────── 서평 ───────────── */

export const listReviews = (isbn13: string, query: QueryOf<"/api/v1/kids/books/{isbn13}/reviews"> = {}) =>
  api.get("/api/v1/kids/books/{isbn13}/reviews", { path: { isbn13 }, query });

/** 회원당 같은 책에 한 편(409 already_reviewed) */
export const createReview = (isbn13: string, body: CreateReviewRequest) => api.post("/api/v1/kids/books/{isbn13}/reviews", { path: { isbn13 }, body });

/* ───────────── 소장 도서관(공개 경로) ───────────── */

/** region: 정보나루 세부지역 코드 5자리 */
export const getBookLibraries = (isbn: string, region: string) => api.get("/api/v1/books/{isbn}/libraries", { path: { isbn }, query: { region }, auth: false });

/* ───────────── 표시 ───────────── */

/** 표준 카테고리 코드(GET /api/v1/categories) → 이름. 목록이 15개로 고정이라 앱에 둔다. */
export const CATEGORY_NAMES: Record<string, string> = {
  NOVEL: "소설",
  POEM_ESSAY: "시·에세이",
  HUMANITIES: "인문",
  SOCIETY: "사회·정치",
  ECON_BIZ: "경제·경영",
  SELF_DEV: "자기계발",
  SCIENCE: "과학",
  HISTORY: "역사",
  ART: "예술·대중문화",
  IT: "IT·컴퓨터",
  TRAVEL_HOBBY: "여행·취미·건강",
  RELIGION: "종교",
  COMICS: "만화",
  CHILD_YA: "어린이·청소년",
  ETC: "기타",
};

export const categoryName = (code?: string | null) => (code ? CATEGORY_NAMES[code] || code : "");

/** 예스24 원본 분류("국내도서 > 어린이 > 그림책")에서 화면에 보일 분류 하나를 고른다. */
export function displayCategory(sourceCategory?: string | null, fallbackCode?: string | null): string {
  const parts = (sourceCategory || "")
    .split(">")
    .map((p) => p.trim())
    .filter(Boolean);
  const meaningful = parts.filter((p) => p !== "국내도서");
  return meaningful[1] || meaningful[0] || categoryName(fallbackCode) || "기타";
}

type AnyKidsBook = KidsBookSummary | KidsBookDetail | BookSummaryItem | BookDetailItem;

/** 키즈 도서 응답 → 기존 화면 컴포넌트(BookGrid·BookInfoHero 등)가 쓰는 Book 모양 */
export function bookFromApi(b: AnyKidsBook): Book {
  const detail = b as Partial<KidsBookDetail>;
  return {
    id: b.isbn13,
    bookid: b.isbn13,
    title: b.title,
    author: b.author,
    imgsrc: b.coverUrl,
    coverUrl: b.coverUrl,
    category: displayCategory(b.sourceCategory, b.categoryCode),
    pubDate: b.pubDate || undefined,
    publisher: b.publisher || undefined,
    description: detail.description || undefined,
    toc: detail.toc || undefined,
    rating: b.rating ?? undefined,
    purchaseUrl: b.buyUrl || undefined,
  };
}

/** 기록·찜 응답의 책(KidsBook) → Book. 예스24 조회에 실패하면 제목 등이 비어 있다. */
export function bookFromKidsBook(b: KidsBook): Book {
  const isbn = b.isbn13 || b.id;
  return {
    id: isbn,
    bookid: isbn,
    title: b.title || "",
    author: b.author || "",
    imgsrc: b.coverUrl || "",
    coverUrl: b.coverUrl || undefined,
    category: categoryName(b.category),
  };
}

/** 사서·문해력 처방 도서(KidsRecommendedBook·PrescribedBook) → Book */
export function bookFromRecommended(b: KidsRecommendedBook | PrescribedBook): Book {
  return {
    id: b.isbn13,
    bookid: b.isbn13,
    title: b.title || "",
    author: b.author || "",
    imgsrc: b.coverUrl || "",
    coverUrl: b.coverUrl || undefined,
    category: "",
    publisher: b.publisher || undefined,
    rating: b.rating ?? undefined,
    purchaseUrl: b.buyUrl || undefined,
  };
}
