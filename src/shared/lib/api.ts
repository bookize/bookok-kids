import { getFirebaseIdToken } from "./firebase";
import { supabaseAnonKey } from "./supabase";

/**
 * 북콕 통합 백엔드(bookok-api) 기본 주소.
 * 개발·테스트 시 EXPO_PUBLIC_API_BASE_URL 환경변수로 덮어쓸 수 있다.
 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "https://api.bookok.kr").replace(/\/$/, "");

export function apiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export interface ApiFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  /** true면 로그인 상태가 아닐 때 요청 전에 오류를 던진다. */
  requireAuth?: boolean;
  /** 401 응답 시 토큰 강제 갱신 후 1회 재시도할지 여부 (기본 true) */
  retryOn401?: boolean;
}

/**
 * bookok-api 공용 fetch 래퍼.
 * Firebase ID 토큰이 있으면 `Authorization: Bearer <token>` 헤더를 자동으로 붙인다.
 */
export async function authFetch(pathOrUrl: string, options: ApiFetchOptions = {}): Promise<Response> {
  const { requireAuth = false, retryOn401 = true, ...fetchOpts } = options;
  const url = apiUrl(pathOrUrl);

  const buildHeaders = async (forceRefresh: boolean): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { ...(fetchOpts.headers || {}) };
    if (fetchOpts.body && !headers["Content-Type"] && !headers["content-type"]) {
      headers["Content-Type"] = "application/json";
    }
    const token = await getFirebaseIdToken(forceRefresh);
    if (!token && requireAuth) {
      throw new Error("로그인이 필요합니다. 다시 로그인해 주세요.");
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const res = await fetch(url, { ...fetchOpts, headers: await buildHeaders(false) });
  if (res.status === 401 && retryOn401) {
    const refreshedToken = await getFirebaseIdToken(true);
    if (refreshedToken) {
      const headers: Record<string, string> = { ...(fetchOpts.headers || {}) };
      if (fetchOpts.body && !headers["Content-Type"] && !headers["content-type"]) {
        headers["Content-Type"] = "application/json";
      }
      headers.Authorization = `Bearer ${refreshedToken}`;
      return fetch(url, { ...fetchOpts, headers });
    }
  }
  return res;
}

/**
 * 전환기용 fetch 래퍼.
 * - Supabase Edge Function(`/functions/v1/`) 호출이면 apikey·Authorization 헤더를 채운다.
 * - bookok-api 호출이면 `authFetch`를 사용한다.
 */
export async function safeFetch(url: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (url.includes("/functions/v1/")) {
    if (!headers.apikey) headers.apikey = supabaseAnonKey;
    if (!headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${supabaseAnonKey}`;
    return fetch(url, { ...options, headers });
  }
  return authFetch(url, options);
}
