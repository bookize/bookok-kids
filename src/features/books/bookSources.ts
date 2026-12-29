import { ApiError } from "@shared/lib/api";
import { bookFromApi, getKidsRankings, searchKidsBooks } from "@shared/api/books";
import { getChildRecommendations } from "@shared/api/librarian";
import type { RecommendationTab } from "@shared/lib/constants";
import type { QueryOf } from "@shared/api/client";
import type { Book } from "@shared/types";

/** 정렬(계약의 자녀 맞춤 추천 sort 값과 같다) */
export type BookSort = NonNullable<QueryOf<"/api/v1/kids/children/{child_id}/recommendations">["sort"]>;

const byPubDateDesc = (a: Book, b: Book) => (b.pubDate || "").localeCompare(a.pubDate || "");

/** 키즈 도서 검색 결과. 인기순은 예스24 검색 순서 그대로, 최신순은 출간일로 다시 정렬한다 */
export async function fetchKidsSearchBooks(query: string, sort: BookSort = "popular"): Promise<Book[]> {
  const res = await searchKidsBooks(query);
  const books = res.items.map(bookFromApi);
  return sort === "latest" ? [...books].sort(byPubDateDesc) : books;
}

/** 홈 '더보기' 탭 하나의 목록(검색어 또는 연령별 베스트셀러·신간) */
export async function fetchTabBooks(tab: RecommendationTab, sort: BookSort = "popular"): Promise<Book[]> {
  if (tab.rankingAge) {
    const res = await getKidsRankings({ kind: sort === "latest" ? "new" : "bestseller", age: tab.rankingAge });
    return res.items.map(bookFromApi);
  }
  return tab.query ? fetchKidsSearchBooks(tab.query, sort) : [];
}

export interface ChildPicks {
  /** interests: 관심사별 묶음, age: 연령 기준 한 묶음 */
  basis: "interests" | "age";
  groups: { interestId: string | null; label: string; books: Book[] }[];
}

/** 자녀 맞춤 추천(서버가 자녀 관심사·나이를 읽는다). 관심사가 없을 때만 sort 가 쓰인다 */
export async function fetchChildPicks(childId: string | number, sort: BookSort = "popular"): Promise<ChildPicks> {
  const res = await getChildRecommendations(childId, sort);
  return {
    basis: res.basis,
    groups: res.groups.map((g) => ({ interestId: g.interestId, label: g.label, books: g.books.map(bookFromApi) })),
  };
}

/** 로그인이 필요해 못 불러온 경우(비로그인) */
export const isLoginRequired = (err: unknown) => err instanceof ApiError && err.status === 401;
