// src/features/auth/appleWeb.ts(Android Apple 웹 로그인) 단위 테스트. 외부 import 가 없는 파일이라 변환해서 바로 불러온다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = await readFile(join(ROOT, "src/features/auth/appleWeb.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { APPLE_CALLBACK_URL, appleWithdrawalBody, buildAppleAuthorizeUrl, isAppleCallback, parseAppleCallback } =
  await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const callback = (params) => `${APPLE_CALLBACK_URL}?${new URLSearchParams(params)}`;
const FAILED = { message: "Apple 로그인에 실패했어요. 다시 시도해 주세요." };

test("인가 주소에 Services ID, 서버 콜백, 해시한 nonce를 넣는다", () => {
  const text = buildAppleAuthorizeUrl({ state: "s1", hashedNonce: "h1" });
  const url = new URL(text);
  assert.equal(url.origin + url.pathname, "https://appleid.apple.com/auth/authorize");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_id: "kr.bookok.auth",
    redirect_uri: "https://api.bookok.kr/api/v1/auth/apple/callback",
    response_type: "code id_token",
    response_mode: "form_post",
    scope: "name email",
    state: "s1",
    nonce: "h1",
  });
  assert.ok(text.includes("scope=name%20email"));
  assert.ok(!text.includes("+"));
});

test("성공하면 토큰과 인증 코드를 돌려준다", () => {
  assert.deepEqual(parseAppleCallback(callback({ state: "s1", code: "c.0+a/b", id_token: "h.p.s" }), "s1"), {
    idToken: "h.p.s",
    authorizationCode: "c.0+a/b",
  });
});

test("사용자가 취소하면 null이다", () => {
  assert.equal(parseAppleCallback(callback({ state: "s1", error: "user_cancelled_authorize" }), "s1"), null);
});

for (const [name, params] of [
  ["state가 다름", { state: "other", code: "c", id_token: "t" }],
  ["취소 응답의 state가 다름", { state: "other", error: "user_cancelled_authorize" }],
  ["state가 없음", { code: "c", id_token: "t" }],
  ["다른 Apple 오류", { state: "s1", error: "invalid_request" }],
  ["인증 코드가 없음", { state: "s1", id_token: "t" }],
  ["토큰이 없음", { state: "s1", code: "c" }],
]) {
  test(`실패로 알린다: ${name}`, () => {
    assert.throws(() => parseAppleCallback(callback(params), "s1"), FAILED);
  });
}

test("쿼리가 없는 주소도 실패로 알린다", () => {
  assert.throws(() => parseAppleCallback(APPLE_CALLBACK_URL, "s1"), FAILED);
});

test("콜백 주소만 골라낸다", () => {
  for (const path of ["com.bookok.kr://apple-callback?x=1", "com.bookok.kr://apple-callback", "/apple-callback?x=1", "apple-callback?x=1"]) {
    assert.equal(isAppleCallback(path), true, path);
  }
  for (const path of ["/", "/community", "/apple-callback-other", "/search?q=apple-callback"]) {
    assert.equal(isAppleCallback(path), false, path);
  }
});

test("탈퇴 요청에 코드를 받은 앱을 적는다", () => {
  assert.deepEqual(appleWithdrawalBody("ios", "c"), { app: "kids", appleAuthorizationCode: "c" });
  assert.deepEqual(appleWithdrawalBody("android", "c"), { app: "web", appleAuthorizationCode: "c" });
  assert.throws(() => appleWithdrawalBody("android", undefined), {
    message: "Apple 인증을 확인하지 못했어요. 다시 시도해 주세요.",
  });
});
