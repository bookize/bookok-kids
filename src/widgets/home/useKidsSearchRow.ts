import { useCallback, useEffect, useState } from "react";
import type { Book } from "@shared/types";
import { fetchKidsSearchBooks, type BookSort } from "@features/books/bookSources";
import { ApiError } from "@shared/lib/api";

/** 홈 한 줄에 보이는 권수 */
export const HOME_ROW_SIZE = 8;

export const logFetchError = (label: string, e: unknown) => console.warn(label, e instanceof ApiError ? `${e.status} ${e.code}` : e);

/** 홈의 검색어 기반 도서 줄(사서 추천·수상작). ready 는 로그인 확인이 끝났는지, userId 가 바뀌면 다시 불러온다 */
export function useKidsSearchRow(query: string, sort: BookSort, ready: boolean, userId?: string) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFailed(false);
      try {
        const list = await fetchKidsSearchBooks(query, sort);
        if (!cancelled) setBooks(list.slice(0, HOME_ROW_SIZE));
      } catch (e) {
        if (cancelled) return;
        logFetchError(`Home books error (${query}):`, e);
        setBooks([]);
        setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [query, sort, ready, userId, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { books, loading, failed, retry };
}
