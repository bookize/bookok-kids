/**
 * 분석 모듈(앱용). 기존 웹 코드와 같은 함수 이름을 유지한다.
 *
 * - GTM·GA4(dataLayer) 이벤트는 기존 Capacitor 앱에서도 꺼져 있었다(`isWebTrackingAllowed`가 네이티브에서 false).
 *   그래서 `trackEvent` 등은 앱에서 아무것도 보내지 않는다. GA4 는 Firebase Analytics 로 붙일 예정이다(전환 계획 §5.1).
 * - 관리자 통계용 세션·체류 기록(`app_sessions`, `service_usage_logs`)은 기존 앱과 같이 Supabase 에 남긴다.
 */
import { Platform } from "react-native";
import { supabase } from "./supabase";
import { storage } from "./storage";

export interface ServiceMeta {
  key: string;
  name: string;
}

export type AppEnv = "production" | "preview" | "development";
export type ViewMode = "landing" | "app";
export type ChildAgeGroup = "none" | "infant" | "toddler" | "lower_elem" | "upper_elem";
export type LoginMethod = "google" | "kakao" | "apple" | "email";

export interface AnalyticsUserContext {
  userId: string | null;
  hasChildProfile: boolean;
  childAgeGroup: ChildAgeGroup;
  favoriteLibraryCount: number;
}

/** 경로별 서비스 매핑(관리자 통계 분류) */
export function getServiceInfo(pathname: string): ServiceMeta | null {
  if (!pathname) return null;
  if (pathname === "/") return { key: "home", name: "홈 피드" };
  if (pathname.startsWith("/chat")) return { key: "chat", name: "AI 독서 챗봇(콕이)" };
  if (pathname.startsWith("/book")) return { key: "book", name: "도서 탐색 및 상세" };
  if (pathname.startsWith("/search")) return { key: "search", name: "통합 도서 검색" };
  if (pathname.startsWith("/solution")) return { key: "solution", name: "독서 진단 및 맞춤 솔루션" };
  if (pathname.startsWith("/community")) return { key: "community", name: "커뮤니티" };
  if (pathname.startsWith("/mypage")) return { key: "mypage", name: "마이페이지 & 자녀 관리" };
  return { key: "other", name: "기타 페이지" };
}

export function getDeviceType(): string {
  return Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "mobile_web";
}

export function getOrCreateAnonymousId(): string {
  const KEY = "anon_id";
  let id = storage.getItemSync(KEY);
  if (!id) {
    id = `anon_${Math.random().toString(36).substring(2, 10)}_${Date.now().toString(36)}`;
    storage.setItem(KEY, id);
  }
  return id;
}

/** 앱 실행 단위 세션 ID(기기에 저장하지 않음) */
const SESSION_ID = `sess_${Math.random().toString(36).substring(2, 9)}_${Date.now().toString(36)}`;
export function getOrCreateSessionId(): string {
  return SESSION_ID;
}

export async function touchSession(userId: string | null = null): Promise<void> {
  try {
    await supabase.from("app_sessions").upsert(
      { id: SESSION_ID, user_id: userId || null, anonymous_id: getOrCreateAnonymousId(), device_type: getDeviceType(), last_active_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  } catch {
    // 분석 실패는 사용자 흐름을 막지 않는다
  }
}

export async function recordServiceStay(service: ServiceMeta, path: string, durationSeconds: number, userId: string | null = null): Promise<void> {
  if (durationSeconds <= 0) return;
  try {
    const deviceType = getDeviceType();
    await supabase.from("service_usage_logs").insert({
      session_id: SESSION_ID,
      user_id: userId || null,
      service_key: service.key,
      service_name: service.name,
      path,
      duration_seconds: Math.max(1, Math.round(durationSeconds)),
      device_type: deviceType,
      started_at: new Date(Date.now() - durationSeconds * 1000).toISOString(),
      ended_at: new Date().toISOString(),
    });
    const { data } = await supabase.from("app_sessions").select("total_duration_seconds, page_count").eq("id", SESSION_ID).maybeSingle();
    await supabase.from("app_sessions").upsert(
      {
        id: SESSION_ID,
        user_id: userId || null,
        anonymous_id: getOrCreateAnonymousId(),
        device_type: deviceType,
        total_duration_seconds: (data?.total_duration_seconds || 0) + Math.round(durationSeconds),
        page_count: (data?.page_count || 1) + 1,
        last_active_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  } catch {
    // 분석 실패는 무시
  }
}

export function getAppEnv(): AppEnv {
  return __DEV__ ? "development" : "production";
}

export function mapChildAgeGroup(child?: { age?: number; type?: string } | null): ChildAgeGroup {
  if (!child) return "none";
  const age = typeof child.age === "number" && Number.isFinite(child.age) ? child.age : null;
  if (age !== null) {
    if (age <= 4) return "infant";
    if (age <= 7) return "toddler";
    if (age <= 10) return "lower_elem";
    return "upper_elem";
  }
  const type = child.type || "";
  if (type.includes("영아")) return "infant";
  if (type.includes("유아")) return "toddler";
  if (type.includes("저학년")) return "lower_elem";
  if (type.includes("고학년")) return "upper_elem";
  return "none";
}

/* ── 이벤트(앱에서는 보내지 않음, 이름·인자 호환용) ── */

export function trackEvent(name: string, params: Record<string, unknown> = {}): void {
  if (__DEV__) console.debug("[analytics]", name, params);
}

export function trackVirtualPageView(_args: { path: string; title?: string; viewMode?: ViewMode }): void {
  // GA4 연결 전까지 보내지 않는다
}

export async function setAnalyticsUserContext(_ctx: AnalyticsUserContext): Promise<void> {
  // GA4 연결 전까지 보내지 않는다
}

let pendingLoginMethod: LoginMethod | null = null;
export function setPendingLoginMethod(method: LoginMethod): void {
  pendingLoginMethod = method;
}
export function consumePendingLoginMethod(): LoginMethod | null {
  const m = pendingLoginMethod;
  pendingLoginMethod = null;
  return m;
}
