/**
 * 분석 모듈(앱용). 기존 웹 코드와 같은 함수 이름을 유지한다.
 *
 * - GTM·GA4(dataLayer) 이벤트는 기존 Capacitor 앱에서도 꺼져 있었다(`isWebTrackingAllowed`가 네이티브에서 false).
 *   그래서 `trackEvent` 등은 앱에서 아무것도 보내지 않는다. GA4 는 Firebase Analytics 로 붙일 예정이다(전환 계획 §5.1).
 * - 관리자 통계용 세션·체류 기록(`app_sessions`, `service_usage_logs`)은 bookok-api 전환으로 폐기된 테이블이라 남기지 않는다.
 */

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
