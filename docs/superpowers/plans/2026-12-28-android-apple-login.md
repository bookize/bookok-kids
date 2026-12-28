# Android Apple 로그인(bookok-kids) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Android에서 Apple로 로그인하고 탈퇴할 수 있게 한다.

**Architecture:** 주소 생성과 결과 해석은 외부 import가 없는 `appleWeb.ts`에 두고, `oauth.ts`는 브라우저를 열어 iOS와 같은 자격 정보를 돌려준다. `+native-intent.ts`가 돌아오는 주소를 화면 경로로 처리하지 않게 한다.

**Tech Stack:** Expo SDK 58, expo-web-browser, expo-crypto, node:test. 새 의존성 없음

**Spec:** `docs/superpowers/specs/2026-12-28-android-apple-login-design.md`(API 작업은 bookok-api 브랜치 `feat/apple-android-callback`)

## Global Constraints

- `client_id=kr.bookok.auth`, `redirect_uri=https://api.bookok.kr/api/v1/auth/apple/callback`(고정 값, `EXPO_PUBLIC_API_BASE_URL`로 만들지 않는다)
- 돌아오는 주소 `com.bookok.kr://apple-callback`
- iOS 동작과 앱 ID는 바꾸지 않는다. `features → shared` 방향만 허용한다.
- 토큰·코드를 로그나 분석 도구에 남기지 않는다.

## Review Focus

- Apple에서 취소하거나 브라우저를 닫으면 오류 안내가 없다(Task 1, 실기기).
- 다른 `state`로 앱이 열리면 로그인하지 않는다(Task 1).
- 앱이 종료된 뒤 콜백으로 새로 열리면 "없는 화면" 대신 홈이 열린다(Task 1).
- iOS 탈퇴는 `app: "kids"`, Android는 `app: "web"`을 보낸다(Task 2).
- 인증 코드 없이 탈퇴 요청을 보내지 않는다(Task 2).

---

### Task 1: Android 로그인

**Files:**
- Create: `src/features/auth/appleWeb.ts`, `src/app/+native-intent.ts`, `scripts/tests/apple-web.test.mjs`
- Modify: `src/features/auth/oauth.ts`, `package.json`(`test`에 새 파일 추가)

**Interfaces:**
- Produces(`appleWeb.ts`):
  - `APPLE_CALLBACK_URL = "com.bookok.kr://apple-callback"`
  - `buildAppleAuthorizeUrl(p: { state: string; hashedNonce: string }): string`
  - `parseAppleCallback(url: string, state: string): { idToken: string; authorizationCode: string } | null` (취소는 `null`, 나머지 실패는 `Error`)
  - `isAppleCallback(path: string): boolean`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`api-client.test.mjs`처럼 TS를 변환해 불러온다.

| 테스트 | 확인 |
|---|---|
| 인가 주소 | 스펙의 쿼리 값과 모두 같다. 공백은 `+`가 아니라 `%20`이다 |
| 성공 | `id_token`·`code`를 돌려준다 |
| 취소 | `error=user_cancelled_authorize`이고 `state`가 맞으면 `null` |
| 실패 | `state` 불일치(취소 포함), 다른 `error`, `code` 없음, `id_token` 없음은 모두 `"Apple 로그인에 실패했어요. 다시 시도해 주세요."` |
| 경로 판별 | `com.bookok.kr://apple-callback?x=1`, `/apple-callback?x=1`은 `true`, `/community`, `/apple-callback-other`는 `false` |

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test scripts/tests/apple-web.test.mjs`
Expected: FAIL (파일 없음)

- [ ] **Step 3: 구현한다**

- `getAppleCredential()`의 nonce 생성을 앞으로 옮겨 두 플랫폼이 같이 쓴다. Android는 `WebBrowser.openAuthSessionAsync(주소, APPLE_CALLBACK_URL)`을 부르고, `success`가 아니면 `null`이다.
- `+native-intent.ts`의 `redirectSystemPath({ path })`는 `isAppleCallback(path)`이면 `initial`일 때 `"/"`, 아니면 `null`을 돌려주고, 그 밖의 경로는 그대로 돌려준다. 설치된 expo-router는 `initial`이 아닐 때 `null`이면 이동하지 않는다(`build/link/linking.js` 확인).

- [ ] **Step 4: 통과를 확인하고 커밋한다**

Run: `npm test && npm run typecheck && npm run lint`
Expected: 모두 통과

`git commit -m "feat(auth): Android Apple 로그인"`

### Task 2: Android 탈퇴

**Files:**
- Modify: `src/features/auth/oauth.ts`, `src/widgets/mypage/MyPageScreen.tsx`, `src/features/auth/appleWeb.ts`
- Test: `scripts/tests/apple-web.test.mjs`

**Interfaces:**
- Produces: `appleWithdrawalBody(os: string, code: string | undefined): { app: "kids" | "web"; appleAuthorizationCode: string }`. 코드가 없으면 `Error("Apple 인증을 확인하지 못했어요. 다시 시도해 주세요.")`

- [ ] **Step 1: 실패하는 테스트를 쓴다**: `ios` → `app: "kids"`, `android` → `app: "web"`, 코드 없음 → 오류
- [ ] **Step 2: 실패를 확인한다**: `node --test scripts/tests/apple-web.test.mjs`, Expected: FAIL
- [ ] **Step 3: 구현한다**: `MyPageScreen`의 Apple 분기가 이 함수의 결과를 `body`로 쓴다.
- [ ] **Step 4: 전체를 확인하고 커밋한다**

Run: `npm test && npm run typecheck && npm run lint && npx expo export --platform android --output-dir <임시 폴더>`
Expected: 모두 통과하고 Android 번들이 만들어진다.

`git commit -m "feat(auth): Android Apple 회원 탈퇴"`

실제 로그인과 탈퇴는 API 배포, Apple 콘솔 설정 뒤 Android 개발 빌드에서 확인한다.
