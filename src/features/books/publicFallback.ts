import type { RecommendationTab } from "@shared/lib/constants";

/**
 * 키즈 도서 경로(/api/v1/kids/books*)를 못 쓸 때(비로그인 거절·서버 장애) 공개 검색으로 대체하는 규칙.
 * 이 파일은 타입만 가져온다(scripts/tests/public-book-fallback.test.mjs 가 그대로 변환해 시험한다).
 */

/** 공개 검색은 한 쪽에 10권이고 키즈 분류가 아닌 책을 빼야 해서 여러 쪽을 모은다 */
const PUBLIC_PAGES = [1, 2, 3];

/** 그대로 찾으면 성인 책이 대부분이거나 결과가 적은 검색어 */
const PUBLIC_QUERIES: Record<string, string> = {
  문학상: "어린이 문학상",
  "어린이 베스트셀러": "어린이",
};

/** 공개 순위에는 연령 구분이 없어 비슷한 검색어로 대신한다 */
const RANKING_AGE_QUERIES: Record<NonNullable<RecommendationTab["rankingAge"]>, string> = {
  child: "어린이",
  toddler: "유아 그림책",
  age_0_3: "보드북",
  age_4_6: "유아 그림책",
  grade_1_2: "초등 저학년",
  grade_5_6: "초등 고학년",
};

/** 비로그인 거절(401·403)과 서버 장애(5xx)만 대체한다. 요청 한도(429)·네트워크 오류는 더 불러도 나아지지 않는다 */
export function shouldUsePublicFallback(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" && (status === 401 || status === 403 || status >= 500);
}

export function publicQueryFor(tab: Pick<RecommendationTab, "query" | "rankingAge">): string {
  if (tab.rankingAge) return RANKING_AGE_QUERIES[tab.rankingAge];
  return tab.query ? PUBLIC_QUERIES[tab.query] || tab.query : "";
}

/** 여러 쪽을 함께 불러 키즈 분류만 쪽 순서대로 모은다. 일부 쪽의 실패는 넘기고, 모두 실패하면 오류를 던진다 */
export async function collectPublicBooks<T extends { isbn13: string }>(fetchPage: (page: number) => Promise<T[]>, isKids: (book: T) => boolean): Promise<T[]> {
  const results = await Promise.allSettled(PUBLIC_PAGES.map((page) => fetchPage(page)));
  const firstFailure = results.find((r) => r.status === "rejected");
  if (firstFailure && results.every((r) => r.status === "rejected")) throw firstFailure.reason;

  const byIsbn = new Map<string, T>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const book of result.value) {
      if (isKids(book) && !byIsbn.has(book.isbn13)) byIsbn.set(book.isbn13, book);
    }
  }
  return [...byIsbn.values()];
}
