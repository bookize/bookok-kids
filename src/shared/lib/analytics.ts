import { supabase } from "@shared/lib/supabase";
import { Capacitor } from "@capacitor/core";

export interface ServiceMeta {
    key: string;
    name: string;
}

// 경로별 서비스 매핑
export function getServiceInfo(pathname: string): ServiceMeta | null {
    if (!pathname) return null;
    
    // 관리자 페이지는 일반 사용자 서비스 통계에서 제외
    if (pathname.startsWith('/admin')) {
        return null;
    }

    if (pathname === '/') {
        return { key: 'home', name: '홈 피드' };
    }
    if (pathname.startsWith('/chat')) {
        return { key: 'chat', name: 'AI 독서 챗봇(콕이)' };
    }
    if (pathname.startsWith('/book')) {
        return { key: 'book', name: '도서 탐색 및 상세' };
    }
    if (pathname.startsWith('/search')) {
        return { key: 'search', name: '통합 도서 검색' };
    }
    if (pathname.startsWith('/solution')) {
        return { key: 'solution', name: '독서 진단 및 맞춤 솔루션' };
    }
    if (pathname.startsWith('/community')) {
        return { key: 'community', name: '커뮤니티' };
    }
    if (pathname.startsWith('/mypage')) {
        return { key: 'mypage', name: '마이페이지 & 자녀 관리' };
    }
    if (pathname.startsWith('/intro') || pathname.startsWith('/landing')) {
        return { key: 'landing', name: '온보딩 및 소개' };
    }
    if (pathname.startsWith('/recommend')) {
        return { key: 'concierge', name: 'AI 북 컨시어지' };
    }

    return { key: 'other', name: '기타 페이지' };
}

// 클라이언트 디바이스 환경 감지
export function getDeviceType(): string {
    if (typeof window === 'undefined') return 'desktop_web';
    
    if (Capacitor.isNativePlatform()) {
        const platform = Capacitor.getPlatform();
        if (platform === 'ios') return 'ios';
        if (platform === 'android') return 'android';
        return 'native_app';
    }

    const ua = navigator.userAgent.toLowerCase();
    const isMobile = /mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua);
    const isTablet = /ipad|android(?!.*mobile)|tablet/i.test(ua);

    if (isMobile) return 'mobile_web';
    if (isTablet) return 'tablet_web';
    return 'desktop_web';
}

// 브라우저/기기 식별용 익명 ID
export function getOrCreateAnonymousId(): string {
    if (typeof window === 'undefined') return 'server';
    const KEY = 'bookok_anon_id';
    let anonId = localStorage.getItem(KEY);
    if (!anonId) {
        anonId = 'anon_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem(KEY, anonId);
    }
    return anonId;
}

// 앱 세션 ID (브라우저 탭 세션 단위)
export function getOrCreateSessionId(): string {
    if (typeof window === 'undefined') return 'server';
    const KEY = 'bookok_session_id';
    let sessId = sessionStorage.getItem(KEY);
    if (!sessId) {
        sessId = 'sess_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
        sessionStorage.setItem(KEY, sessId);
    }
    return sessId;
}

// 세션 생성 또는 갱신
export async function touchSession(userId: string | null = null): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
        const sessionId = getOrCreateSessionId();
        const anonymousId = getOrCreateAnonymousId();
        const deviceType = getDeviceType();

        // 세션 초기화 또는 last_active_at 갱신
        const { error } = await supabase
            .from('app_sessions')
            .upsert({
                id: sessionId,
                user_id: userId || null,
                anonymous_id: anonymousId,
                device_type: deviceType,
                last_active_at: new Date().toISOString()
            }, { onConflict: 'id' });

        if (error) {
            // 에러 무시 (사용자 UX 방해 금지)
        }
    } catch {
        // Safe fail
    }
}

// 서비스 체류시간 기록
export async function recordServiceStay(
    service: ServiceMeta,
    path: string,
    durationSeconds: number,
    userId: string | null = null
): Promise<void> {
    if (typeof window === 'undefined' || durationSeconds <= 0) return;

    try {
        const sessionId = getOrCreateSessionId();
        const deviceType = getDeviceType();

        // 1. service_usage_logs 기록
        await supabase
            .from('service_usage_logs')
            .insert({
                session_id: sessionId,
                user_id: userId || null,
                service_key: service.key,
                service_name: service.name,
                path: path,
                duration_seconds: Math.max(1, Math.round(durationSeconds)),
                device_type: deviceType,
                started_at: new Date(Date.now() - durationSeconds * 1000).toISOString(),
                ended_at: new Date().toISOString()
            });

        // 2. app_sessions 누적 시간 및 last_active_at 갱신
        // DB RPC 호출 또는 raw 쿼리 대신 현재 세션의 기존 duration을 조회 후 누적
        const { data: currentSession } = await supabase
            .from('app_sessions')
            .select('total_duration_seconds, page_count')
            .eq('id', sessionId)
            .maybeSingle();

        const currentTotal = (currentSession?.total_duration_seconds || 0) + Math.round(durationSeconds);
        const currentPageCount = (currentSession?.page_count || 1) + 1;

        await supabase
            .from('app_sessions')
            .upsert({
                id: sessionId,
                user_id: userId || null,
                anonymous_id: getOrCreateAnonymousId(),
                device_type: deviceType,
                total_duration_seconds: currentTotal,
                page_count: currentPageCount,
                last_active_at: new Date().toISOString()
            }, { onConflict: 'id' });

    } catch (err) {
        console.warn('Analytics stay log error:', err);
    }
}


// ---------------------------------------------------------------------------
// GTM DataLayer & GA4 풀-퍼널 분석 엔진 (웹 전용, 아동 Privacy-First)
// ---------------------------------------------------------------------------
export type AppEnv = "production" | "preview" | "development";
export type ViewMode = "landing" | "app";
export type ChildAgeGroup = "none" | "infant" | "toddler" | "lower_elem" | "upper_elem";
export type LoginMethod = "google" | "kakao" | "apple" | "email";

export interface UtmParams {
    initial_utm_source?: string;
    initial_utm_medium?: string;
    initial_utm_campaign?: string;
    initial_utm_content?: string;
    initial_utm_term?: string;
}

export interface AnalyticsUserContext {
    userId: string | null;
    hasChildProfile: boolean;
    childAgeGroup: ChildAgeGroup;
    favoriteLibraryCount: number;
}

const UTM_STORAGE_KEY = "bookok_initial_utm";
const PENDING_LOGIN_METHOD_KEY = "bookok_pending_login_method";
const PII_BLOCKLIST = new Set([
    "email",
    "phone",
    "name",
    "child_name",
    "nickname",
    "birthdate",
    "review_text",
    "message",
    "content",
    "password",
]);

const userHashCache = new Map<string, string>();
let lastUserContextSnapshot: string | null = null;

declare global {
    interface Window {
        dataLayer?: Array<Record<string, unknown>>;
    }
}

export function isWebTrackingAllowed(pathname?: string): boolean {
    if (typeof window === "undefined") return false;
    if (Capacitor.isNativePlatform()) return false;
    const currentPath = pathname ?? window.location.pathname ?? "";
    if (currentPath.startsWith("/admin")) return false;
    return true;
}

export function getAppEnv(): AppEnv {
    if (typeof window === "undefined") return "development";
    const host = window.location.hostname.toLowerCase();
    if (host === "bookok.kr" || host === "www.bookok.kr") {
        return "production";
    }
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) {
        return "development";
    }
    return "preview";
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

function fallbackHash64(input: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        const ch = input.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch ^ (i & 0xff);
        h2 = Math.imul(h2, 0x01000193);
    }
    const hex1 = (h1 >>> 0).toString(16).padStart(8, "0");
    const hex2 = (h2 >>> 0).toString(16).padStart(8, "0");
    return `bk_${(hex1 + hex2).repeat(2).slice(0, 32)}`;
}

export async function hashUserId(rawUserId: string): Promise<string> {
    const cached = userHashCache.get(rawUserId);
    if (cached) return cached;

    let hashed: string;
    try {
        if (typeof window !== "undefined" && window.crypto?.subtle) {
            const encoded = new TextEncoder().encode(`bookok_uid_v1:${rawUserId}`);
            const digest = await window.crypto.subtle.digest("SHA-256", encoded);
            const hex = Array.from(new Uint8Array(digest))
                .map((b) => b.toString(16).padStart(2, "0"))
                .join("");
            hashed = `bk_${hex.slice(0, 32)}`;
        } else {
            hashed = fallbackHash64(`bookok_uid_v1:${rawUserId}`);
        }
    } catch {
        hashed = fallbackHash64(`bookok_uid_v1:${rawUserId}`);
    }

    userHashCache.set(rawUserId, hashed);
    return hashed;
}

export function captureUtmParams(search?: string): void {
    if (typeof window === "undefined") return;
    try {
        const existing = sessionStorage.getItem(UTM_STORAGE_KEY);
        if (existing) return;

        const queryStr = search !== undefined ? search : window.location.search;
        const params = new URLSearchParams(queryStr.startsWith("?") ? queryStr : `?${queryStr}`);
        const utm: UtmParams = {};
        const source = params.get("utm_source");
        const medium = params.get("utm_medium");
        const campaign = params.get("utm_campaign");
        const content = params.get("utm_content");
        const term = params.get("utm_term");

        if (source) utm.initial_utm_source = source.slice(0, 100);
        if (medium) utm.initial_utm_medium = medium.slice(0, 100);
        if (campaign) utm.initial_utm_campaign = campaign.slice(0, 100);
        if (content) utm.initial_utm_content = content.slice(0, 100);
        if (term) utm.initial_utm_term = term.slice(0, 100);

        if (Object.keys(utm).length > 0) {
            sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utm));
        }
    } catch {
        // sessionStorage 접근 불가 환경 무시
    }
}

export function getStoredUtmParams(): UtmParams {
    if (typeof window === "undefined") return {};
    try {
        const raw = sessionStorage.getItem(UTM_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as UtmParams;
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

export function sanitizeParams(params: Record<string, unknown> = {}): Record<string, unknown> {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined) continue;
        if (PII_BLOCKLIST.has(key.toLowerCase())) continue;
        clean[key] = value;
    }
    return clean;
}

export function pushDataLayer(payload: Record<string, unknown>, pathname?: string): void {
    if (!isWebTrackingAllowed(pathname)) return;
    try {
        const appEnv = getAppEnv();
        const enriched: Record<string, unknown> = {
            ...payload,
            app_env: appEnv,
            ...(appEnv !== "production" ? { debug_mode: true } : {}),
        };
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(enriched);
        if (appEnv === "development") {
            console.debug("[BookOk Analytics]", enriched);
        }
    } catch {
        // 분석 실패는 사용자 경험에 영향을 주지 않는다
    }
}

export async function setAnalyticsUserContext(ctx: AnalyticsUserContext): Promise<void> {
    if (!isWebTrackingAllowed()) return;
    try {
        const hashedId = ctx.userId ? await hashUserId(ctx.userId) : undefined;
        const userProperties = {
            is_logged_in: Boolean(ctx.userId),
            has_child_profile: ctx.hasChildProfile,
            child_age_group: ctx.childAgeGroup,
            favorite_library_count: Math.max(0, ctx.favoriteLibraryCount),
            device_type: getDeviceType(),
        };
        const snapshot = JSON.stringify({ user_id: hashedId ?? null, user_properties: userProperties });
        if (snapshot === lastUserContextSnapshot) return;
        lastUserContextSnapshot = snapshot;

        pushDataLayer({
            event: "user_context_update",
            ...(hashedId ? { user_id: hashedId } : { user_id: undefined }),
            user_properties: userProperties,
        });
    } catch {
        // Safe fail
    }
}

export function trackVirtualPageView({
    pathname,
    search = "",
    viewMode,
}: {
    pathname: string;
    search?: string;
    viewMode: ViewMode;
}): void {
    if (!isWebTrackingAllowed(pathname)) return;
    captureUtmParams(search);
    const service = getServiceInfo(pathname);
    const cleanSearch = search.replace(/^\?/, "");
    const pagePath = cleanSearch ? `${pathname}?${cleanSearch}` : pathname;
    pushDataLayer(
        {
            event: "virtual_page_view",
            page_path: pagePath,
            page_location: window.location.href,
            page_title: typeof document !== "undefined" ? document.title : "",
            service_key: service?.key || "other",
            view_mode: viewMode,
            device_type: getDeviceType(),
            ...getStoredUtmParams(),
        },
        pathname
    );
}

export function trackEvent(name: string, params: Record<string, unknown> = {}): void {
    if (!isWebTrackingAllowed()) return;
    pushDataLayer({
        event: name,
        ...sanitizeParams(params),
        device_type: getDeviceType(),
        ...getStoredUtmParams(),
    });
}

export function setPendingLoginMethod(method: LoginMethod): void {
    if (typeof window === "undefined") return;
    try {
        sessionStorage.setItem(PENDING_LOGIN_METHOD_KEY, method);
    } catch {
        // Ignore storage errors
    }
}

export function consumePendingLoginMethod(): LoginMethod | null {
    if (typeof window === "undefined") return null;
    try {
        const method = sessionStorage.getItem(PENDING_LOGIN_METHOD_KEY) as LoginMethod | null;
        if (method) {
            sessionStorage.removeItem(PENDING_LOGIN_METHOD_KEY);
            return method;
        }
        return null;
    } catch {
        return null;
    }
}
