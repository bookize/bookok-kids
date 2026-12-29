# 북콕 키즈 — 서비스 지침서 (에이전트·개발자용)

> 이 폴더(`bookok-kids`)는 **북콕 키즈** 앱만 다룬다. 작업을 시작하기 전에 이 문서와 [`AGENTS.md`](../AGENTS.md)를 먼저 읽는다.
> 최종 갱신: 2026-12-29 (React Native 전환을 `main`에 합친 뒤 기준)

## 1. 서비스 지도
| | **북콕 키즈** (이 폴더) | **북콕** (형제 서비스) |
| :--- | :--- | :--- |
| 대상 | 유아·초등 자녀를 둔 학부모, 어린이 | 모든 독서인(성인) |
| 폴더 / 저장소 | `bookok-kids` / `bookize/bookok-kids` | `bookok` / `bookok-e/bookok-app` (비공개) |
| 앱 ID | `com.bookok.kr` (변경 금지) | `com.bookok.reader` |
| 백엔드 | `bookok-api` (`https://api.bookok.kr`, 키즈 전용 경로 `/api/v1/kids/*`) | `bookok-api` (Google Cloud) |
| 로그인 | Firebase Auth (구글·카카오·애플, 이메일) | Firebase Auth |
| 웹 | 이 저장소에는 없다. `www.bookok.kr`은 아래 설명 참고 | `app.bookok.kr` (Vercel 프로젝트 `bookok-reader`) |
| 핵심 가치 | 자녀 문해력 진단, 맞춤 추천, 자녀별 독서 기록 | 읽은 책 기록과 통계 |

- 앱과 저장소는 서로 별개다. 백엔드(`bookok-api`)와 Firebase 계정은 함께 쓰도록 설계했고, 자녀는 별도 계정이 아니라 부모 계정 아래의 데이터다([전환 계획](rn-migration-plan.md) §2).
- 북콕(성인) 앱에는 **북콕 키즈로 가는 이동 링크만** 둔다. 자녀 정보와 자녀 독서 기록은 **키즈 앱 안에서만** 보여준다.

### 저장소와 `www.bookok.kr`
| 저장소 | 역할 |
| :--- | :--- |
| `bookize/bookok-kids` (`origin`) | 지금 개발하는 앱 저장소. PR은 여기에 올린다 |
| `s-zuni/book-ok` (`upstream`) | 전환 전 Next.js 웹 + Capacitor 앱. **`main`에 푸시하면 Vercel 프로덕션(`www.bookok.kr`)으로 배포된다** |
| `bookok-web` | 랜딩·공유 링크·약관 웹, 관리자, 성인 AI 북 컨시어지(`/recommend`) 담당 |

- **이 저장소의 `main`을 `s-zuni/book-ok`에 올리지 않는다.** 여기에는 웹이 없어서 `www.bookok.kr`과 이전 버전 앱이 깨질 수 있다.
- `gh`는 포크의 원본(`s-zuni/book-ok`)을 기본 저장소로 잡을 수 있다. PR을 만들 때 `-R bookize/bookok-kids`를 붙인다.

## 2. 작업 경계 (에이전트가 지켜야 할 것)
1. **이 폴더 안에서만 작업한다.** 북콕(`bookok`) 폴더의 파일은 읽을 수 있어도 수정하지 않는다. 여러 저장소에 걸친 변경은 각 저장소에서 따로 작업하고 PR도 따로 올린다.
2. **키즈 데이터를 성인 서비스로 내보내지 않는다.** 자녀 이름·생년월일·독서 기록 등은 `bookok-api`의 키즈 경로(`/api/v1/kids/*`)로만 주고받는다. 성인용 경로나 화면으로 보내는 코드를 만들지 않는다.
3. **`www.bookok.kr`의 서버 응답을 바꾸지 않는다.** 설치된 이전 버전(Capacitor) 앱이 이 주소를 불러 쓴다. 웹 배포 전환은 강제 업데이트로 사용자를 옮긴 뒤에 한다([전환 계획](rn-migration-plan.md) §3-3, §7).
4. **앱 ID `com.bookok.kr`, 법적 상호 "북콕"은 유지한다.** 화면에 보이는 서비스명만 "북콕 키즈"다.
5. **새 기능은 이 서비스의 목적(유아·초등 자녀 독서)에 맞는 것만 추가한다.** 성인 독서 기록은 북콕, 웹·마케팅 도구는 `bookok-web`의 일이다.

## 3. 기술 구조
- Expo SDK 58 + Expo Router, React Native 0.88, React 19, NativeWind 4. FSD 경량 구조(`app → widgets → features → shared`, 단방향). 상세 규칙은 [`AGENTS.md`](../AGENTS.md).
- **화면** (`src/app/`): 탭 `(tabs)/` = 홈(`index`)·`solution`·`community`·`mypage`, 그 밖에 `book`, `search`, `chat`(AI 사서), `community/post`·`community/write`, `solution/literacy`(문해력 진단), `terms`, `privacy`.
- **API 호출** (`src/shared/api/`): 경로를 직접 문자열로 조립하지 않고 `client.ts`의 `api`를 쓴다. 타입 `schema.ts`는 `bookok-api`의 openapi 문서에서 만든 파일이라 손으로 고치지 않고 `node scripts/api/generate-types.mjs`로 다시 만든다.
- **인증**: 로그인 처리는 `src/features/auth/oauth.ts`, 상태는 `AuthContext.tsx`. API 요청에는 Firebase ID 토큰이 자동으로 붙는다(`src/shared/lib/api.ts`). Android의 애플 로그인은 웹 인증(`appleWeb.ts`)을 쓴다.
- **탈퇴**: 재인증 후 `DELETE /api/v1/me`. 7일 안에 다시 로그인하면 복구할 수 있다.
- **네이티브 폴더**: `ios/`·`android/`는 커밋하지 않는다. `app.json`·`app.config.js`·`plugins/`를 고치고 `npx expo prebuild`로 만든다.
- **이전 코드**
  - `_legacy/`: 전환 전 Next.js·Capacitor 코드. 참고용이며 새 작업을 하지 않는다.
  - `supabase/`: 이전 버전이 쓰던 Edge Functions와 마이그레이션. 지금 앱 코드(`src/`)는 Supabase를 부르지 않는다. 이전 버전 앱이 남아 있는 동안에는 운영 중인 함수와 DB를 임의로 바꾸거나 지우지 않는다.

## 4. 데이터·보안·아동 서비스 규칙
- 자녀 개인정보(이름, 생년월일)와 독서 기록은 로그인한 보호자 본인의 것만 다룬다. 접근 권한은 `bookok-api`가 확인하므로 앱에서 우회하는 호출을 만들지 않는다. 로그나 분석 이벤트에도 남기지 않는다.
- 이전 Supabase DB의 RLS(`parent_id = auth.uid()`)를 약화하는 변경은 하지 않는다.
- 보호자 확인(`src/shared/ui/ParentalGateModal.tsx`) 등 아동 안전장치와 만 14세 미만 개인정보 보호 흐름을 우회하지 않는다. 새로 추가하는 외부 링크·구매·계정 설정은 보호자 확인 뒤에 연다.
- **도서는 어린이·유아·초등·청소년 분류만** 노출한다. 키즈 도서 경로(`/api/v1/kids/books*`)는 서버가 거르고, 비로그인 때 쓰는 공개 경로(`/api/v1/books*`)는 앱이 `isKidsCategory`(`src/shared/api/books.ts`)로 거른다. 이 필터를 제거하지 않는다.
- 외부 API 키(OpenAI·YES24·도서관정보나루)와 서비스 계정 키는 서버에만 두고, 코드와 Git에 넣지 않는다.

## 5. 개발·배포·운영
- **로컬 실행**: 구글·카카오·애플 로그인과 Firebase는 Expo Go에서 동작하지 않는다. `npx expo run:ios --device` 같은 네이티브 빌드로 확인한다. `GoogleService-Info.plist`와 `google-services.json`이 루트에 있어야 한다.
- **앱 빌드**: EAS(`eas.json`의 `development`·`preview`·`production`). 스토어 제출은 사람이 한다. `main`에 머지해도 앱이 자동으로 배포되지 않는다.
- **버전**: `app.json`의 `version`, `ios.buildNumber`, `android.versionCode`를 직접 올린다(EAS 자동 증가를 쓰지 않는다).
- **서버**: API 변경은 `bookok-api`에서 배포한다. 계약이 바뀌면 이 저장소의 타입을 다시 만든다.
- **작업 후 검증**: `npm run typecheck`, `npm run lint`, `npm test`.

## 6. 미결정·진행 중 (2026-12-29 기준)
- **강제 업데이트(최소 버전) 장치가 이 앱 코드에 아직 없다.** 전환 계획은 이 장치로 이전 버전 사용자를 옮긴 뒤 `www.bookok.kr`을 전환하도록 정했다.
- **분석 이벤트(GA4)는 앱에서 보내지 않는다.** `src/shared/lib/analytics.ts`는 함수만 남아 있고 Firebase Analytics 연결은 예정이다.
- **보호자 확인 없이 열리는 외부 링크가 있다.** 도서관 상세(`LibraryDetailModal.tsx`)와 홈 팝업(`MainPopup.tsx`)이며, §4 규칙에 맞출지 정해야 한다.
