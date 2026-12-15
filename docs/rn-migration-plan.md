# 북콕 키즈 앱 React Native 전환 계획

> 작성: 2026-12-12 · 상태: **초안(결정 대기)** · 범위: 북콕 키즈 앱(`com.bookok.kr`)과 이 레포를 Next.js + Capacitor에서 **React Native + Expo**로 바꾼다. 새 앱을 옆에 따로 만드는 것이 아니라 **이 레포 자체를 RN 앱으로 바꾼다**
> 함께 읽을 문서: 성인 앱 전환 계획 `bookok` 레포 `docs/mobile-rn-plan.md`, 공용 백엔드 `bookok-api` `docs/08-shared-db.md`·`docs/09-shared-backend.md`·`docs/03-api-spec.md`, 이 레포 `docs/service-guide.md`

## 0. 한 줄 요약

**이 레포(`bookok-kids`) 자체를** 성인 북콕 앱과 같은 스택(Expo SDK 58, Expo Router, NativeWind)의 React Native 앱으로 바꾼다. Next.js·Capacitor·웹 빌드는 없어지고, 레포에는 키즈 앱만 남는다(웹은 `bookok-web` 담당). 기존 코드의 로직·타입·데이터 가공은 그대로 살리고 화면(JSX)을 RN 컴포넌트로 바꾼다. **RN 앱 출시는 로그인·데이터 이전(Supabase → Firebase·`bookok-api`, #52·#53)과 같은 강제 업데이트 한 번으로 묶는다.** 그 전에 지금 앱에 **강제 업데이트 장치를 먼저 넣는 것**이 첫 작업이다.

## 1. 현재 상태 (2026-12-12 코드 기준)

| 항목 | 내용 |
| :--- | :--- |
| 구조 | Next.js 16 정적 export(`out/`)를 Capacitor 8 웹뷰에 넣은 앱. 같은 코드가 `www.bookok.kr` 웹(Vercel)으로도 나간다 |
| 앱 ID·버전 | iOS·Android 모두 `com.bookok.kr`, 1.0.37(Android versionCode 47). iOS는 Codemagic으로 빌드·업로드 |
| 딥링크 | `com.bookok.kr://auth-callback`(카카오 OAuth 복귀) |
| 로그인 | Supabase Auth. 구글·애플은 네이티브 ID 토큰(`@capgo/capacitor-social-login`, `@capacitor-community/apple-sign-in`), 카카오는 Supabase OAuth(브라우저 → 딥링크), 이메일·비밀번호 |
| 데이터 | 클라이언트가 Supabase를 직접 호출(19개 파일: `posts`, `children`, `reports`, `profiles`, `reviews`, `read_books`, `comments`, `books`, `book_scraps`, RPC 3개). Edge Functions 6개(`recommendations`, `chat`, `library`, `literacy-test`, `reading-plan`, `delete-account`) |
| 네이티브 기능 | Haptics(9곳), Browser(5), App(4), Keyboard(3), Share(2), Preferences(2, Supabase 세션 저장), SplashScreen, Network, Filesystem(문해력 공유 카드) |
| 화면 규모 | 라우트 약 8,100줄. 큰 화면: 관리자 1,437 · 마이페이지 1,386 · 독서 솔루션 1,239 · 도서 상세 888 · AI 사서 593 · 로그인 487 · 커뮤니티 473. 모듈: `widgets/solution` 2,639 · `shared/lib` 1,658 · `widgets/home` 1,446 · `shared/ui` 1,299 · `features/books` 1,235 · `features/auth` 1,203 · `features/literacy` 1,125 |
| 웹 전용 기술 | recharts(통계 차트), GTM·GA4(`dataLayer`), `localStorage`(활성 자녀, 팝업 숨김, 로그인 유지 등), 데스크톱 랜딩 게이트 |
| 없는 것 | **강제 업데이트(최소 버전) 장치가 없다.** 옛 버전 사용자를 새 버전으로 옮길 방법이 스토어 자동 업데이트뿐이다 |

## 2. 전제와 연결된 일정

- **백엔드 이전이 먼저다.** `bookok-api` 이슈: #48 공용 인증·회원, #50 키즈 API(`/api/kids/*`), #52 키즈 데이터 이관(Supabase → Cloud SQL), #53 로그인 통일(Firebase, 이관 회원 uid = Supabase id). #56 도서 검색·상세(키즈 앱도 사용).
- **같은 계정.** 키즈·성인 앱은 같은 Firebase 계정을 쓴다. 자녀는 계정이 아니라 부모 계정 아래 데이터다(`08-shared-db.md` 결정).
- **같은 스택.** 성인 앱(`bookok/apps/mobile`)이 이미 Expo로 만들어지고 있다. 성인 앱 계획은 공통 코드를 `@bookok/tokens`·`@bookok/ui`·`@bookok/auth-native`·`@bookok/api-client`로 나누기로 했다. 키즈 전환은 이걸 그대로 쓴다.
- **서비스 경계는 유지한다.** 공용 패키지에는 UI·인증 같은 도구만 두고, 자녀·문해력·키즈 독서 기록 로직은 키즈 레포에만 둔다.

## 3. 결정할 것

| # | 질문 | 권장 | 이유 |
| :-- | :--- | :--- | :--- |
| 1 | **언제 출시하나** | RN 앱 출시 = #53 로그인 전환 강제 업데이트와 **한 번에** | RN을 Supabase 위에 먼저 만들면 데이터·로그인 코드를 두 번 쓰고 강제 업데이트도 두 번 한다. 어차피 #53에서 모든 사용자가 다시 로그인해야 한다 |
| 2 | 바꾸는 방식 | **이 레포를 제자리에서 바꾼다.** 전환 브랜치에서 화면 단위로 RN으로 바꾸고, 완료되면 Next.js·Capacitor 파일을 지운다. 공용 패키지는 `bookok` 레포에서 GitHub Packages로 받는다 | 키즈 앱은 하나뿐이고 레포도 하나로 둔다. 이력·이슈·문서가 그대로 이어진다 |
| 3 | `www.bookok.kr` 웹 | 이 레포에서 빠진다. 랜딩·공유 링크(도서, 커뮤니티 글)·약관 웹은 `bookok-web`이 맡는다(레포 분리 결정). **단, 옛 앱 버전이 남아 있는 동안 `www.bookok.kr`의 응답은 그대로 유지**해야 하므로(`service-guide.md` 규칙 3), 웹 배포 전환은 강제 업데이트(§7-4) 이후에 한다 | 레포에는 앱만 둔다. 옛 앱이 이 도메인을 부른다 |
| 4 | 관리자 페이지 | **RN 앱에 넣지 않는다.** 데스크톱 웹이 맞으므로 `bookok-web`(또는 별도 관리자 웹)으로 보내고 `bookok-api` 관리자 API로 바꾼다. 위치는 결정 필요 | 1,437줄, 데스크톱 전용 |
| 5 | 이메일·비밀번호 로그인 | 유지 여부를 정한다. 유지하면 Firebase로 비밀번호 해시를 가져온다(#53 범위) | 소셜 로그인만 남기면 화면·복구 흐름이 줄어든다 |
| 6 | 출시 버전 번호 | **2.0.0** (Android versionCode 48 이상) | 사용자·심사에 큰 변경임을 알린다 |

## 4. 목표 구조

```
bookok-kids/              레포 자체가 Expo 앱 (com.bookok.kr)
  src/app/                Expo Router 라우트만 (지금 app/ 의 (main)/ 화면들이 여기로)
  src/widgets|features    FSD 그대로(app → widgets → features → shared). 로직·타입은 유지, 화면만 RN으로
  src/shared/api          bookok-api 클라이언트(/api/kids/*, /api/me, /api/books/*)
  scripts/literacy        문해력 콘텐츠 스크립트(그대로)
  app.json, eas.json      Expo·EAS 설정
없어지는 것: next.config.ts, app/(Next 라우트), middleware, capacitor.config.ts, android/·ios/(Capacitor), codemagic.yaml, supabase/(#52 이후)
나가는 것: landing·intro·약관 웹, 공유 링크 페이지, 관리자 → bookok-web(§3-3·4)
공용(bookok 레포에서 배포): @bookok/tokens(키즈 팔레트), @bookok/ui, @bookok/auth-native, @bookok/api-client
```

- 바꾸는 방법: 화면 파일마다 `div`·`button`·`img` 등 웹 요소를 `View`·`Pressable`·`expo-image`로 바꾼다. Tailwind 클래스는 NativeWind로 대부분 그대로 쓰되, Tailwind v4 전용 문법과 웹 전용 클래스(hover, fixed, grid 일부)는 고친다. 훅·데이터 가공·문해력 채점(`features/literacy/scoring.ts`) 같은 순수 로직은 그대로 가져간다.
- `android/`·`ios/`는 커밋하지 않고 Expo `prebuild`로 만든다(Continuous Native Generation). 지금의 Capacitor 네이티브 폴더는 전환 후 삭제한다.
- 빌드는 **EAS Build/Submit**으로 옮긴다(Windows에서 iOS 빌드 가능). Codemagic 설정은 전환 후 정리한다.

## 5. 기능별로 바뀌는 것

### 5.1 네이티브 기능 (Capacitor → Expo)

| 지금(Capacitor) | RN(Expo) | 비고 |
| :--- | :--- | :--- |
| 구글 로그인(capgo social-login) | `@react-native-google-signin/google-signin` → Firebase 크레덴셜 | 개발 빌드 필요(Expo Go 불가) |
| 애플 로그인 | `expo-apple-authentication` → Firebase | 탈퇴 시 Apple 토큰 해지(`09-shared-backend.md` 6장) |
| 카카오(Supabase OAuth) | 카카오 SDK 로그인 → **`bookok-api`가 Firebase 커스텀 토큰 발급** | **백엔드 필요(§8-1).** Firebase에 카카오 제공자가 없다 |
| Preferences(세션) | `expo-secure-store`(토큰) | Firebase SDK가 세션을 관리 |
| `localStorage`(활성 자녀 등) | `@react-native-async-storage/async-storage` | 전환 시 초기화된다(§7) |
| Haptics | `expo-haptics` | |
| Share | RN `Share` / `expo-sharing` | |
| Filesystem + 공유 카드 | `react-native-view-shot` + `expo-file-system` + `expo-sharing` | 문해력 결과 카드 |
| Browser | `expo-web-browser` | 예스24·도서관 링크 |
| Network | `@react-native-community/netinfo` | |
| Keyboard | `KeyboardAvoidingView` 또는 `react-native-keyboard-controller` | 채팅·글쓰기 |
| SplashScreen | `expo-splash-screen` | |
| App(뒤로가기·딥링크) | Expo Router 링크 + `BackHandler` | 스킴 `com.bookok.kr` 유지 |
| GTM·GA4 | `@react-native-firebase/analytics`(GA4) | 이벤트 이름(`analytics-design.md`)은 그대로 쓴다 |
| recharts | `react-native-svg` 기반 직접 구현 또는 `victory-native` | 독서 솔루션 차트 |
| (신규) 강제 업데이트 | Firebase Remote Config의 최소 버전 + 스토어 이동 화면 | §6-0 |
| (신규) App Check | `@react-native-firebase/app-check`(App Attest, Play Integrity) | `/api/kids/*` 강제 단계 대비 |

### 5.2 데이터 호출 (Supabase → bookok-api)

| 지금(Supabase) | 바꿀 곳(`bookok-api`, 03-api-spec) | 상태 |
| :--- | :--- | :--- |
| `profiles` | `GET·PATCH /api/me`, 약관 동의 `/api/me/consents` | 예정 #48 |
| `children` | `/api/kids/children` | 조회·수정 #48, 추가·삭제 #50 |
| `read_books`, 독서 목표 | `/api/kids/read-books`, `/api/kids/reading-goals` | 예정 #50 |
| `book_scraps`, `reviews` | `/api/kids/scraps`, `/api/kids/reviews` | 예정 #50(스크랩 위치 쟁점 A-3) |
| `posts`, `comments`, `reports` | `/api/kids/posts`, `/comments`, `/reports` | 예정 #50. 이미지 저장소 미정 |
| Edge `literacy-test`, RPC | `/api/kids/literacy/*` | 예정 #50 |
| Edge `chat`, `reading-plan` | `/api/kids/chat`, `/api/kids/reading-plan` | 예정 #50 |
| Edge `recommendations`, `books`, `ensure_book` | `/api/books/search`, `/api/books/{isbn}`, `/api/books/bestsellers` | 예정 #56(성인 3단계). **키즈는 어린이·유아·초등·청소년 분류만 노출**하는 규칙을 지켜야 하므로, 분류 필터 파라미터(또는 키즈 전용 경로)가 필요한지 백엔드와 확인 |
| Edge `library` | `GET /api/books/{isbn}/libraries` | **구현됨** |
| Edge `delete-account` | `DELETE /api/me`, `POST /api/me/restore` | 예정 #48 |
| RPC `get_admin_analytics`, `get_literacy_item_analytics` | 관리자 API(웹) | 미정 |

## 6. 단계별 일정

기간은 에이전트 병렬 작업 기준 추정이다. **끝나는 시점은 백엔드(#50·#52·#53)가 정한다.** 화면은 목·어댑터로 먼저 만들고 API가 생기는 대로 붙인다(성인 앱과 같은 방식).

| 단계 | 기간 | 작업 | 끝났다는 기준 |
| :--- | :--- | :--- | :--- |
| **0. 지금 앱에 안전장치** | 1주 | 현재 Capacitor 앱 1.0.38에 **최소 버전 확인(Remote Config) + 업데이트 안내 화면**, 전환 예고 공지 자리 | 스토어 배포 후 대부분 사용자가 1.0.38 이상 |
| 1. 착수 | 1주 | 전환 브랜치에서 레포를 Expo 프로젝트로 바꾸기(Expo 설정·라우팅 셸 추가, 기존 로직 폴더 유지), 키즈 토큰(`@bookok/tokens` 키즈 팔레트), 공용 UI 연결, Firebase 앱 등록(iOS·Android), EAS 프로젝트, CI(타입·린트·테스트) | 개발 빌드가 기기에서 뜬다 |
| 2. 로그인·기반 | 1~2주 | 구글·애플·카카오 로그인(Firebase), 토큰 연결, 약관 동의, 자녀 선택·온보딩, 분석(GA4) | 테스트 계정으로 로그인 → 자녀 선택까지 |
| 3. 핵심 화면 | 2~3주 | 홈 큐레이션, 검색, 도서 상세(소장 도서관·리뷰·스크랩), 독서 기록, 마이페이지 | 기록 → 마이페이지 흐름 |
| 4. 큰 기능 | 2~3주 | 독서 솔루션·문해력 진단(차트, 공유 카드), AI 사서 채팅, 독서 플랜, 커뮤니티(글·댓글·신고·이미지) | 기능 목록(§5) 전부 화면에 있음 |
| 5. 백엔드 연결 | #50 이후 | 목 → `/api/kids/*` 교체, App Check 부착, 스테이징 DB로 #52 이관 리허설 데이터 확인 | 리허설 데이터로 전 기능 동작 |
| 6. 출시 | #52·#53과 같은 주 | 내부 테스트(TestFlight·Play 내부 트랙) → 스토어 심사 → 단계적 출시 → 최소 버전 올림(강제 업데이트) | §7 체크리스트 완료 |

- 줄일 때 순서(이번 출시에서 빼도 되는 것): 독서 플랜 → 커뮤니티 이미지 첨부 → 솔루션 상세 차트 일부. **로그인, 자녀, 기록, 탈퇴, 약관은 줄이지 않는다.**

## 7. 출시(전환) 방법

- **같은 앱으로 업데이트한다.** iOS 번들 ID·Android 패키지 `com.bookok.kr`, Android 서명 키(Play 앱 서명), 딥링크 스킴을 그대로 쓴다. 새 앱을 따로 올리지 않는다.
- **모두 다시 로그인한다.** RN 앱은 웹뷰에 저장된 Supabase 세션을 읽을 수 없고, 어차피 #53에서 Firebase로 바뀐다. 첫 실행에 "새 앱으로 바뀌어 한 번 다시 로그인해 주세요" 안내를 둔다. 이관 회원은 같은 id라 기록이 그대로 이어진다.
- **기기에 있던 설정은 초기화된다**(활성 자녀, 팝업 숨김, 로그인 유지). 로그인 직후 자녀가 한 명이면 자동 선택, 여럿이면 선택 화면을 띄운다.
- **순서**
  1. 1.0.38(안전장치)이 충분히 퍼진다.
  2. #52 이관과 #53 Firebase 가져오기를 끝낸다(`bookok-api`는 전환기 동안 Supabase 토큰도 받는다).
  3. RN 2.0.0 출시: iOS 단계적 출시, Android 단계적 출시(10% → 50% → 100%). 문제 시 출시를 멈춘다.
  4. 2.0.0이 대부분 퍼지면 최소 버전을 2.0.0으로 올려 강제 업데이트한다.
  5. 그 뒤 `bookok-api`의 Supabase 토큰 검증을 끄고 App Check를 `enforce`로 올린다(`09-shared-backend.md` 4장).
- **되돌리기**: 스토어는 이전 바이너리로 되돌릴 수 없다. 문제는 단계적 출시 중지 + 수정본(OTA는 JS 수정만, EAS Update)으로 해결한다. 그래서 4번(강제 업데이트)은 지표 확인 뒤에만 한다.

## 8. bookok-api 쪽에 필요한 것 (이 레포에서 바꾸지 않는다)

1. **카카오 로그인용 Firebase 커스텀 토큰 발급 API.** 03-api-spec 목록에 없다. `09-shared-backend.md`가 "카카오 커스텀 토큰"을 언급하므로 #53 범위로 확인이 필요하다.
2. `/api/kids/*` 전체(#50)와 도서 API(#56). 키즈 앱 출시 일정이 이 둘에 달려 있다.
3. 커뮤니티 이미지 저장소와 업로드 API(#50 커뮤니티 이전에서 미정).
4. 관리자 통계 API(관리자 웹용, 미정).
5. `api.bookok.kr` 연결(07-operations). 앱은 처음부터 이 주소를 쓴다.

## 9. 사용자 선행 작업

1. Firebase 콘솔에 키즈 iOS·Android 앱 등록(`com.bookok.kr`), `GoogleService-Info.plist`·`google-services.json` 발급(EAS 비밀 파일로 주입)
2. 카카오 개발자 콘솔: 네이티브 앱 키, iOS 번들 ID·Android 키 해시 등록
3. Expo(EAS) 계정·플랜, Apple·Google Play 계정의 EAS 연결(기존 Codemagic 대체)
4. App Check: App Attest·Play Integrity 활성화
5. §3의 결정 1~6

## 10. 리스크

| 리스크 | 대응 |
| :--- | :--- |
| 백엔드(#50·#52·#53)가 늦어 출시가 밀림 | 화면은 목으로 먼저 끝내 두고, 출시는 백엔드 일정에 맞춘다. 키즈를 Supabase 위 RN으로 먼저 내는 안은 이중 작업이라 피한다 |
| 다시 로그인에서 이탈 | 사전 공지(1.0.38 공지 자리), 첫 화면 안내, 소셜 로그인 버튼 우선 |
| 강제 업데이트 장치 없이 전환 | **0단계를 가장 먼저 한다** |
| 아동 개인정보 처리 변경(저장 위치 이전) | 개인정보 처리방침 개정·고지를 출시 전에 끝낸다 |
| 큰 화면(마이페이지·솔루션·상세)을 RN으로 바꾸다 놓치는 기능 | 바꾸기 전에 화면별로 컴포넌트를 나눠 300줄 이하로 만든다. 웹 로직(데이터 가공)은 순수 함수로 떼어 그대로 옮긴다 |
| 에이전트가 화면을 직접 보지 못함 | 단계마다 내부 테스트 빌드와 사용자 확인 체크리스트 |
| 키즈·성인 공용 패키지에 서비스 로직이 섞임 | 패키지는 도구만. PR 리뷰에서 확인 |
