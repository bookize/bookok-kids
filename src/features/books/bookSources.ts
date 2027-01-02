import { bookFromApi, getKidsBook, getKidsRankings, getPublicKidsBook, isKidsCategory, searchKidsBooks, searchPublicBooks } from "@shared/api/books";
import { getChildRecommendations } from "@shared/api/librarian";
import type { RecommendationTab } from "@shared/lib/constants";
import type { QueryOf } from "@shared/api/client";
import type { Book } from "@shared/types";
import { collectPublicBooks, publicQueryFor, shouldUsePublicFallback } from "./publicFallback";

/** 정렬(계약의 자녀 맞춤 추천 sort 값과 같다) */
export type BookSort = NonNullable<QueryOf<"/api/v1/kids/children/{child_id}/recommendations">["sort"]>;

const byPubDateDesc = (a: Book, b: Book) => (b.pubDate || "").localeCompare(a.pubDate || "");

const sortBooks = (books: Book[], sort: BookSort) => (sort === "latest" ? [...books].sort(byPubDateDesc) : books);

/** 키즈 경로로 부르고, 비로그인 거절·서버 장애면 공개 검색을 키즈 분류로 걸러 대신 보여준다 */
async function withPublicFallback(tab: Pick<RecommendationTab, "query" | "rankingAge">, sort: BookSort, load: () => Promise<Book[]>): Promise<Book[]> {
  try {
    return await load();
  } catch (err) {
    if (!shouldUsePublicFallback(err)) throw err;
    const query = publicQueryFor(tab);
    const items = await collectPublicBooks(
      async (page) => (await searchPublicBooks(query, page)).items,
      (b) => isKidsCategory(b.sourceCategory),
    );
    return sortBooks(items.map(bookFromApi), sort);
  }
}

/** 키즈 도서 검색 결과. 인기순은 예스24 검색 순서 그대로, 최신순은 출간일로 다시 정렬한다 */
export async function fetchKidsSearchBooks(query: string, sort: BookSort = "popular"): Promise<Book[]> {
  return withPublicFallback({ query }, sort, async () => sortBooks((await searchKidsBooks(query)).items.map(bookFromApi), sort));
}

/** 홈 '더보기' 탭 하나의 목록(검색어 또는 연령별 베스트셀러·신간) */
export async function fetchTabBooks(tab: RecommendationTab, sort: BookSort = "popular"): Promise<Book[]> {
  const age = tab.rankingAge;
  if (age) {
    return withPublicFallback({ rankingAge: age }, sort, async () => (await getKidsRankings({ kind: sort === "latest" ? "new" : "bestseller", age })).items.map(bookFromApi));
  }
  return tab.query ? fetchKidsSearchBooks(tab.query, sort) : [];
}

/** 도서 상세. 로그인 전이거나 키즈 경로를 못 쓰면(목록과 같은 기준) 공개 상세를 키즈 분류로 걸러 쓴다. 키즈 도서가 아니면 null */
export async function fetchBookDetail(isbn: string, isLoggedIn: boolean) {
  if (!isLoggedIn) return getPublicKidsBook(isbn);
  try {
    return await getKidsBook(isbn);
  } catch (err) {
    if (!shouldUsePublicFallback(err)) throw err;
    return getPublicKidsBook(isbn);
  }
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
