/**
 * bookok-api(공용 백엔드) 호출 래퍼.
 *
 * - 주소: EXPO_PUBLIC_API_BASE_URL(끝 슬래시 제거) 또는 https://api.bookok.kr
 * - 경로는 /api/v1/* 정식 경로를 쓰고 끝에 / 를 붙이지 않는다.
 * - 로그인: setAuthTokenProvider 로 "Firebase ID 토큰을 돌려주는 함수"를 연결하면
 *   모든 요청에 Authorization: Bearer <token> 을 붙인다. 401 이면 forceRefresh 로 한 번 더 시도한다.
 * - 오류: 서버 형식 {"error", "field"?, "reason"?} 을 ApiError 로 바꾼다(429 는 reason·Retry-After 포함).
 *
 * 이 파일은 외부 모듈을 가져오지 않는다(scripts/tests/api-client.test.mjs 가 그대로 변환해 시험한다).
 * 화면·기능 코드는 `@shared/lib/api` 에서 가져온다(Firebase 토큰 연결과 PM 의 authFetch 가 함께 있다).
 */

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "https://api.bookok.kr";

const DEFAULT_TIMEOUT_MS = 30_000;

/* ───────────────────────── 토큰 주입 ───────────────────────── */

/** Firebase ID 토큰을 돌려준다. 로그인하지 않았으면 null. forceRefresh 면 새로 발급받는다(getIdToken(true)). */
export type AuthTokenProvider = (options?: { forceRefresh?: boolean }) => Promise<string | null>;
/** App Check 토큰(X-Firebase-AppCheck). 서버 모드가 enforce 가 되면 필요하다. */
export type AppCheckTokenProvider = () => Promise<string | null>;

let authTokenProvider: AuthTokenProvider | null = null;
let appCheckTokenProvider: AppCheckTokenProvider | null = null;

export function setAuthTokenProvider(provider: AuthTokenProvider | null): void {
  authTokenProvider = provider;
}

export function setAppCheckTokenProvider(provider: AppCheckTokenProvider | null): void {
  appCheckTokenProvider = provider;
}

/** 이미지처럼 fetch 밖에서 인증 헤더가 필요한 곳(expo-image source.headers)에 쓴다. */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const token = authTokenProvider ? await authTokenProvider() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const appCheck = appCheckTokenProvider ? await appCheckTokenProvider().catch(() => null) : null;
  if (appCheck) headers["X-Firebase-AppCheck"] = appCheck;
  return headers;
}

/* ───────────────────────── URL ───────────────────────── */

export type QueryValue = string | number | boolean | null | undefined;

/** 경로 템플릿의 {name} 을 값으로 채운다(값은 URL 인코딩) */
export function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === null || value === "") throw new Error(`경로 변수 ${name} 이(가) 없습니다: ${template}`);
    return encodeURIComponent(String(value));
  });
}

/** API 경로(/api/v1/...)를 전체 주소로 바꾼다. 끝 슬래시는 떼고, 값이 없는 쿼리는 뺀다. */
export function apiUrl(path: string, query?: Record<string, QueryValue>): string {
  if (!path) return path;
  // 전체 주소는 그대로 둔다(authFetch 호환)
  if (/^https?:\/\//.test(path) && !query) return path;
  const [rawPath, rawSearch] = path.split("?");
  let pathname = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");

  const params = new URLSearchParams(rawSearch || "");
  for (const [key, value] of Object.entries(query || {})) {
    if (value === null || value === undefined || value === "") continue;
    params.append(key, String(value));
  }
  const search = params.toString();
  return `${API_BASE_URL}${pathname}${search ? `?${search}` : ""}`;
}

/* ───────────────────────── 오류 ───────────────────────── */

export type RateLimitReason = "minute" | "daily" | "global";

/**
 * 서버 오류 본문 {"error": code, "field"?, "reason"?} 을 담는다.
 * 네트워크 오류는 code "network", 시간 초과는 "timeout", 토큰이 없으면 status 401·code "unauthorized".
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;
  readonly reason?: string;
  /** 429·503 의 Retry-After(초) */
  readonly retryAfter?: number;

  constructor(status: number, code: string, extra: { field?: string | null; reason?: string | null; retryAfter?: number; message?: string } = {}) {
    super(extra.message || `${status} ${code}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    if (extra.field) this.field = extra.field;
    if (extra.reason) this.reason = extra.reason;
    if (extra.retryAfter !== undefined) this.retryAfter = extra.retryAfter;
  }

  /** 키즈 API 를 아직 켜지 않았거나(KIDS_CLOUDSQL_ENABLED) 외부 API 장애 */
  get isUnavailable(): boolean {
    return this.status === 503;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

/** 화면 토스트용 문구. 서버 code 별 안내가 따로 있으면 화면에서 먼저 고른다. */
export function apiErrorMessage(err: unknown, fallback = "잠시 후 다시 시도해 주세요."): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.status === 429) {
    if (err.reason === "daily") return "오늘 이용할 수 있는 횟수를 모두 썼어요. 내일 다시 이용해 주세요.";
    if (err.reason === "global") return "오늘은 요청이 많아 마감됐어요. 내일 다시 이용해 주세요.";
    return "요청이 많아요. 잠시 후 다시 시도해 주세요.";
  }
  if (err.status === 503) return "서비스를 잠시 이용할 수 없어요. 잠시 후 다시 시도해 주세요.";
  if (err.status === 401) return "로그인이 필요해요. 다시 로그인해 주세요.";
  if (err.code === "account_deleted") return "탈퇴 처리 중인 계정이에요.";
  if (err.code === "community_terms_required") return "커뮤니티 이용 규약에 동의해야 글과 댓글을 쓸 수 있어요.";
  if (err.code === "network") return "네트워크 연결을 확인해 주세요.";
  if (err.code === "timeout") return "응답이 늦어지고 있어요. 다시 시도해 주세요.";
  return fallback;
}

/** 탈퇴(DELETE /api/v1/me) 오류 안내 문구. 서버 code 문자열만 보고 고른다(상태 코드와 무관). */
export function accountDeletionErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "reauth_required") return "보안을 위해 다시 로그인한 뒤 탈퇴해 주세요.";
    if (err.code === "invalid_input" && err.field === "appleAuthorizationCode") return "Apple 인증이 만료됐어요. 다시 시도해 주세요.";
    if (err.code === "account_deleted") return "이미 탈퇴 처리 중인 계정이에요.";
    return apiErrorMessage(err, "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (err instanceof Error) return err.message;
  return "알 수 없는 오류";
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

export async function toApiError(res: Response): Promise<ApiError> {
  let body: { error?: unknown; field?: unknown; reason?: unknown } = {};
  try {
    const text = await res.text();
    if (text) body = JSON.parse(text);
  } catch {
    // JSON 이 아닌 오류 본문(프록시 오류 페이지 등)
  }
  const code = typeof body.error === "string" && body.error ? body.error : `http_${res.status}`;
  return new ApiError(res.status, code, {
    field: typeof body.field === "string" ? body.field : undefined,
    reason: typeof body.reason === "string" ? body.reason : undefined,
    retryAfter: parseRetryAfter(res.headers.get("Retry-After")),
  });
}

/* ───────────────────────── 요청 ───────────────────────── */

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  /** JSON 으로 보낼 본문 */
  body?: unknown;
  /** 파일 그대로 보낼 본문(이미지 올리기). contentType 과 함께 쓴다 */
  rawBody?: Blob | ArrayBuffer | Uint8Array;
  contentType?: string;
  /** 로그인 토큰을 붙인다(기본 true). 공개 경로만 false. "optional" 은 토큰이 있으면 붙이고 없으면 그냥 보낸다 */
  auth?: boolean | "optional";
  signal?: AbortSignal;
  timeoutMs?: number;
}

async function buildHeaders(opts: ApiRequestOptions, forceRefresh: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.rawBody !== undefined) headers["Content-Type"] = opts.contentType || "application/octet-stream";
  else if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  if (opts.auth !== false) {
    const token = authTokenProvider ? await authTokenProvider(forceRefresh ? { forceRefresh: true } : undefined) : null;
    if (!token && opts.auth !== "optional") throw new ApiError(401, "unauthorized", { message: "로그인 토큰이 없습니다" });
    if (token) headers.Authorization = `Bearer ${token}`;
    const appCheck = appCheckTokenProvider ? await appCheckTokenProvider().catch(() => null) : null;
    if (appCheck) headers["X-Firebase-AppCheck"] = appCheck;
  }
  return headers;
}

async function send(url: string, opts: ApiRequestOptions, headers: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    return await fetch(url, {
      method: opts.method || "GET",
      headers,
      body: opts.rawBody !== undefined ? (opts.rawBody as BodyInit) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    if (controller.signal.aborted) throw new ApiError(0, "timeout");
    throw new ApiError(0, "network", { message: err instanceof Error ? err.message : String(err) });
  } finally {
    clearTimeout(timeout);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * bookok-api 를 부른다. 성공하면 JSON 본문(204·빈 본문이면 undefined), 실패하면 ApiError 를 던진다.
 * 401 이면 토큰을 새로 받아 한 번만 다시 보낸다.
 */
export async function apiRequest<T = void>(path: string, opts: ApiRequestOptions = {}): Promise<T> {
  const url = apiUrl(path, opts.query);
  const headers = await buildHeaders(opts, false);
  let res = await send(url, opts, headers);
  // 토큰 없이 보낸 요청(비로그인)은 새로 받을 토큰이 없어 다시 보내지 않는다
  if (res.status === 401 && headers.Authorization) {
    res = await send(url, opts, await buildHeaders(opts, true));
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
