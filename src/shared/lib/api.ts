import { supabaseAnonKey } from "./supabase";

/**
 * 키즈 웹 서버(www.bookok.kr)의 API 경로. 앱은 항상 이 주소를 부른다(웹의 상대 경로 대신).
 * 끝 슬래시를 붙여 308 리다이렉트를 피한다(기존 웹 규칙과 같음).
 */
const API_BASE_URL = "https://www.bookok.kr";

export function apiUrl(path: string): string {
  if (!path) return path;
  const [pathname, search] = path.split("?");
  let normalized = pathname;
  if (normalized && !normalized.endsWith("/") && !normalized.split("/").pop()?.includes(".")) normalized = `${normalized}/`;
  return `${API_BASE_URL}${normalized}${search ? `?${search}` : ""}`;
}

/**
 * fetch 래퍼. Supabase Edge Function(`/functions/v1/`) 호출이면 apikey·Authorization 헤더를 채운다.
 * 응답 모양은 기존 웹 코드(`{ ok, status, json() }`)와 호환된다.
 */
export async function safeFetch(url: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (url.includes("/functions/v1/")) {
    if (!headers.apikey) headers.apikey = supabaseAnonKey;
    if (!headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${supabaseAnonKey}`;
  }
  return fetch(url, { ...options, headers });
}
