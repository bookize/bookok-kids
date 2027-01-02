// src/shared/lib/apiClient.ts(bookok-api 호출 래퍼) 단위 테스트.
// TS 원본을 typescript.transpileModule 로 변환해 임시 파일로 불러온다(외부 import 가 없는 파일이라 가능).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

async function loadApi(env = {}) {
  const source = await readFile(join(ROOT, "src/shared/lib/apiClient.ts"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const dir = await mkdtemp(join(tmpdir(), "bookok-api-test-"));
  const file = join(dir, `api-${Math.random().toString(36).slice(2)}.mjs`);
  await writeFile(file, outputText);
  const prev = process.env.EXPO_PUBLIC_API_BASE_URL;
  if ("EXPO_PUBLIC_API_BASE_URL" in env) process.env.EXPO_PUBLIC_API_BASE_URL = env.EXPO_PUBLIC_API_BASE_URL;
  else delete process.env.EXPO_PUBLIC_API_BASE_URL;
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    if (prev === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
    else process.env.EXPO_PUBLIC_API_BASE_URL = prev;
  }
}

/** fetch 를 바꿔 끼우고 요청을 기록한다. responses 는 차례로 돌려줄 Response 들. */
function mockFetch(...responses) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, init, headers: init.headers || {} });
    const next = responses.length > 1 ? responses.shift() : responses[0];
    if (next instanceof Error) throw next;
    return typeof next === "function" ? next() : next.clone();
  };
  return calls;
}

const json = (status, body, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

let api;
beforeEach(async () => {
  api = await loadApi();
});

test("기본 주소는 https://api.bookok.kr 이고 끝 슬래시를 붙이지 않는다", () => {
  assert.equal(api.API_BASE_URL, "https://api.bookok.kr");
  assert.equal(api.apiUrl("/api/v1/kids/children"), "https://api.bookok.kr/api/v1/kids/children");
  assert.equal(api.apiUrl("/api/v1/kids/children/"), "https://api.bookok.kr/api/v1/kids/children");
  assert.equal(api.apiUrl("api/v1/me"), "https://api.bookok.kr/api/v1/me");
  // authFetch 호환: 전체 주소는 그대로
  assert.equal(api.apiUrl("https://example.com/x/"), "https://example.com/x/");
});

test("EXPO_PUBLIC_API_BASE_URL 의 끝 슬래시를 뗀다", async () => {
  const custom = await loadApi({ EXPO_PUBLIC_API_BASE_URL: "http://localhost:8000/" });
  assert.equal(custom.API_BASE_URL, "http://localhost:8000");
  assert.equal(custom.apiUrl("/api/v1/me"), "http://localhost:8000/api/v1/me");
});

test("쿼리는 값이 있는 것만 붙이고 경로에는 슬래시를 붙이지 않는다", () => {
  assert.equal(
    api.apiUrl("/api/v1/kids/posts", { sort: "latest", category: "자유게시판", q: undefined, page: 2, cursor: null, empty: "" }),
    "https://api.bookok.kr/api/v1/kids/posts?sort=latest&category=%EC%9E%90%EC%9C%A0%EA%B2%8C%EC%8B%9C%ED%8C%90&page=2",
  );
  assert.equal(api.apiUrl("/api/v1/books/9791100000000/libraries", { region: "11230" }), "https://api.bookok.kr/api/v1/books/9791100000000/libraries?region=11230");
});

test("주입한 토큰을 Authorization: Bearer 로 붙이고 JSON 본문을 보낸다", async () => {
  api.setAuthTokenProvider(async () => "id-token-1");
  const calls = mockFetch(json(201, { id: 7, name: "가" }));
  const res = await api.apiRequest("/api/v1/kids/children", { method: "POST", body: { name: "가", guardianConsentVersion: "v1" } });
  assert.deepEqual(res, { id: 7, name: "가" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.bookok.kr/api/v1/kids/children");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].headers.Authorization, "Bearer id-token-1");
  assert.equal(calls[0].headers["Content-Type"], "application/json");
  assert.equal(calls[0].init.body, JSON.stringify({ name: "가", guardianConsentVersion: "v1" }));
  assert.equal(calls[0].headers.apikey, undefined, "Supabase anon key 헤더를 보내지 않는다");
});

test("App Check 토큰이 있으면 X-Firebase-AppCheck 를 붙인다", async () => {
  api.setAuthTokenProvider(async () => "t");
  api.setAppCheckTokenProvider(async () => "ac");
  const calls = mockFetch(json(200, []));
  await api.apiRequest("/api/v1/kids/children");
  assert.equal(calls[0].headers["X-Firebase-AppCheck"], "ac");
});

test("토큰이 없으면 요청하지 않고 401 unauthorized 를 던진다", async () => {
  api.setAuthTokenProvider(null);
  const calls = mockFetch(json(200, {}));
  await assert.rejects(api.apiRequest("/api/v1/me"), (err) => err instanceof api.ApiError && err.status === 401 && err.code === "unauthorized");
  assert.equal(calls.length, 0);
});

test("auth: false 면 토큰 없이 보낸다", async () => {
  api.setAuthTokenProvider(null);
  const calls = mockFetch(json(200, { status: "ok", baseDate: "2026-12-21", libraries: [] }));
  await api.apiRequest("/api/v1/books/9791100000000/libraries", { auth: false, query: { region: "11230" } });
  assert.equal(calls[0].headers.Authorization, undefined);
});

test('auth: "optional" 이면 토큰이 없어도 보내고, 401 이어도 다시 보내지 않는다', async () => {
  api.setAuthTokenProvider(async () => null);
  const ok = mockFetch(json(200, { items: [] }));
  assert.deepEqual(await api.apiRequest("/api/v1/kids/books", { auth: "optional" }), { items: [] });
  assert.equal(ok[0].headers.Authorization, undefined);

  const denied = mockFetch(json(401, { error: "unauthorized" }));
  await assert.rejects(api.apiRequest("/api/v1/kids/books", { auth: "optional" }), (err) => err.status === 401);
  assert.equal(denied.length, 1);
});

test('auth: "optional" 이면 비로그인이어도 App Check 토큰을 붙인다', async () => {
  api.setAuthTokenProvider(async () => null);
  api.setAppCheckTokenProvider(async () => "ac");
  const calls = mockFetch(json(200, { items: [] }));
  await api.apiRequest("/api/v1/kids/books", { auth: "optional" });
  assert.equal(calls[0].headers["X-Firebase-AppCheck"], "ac");
});

test('auth: "optional" 이면 토큰이 있을 때 붙이고 401 이면 새 토큰으로 다시 보낸다', async () => {
  api.setAuthTokenProvider(async (opts) => (opts?.forceRefresh ? "fresh" : "stale"));
  const calls = mockFetch(json(401, { error: "unauthorized" }), json(200, { items: [] }));
  await api.apiRequest("/api/v1/kids/books", { auth: "optional" });
  assert.equal(calls[0].headers.Authorization, "Bearer stale");
  assert.equal(calls[1].headers.Authorization, "Bearer fresh");
});

test("401 이면 forceRefresh 로 새 토큰을 받아 한 번만 다시 보낸다", async () => {
  const asked = [];
  api.setAuthTokenProvider(async (opts) => {
    asked.push(Boolean(opts?.forceRefresh));
    return opts?.forceRefresh ? "fresh" : "stale";
  });
  const calls = mockFetch(json(401, { error: "unauthorized" }), json(200, { id: "u1" }));
  const me = await api.apiRequest("/api/v1/me");
  assert.deepEqual(me, { id: "u1" });
  assert.deepEqual(asked, [false, true]);
  assert.equal(calls[1].headers.Authorization, "Bearer fresh");
});

test("다시 보내도 401 이면 ApiError(401) 를 던진다", async () => {
  api.setAuthTokenProvider(async () => "t");
  const calls = mockFetch(json(401, { error: "unauthorized" }));
  await assert.rejects(api.apiRequest("/api/v1/me"), (err) => err.status === 401 && err.code === "unauthorized" && err.isUnauthorized);
  assert.equal(calls.length, 2);
});

test("400 오류는 error·field 를 담는다", async () => {
  api.setAuthTokenProvider(async () => "t");
  mockFetch(json(400, { error: "invalid_input", field: "endDate" }));
  await assert.rejects(api.apiRequest("/api/v1/kids/children/1/reading-goals", { method: "POST", body: {} }), (err) => {
    assert.ok(api.isApiError(err));
    assert.equal(err.status, 400);
    assert.equal(err.code, "invalid_input");
    assert.equal(err.field, "endDate");
    return true;
  });
});

test("429 오류는 reason 과 Retry-After 를 담고 안내 문구를 고른다", async () => {
  api.setAuthTokenProvider(async () => "t");
  mockFetch(json(429, { error: "rate_limited", reason: "daily" }, { "Retry-After": "120" }));
  const err = await api.apiRequest("/api/v1/kids/librarian/messages", { method: "POST", body: { message: "안녕" } }).catch((e) => e);
  assert.equal(err.status, 429);
  assert.equal(err.isRateLimited, true);
  assert.equal(err.code, "rate_limited");
  assert.equal(err.reason, "daily");
  assert.equal(err.retryAfter, 120);
  assert.match(api.apiErrorMessage(err), /내일/);
});

test("503(키즈 API 꺼짐)은 isUnavailable 로 알린다", async () => {
  api.setAuthTokenProvider(async () => "t");
  mockFetch(json(503, { error: "upstream_unavailable" }));
  const err = await api.apiRequest("/api/v1/kids/children").catch((e) => e);
  assert.equal(err.status, 503);
  assert.equal(err.code, "upstream_unavailable");
  assert.equal(err.isUnavailable, true);
  assert.match(api.apiErrorMessage(err), /잠시/);
});

test("JSON 이 아닌 오류 본문은 http_<status> 코드가 된다", async () => {
  api.setAuthTokenProvider(async () => "t");
  mockFetch(() => new Response("<html>bad gateway</html>", { status: 502 }));
  const err = await api.apiRequest("/api/v1/kids/children").catch((e) => e);
  assert.equal(err.status, 502);
  assert.equal(err.code, "http_502");
});

test("204 는 undefined 를 돌려준다", async () => {
  api.setAuthTokenProvider(async () => "t");
  const calls = mockFetch(() => new Response(null, { status: 204 }));
  const res = await api.apiRequest("/api/v1/kids/scraps/9791100000000", { method: "PUT" });
  assert.equal(res, undefined);
  assert.equal(calls[0].init.body, undefined);
});

test("네트워크 오류는 code network 로 바꾼다", async () => {
  api.setAuthTokenProvider(async () => "t");
  mockFetch(new TypeError("Network request failed"));
  const err = await api.apiRequest("/api/v1/kids/children").catch((e) => e);
  assert.equal(err.status, 0);
  assert.equal(err.code, "network");
});

test("파일 본문은 그대로 보내고 Content-Type 을 지정한다", async () => {
  api.setAuthTokenProvider(async () => "t");
  const calls = mockFetch(json(201, { imageKey: "k1" }));
  const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
  const res = await api.apiRequest("/api/v1/kids/community/images", { method: "POST", rawBody: bytes, contentType: "image/jpeg" });
  assert.deepEqual(res, { imageKey: "k1" });
  assert.equal(calls[0].headers["Content-Type"], "image/jpeg");
  assert.equal(calls[0].init.body, bytes);
});

test("getAuthHeaders 는 토큰이 있을 때만 Authorization 을 준다", async () => {
  api.setAuthTokenProvider(null);
  assert.deepEqual(await api.getAuthHeaders(), {});
  api.setAuthTokenProvider(async () => "img");
  assert.deepEqual(await api.getAuthHeaders(), { Authorization: "Bearer img" });
});

test("fillPath 는 경로 변수를 인코딩해 채우고, 빠지면 요청 전에 오류를 낸다", () => {
  assert.equal(api.fillPath("/api/v1/kids/children/{child_id}/read-books", { child_id: 42 }), "/api/v1/kids/children/42/read-books");
  assert.equal(api.fillPath("/api/v1/kids/books/{isbn}", { isbn: "a/b c" }), "/api/v1/kids/books/a%2Fb%20c");
  assert.equal(api.fillPath("/api/v1/kids/children", undefined), "/api/v1/kids/children");
  assert.throws(() => api.fillPath("/api/v1/kids/posts/{post_id}", {}), /post_id/);
  assert.throws(() => api.fillPath("/api/v1/kids/posts/{post_id}", { post_id: "" }), /post_id/);
});

test("toApiError 는 Response 를 ApiError 로 바꾼다(코드·field)", async () => {
  const err = await api.toApiError(json(400, { error: "invalid_input", field: "appleAuthorizationCode" }));
  assert.ok(api.isApiError(err));
  assert.equal(err.status, 400);
  assert.equal(err.code, "invalid_input");
  assert.equal(err.field, "appleAuthorizationCode");
});

test("toApiError 는 reauth_required(401)·account_deleted(403)를 코드 그대로 담는다", async () => {
  const reauth = await api.toApiError(json(401, { error: "reauth_required" }));
  assert.equal(reauth.code, "reauth_required");
  assert.equal(reauth.status, 401);

  const deleted = await api.toApiError(json(403, { error: "account_deleted" }));
  assert.equal(deleted.code, "account_deleted");
  assert.equal(deleted.status, 403);
});

test("accountDeletionErrorMessage 는 서버 code 문자열만 보고 문구를 고른다(상태 코드 무관)", () => {
  assert.equal(api.accountDeletionErrorMessage(new api.ApiError(401, "reauth_required")), "보안을 위해 다시 로그인한 뒤 탈퇴해 주세요.");
  // 스펙 메모는 403 이라고 했지만 실제 서버는 401 이다 — 상태 코드와 무관하게 같은 문구여야 한다
  assert.equal(api.accountDeletionErrorMessage(new api.ApiError(403, "reauth_required")), "보안을 위해 다시 로그인한 뒤 탈퇴해 주세요.");
  assert.equal(
    api.accountDeletionErrorMessage(new api.ApiError(400, "invalid_input", { field: "appleAuthorizationCode" })),
    "Apple 인증이 만료됐어요. 다시 시도해 주세요.",
  );
  assert.equal(api.accountDeletionErrorMessage(new api.ApiError(400, "invalid_input", { field: "app" })), "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해 주세요.");
  assert.equal(api.accountDeletionErrorMessage(new api.ApiError(403, "account_deleted")), "이미 탈퇴 처리 중인 계정이에요.");
  assert.equal(api.accountDeletionErrorMessage(new api.ApiError(500, "http_500")), "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해 주세요.");
  assert.equal(api.accountDeletionErrorMessage(new Error("Network request failed")), "Network request failed");
  assert.equal(api.accountDeletionErrorMessage("weird"), "알 수 없는 오류");
});
