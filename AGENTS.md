# 🤖 Book,ok Kids AI Agent Operating Manual & Architecture Principles

이 문서는 **북콕 키즈(Book,ok Kids, 우리 아이 맞춤 독서 플랫폼)** 코드베이스에서 작업하는 모든 AI 어시스턴트 및 개발자가 반드시 준수해야 하는 **아키텍처 원칙, 기술 스택 가이드, 코딩 표준**을 정의합니다.

---

## 1. 서비스 개요 및 미션
- **서비스명**: 북콕 키즈 (Book,ok Kids) — 성인 대상 북콕은 별도 레포 `bookize/bookok`에서 운영 (기획: `bookok` 레포의 `docs/plan.md`)
- **미션**: AI 기술과 공공/민간 도서 데이터를 결합하여 아이들의 독서 성향을 분석하고, 맞춤형 도서 추천 및 독서 기록·성장 솔루션을 제공하는 모바일 앱(iOS·Android)입니다. 웹사이트(www.bookok.kr)는 `bookok-web` 레포로 분리되었습니다.
- **타겟 사용자**: 유아 및 초등학생 자녀를 둔 학부모, 어린이 독자, 서비스 관리자.

---

## 2. 코어 기술 스택
- **앱 프레임워크**: Expo SDK 58 + Expo Router (React Native 0.88, React 19, TypeScript strict). 네이티브 폴더(android/ios)는 커밋하지 않고 `app.json`·config plugin 으로 생성한다(CNG). 빌드는 EAS.
- **스타일링**: NativeWind 4 (Tailwind 3, `tailwind.config.js` 토큰), lucide-react-native, react-native-svg
- **백엔드 & 데이터베이스**: Supabase (Auth, PostgreSQL with RLS, Storage, Deno Edge Functions) — 이후 `bookok-api`(`/api/kids/*`)로 단계적 이전 예정 (`docs/rn-migration-plan.md`)
- **외부 연동 API**: YES24 Open API, 국립중앙도서관(도서관정보나루), OpenAI API (모두 Edge Function 경유)
- **상태 & 알림**: React Context (`AuthContext`, `LoginModalContext`), `@shared/ui/Toast`
- **앱 ID**: `com.bookok.kr` (iOS·Android 공통, 변경 금지)

---

## 3. 디렉터리 구조 및 FSD 아키텍처 원칙

본 프로젝트는 유지보수성과 확장성을 극대화하기 위해 **FSD(Feature-Sliced Design) 경량화 패턴**을 엄격하게 적용합니다.

```
bookok-kids/
├── src/
│   ├── app/              # [Layer 4: Routing] Expo Router 화면 ((tabs)/ 홈·독서 분석·커뮤니티·MY, chat, book, search 등)
│   ├── widgets/          # [Layer 3: Composition] 화면 단위 복합 UI (home, book, solution, community, chat, mypage, layout)
│   ├── features/         # [Layer 2: Domain Logic] auth, books, children, literacy
│   ├── shared/           # [Layer 1: Foundation] lib(supabase, storage, native, analytics), types, ui, utils
│   └── global.css        # NativeWind 진입 CSS
├── assets/               # 앱 아이콘·스플래시·이미지 (assets/images)
├── supabase/             # Deno Edge Functions & Config
├── docs/                 # 설계 문서, 전환 계획(rn-migration-plan.md)
└── scripts/              # 문해력 문항 등 데이터 스크립트
```

### 🚨 의존성 방향 원칙 (Dependency Inversion Rule)
코드의 결합도를 낮추고 스파게티 코드를 원천 차단하기 위해 **단방향 의존성 규칙**을 반드시 준수해야 합니다:
1. `app` ➡️ `widgets`, `features`, `shared` 참조 가능
2. `widgets` ➡️ `features`, `shared` 참조 가능 (`app` 참조 금지)
3. `features` ➡️ `shared` 참조 가능 (`widgets`, `app` 참조 금지, 타 `features` 간 순환 참조 금지)
4. `shared` ➡️ 어떠한 상위 레이어(`features`, `widgets`, `app`)도 참조할 수 없음 (순수 재사용 모듈)

---

## 4. AI 개발자가 반드시 지켜야 할 핵심 행동 규칙 (Non-negotiables)

### 1) Supabase Auth 및 모바일 웹뷰 락(Lock) 데드락 방지
- **금지**: `supabase.auth.onAuthStateChange` 콜백 내부에서 `await supabase.from(...)`과 같은 비동기 DB 쿼리를 직접 실행하지 마십시오. Supabase Auth의 내부 세션 락과 충돌하여 모바일 앱에서 영구 로딩(스켈레톤) 현상이 발생합니다.
- **원칙**: 인증 상태 변경 시 무거운 작업은 반드시 `setTimeout(..., 0)` 등으로 분리하여 Auth 이벤트 루프 탈출 후 실행하십시오.
- **클라이언트 인스턴스**: 항상 `@shared/lib/supabase`의 `supabase` 싱글톤(AsyncStorage 세션, PKCE)을 사용하십시오.

### 2) 네이티브 기능과 개발 빌드
- 저장소는 `localStorage` 대신 `@shared/lib/storage`, 햅틱·외부 링크·공유는 `@shared/lib/native`를 사용하십시오.
- 구글·애플 로그인처럼 네이티브 모듈이 필요한 기능은 Expo Go 에서 동작하지 않으므로 개발 빌드(EAS development build)로 확인하고, Expo Go 에서 앱이 죽지 않도록 분기하십시오.
- 새 네이티브 패키지는 `npx expo install`로 SDK 호환 버전을 설치하십시오.

### 3) 디자인 시스템 및 UI 가이드라인 준수
- 디자인 변경이나 새 화면 추가 시 [`docs/Design.md`](docs/Design.md)의 원칙을 반드시 따르십시오.
  - **Primary Color**: `#2E5A44` (Forest Green - 브랜드, 주요 헤딩)
  - **Secondary Color**: `#16A34A` (CTA, 활성 버튼)
  - **Highlight Color**: `#FACC15` (수상/뱃지)
  - **Background**: `#FDFDFD` (배경)
  - **Font**: Pretendard
- 상하단 Safe Area 는 `@shared/ui/Screen`(react-native-safe-area-context)으로 처리하고, 터치 영역은 44pt 이상으로 하십시오.

### 4) 데이터 무결성 및 보안
- 아동 개인정보(생년월일, 이름)와 부모의 독서 기록은 Supabase RLS 정책(`parent_id = auth.uid()`)에 의해 엄격히 보호되어야 합니다.
- API Key, Service Role Key 등 민감한 인증 정보를 프론트엔드 코드나 Git에 노출하지 마십시오. 외부 API(OpenAI, YES24, 도서관 등) 호출은 Supabase Edge Function을 경유하는 것을 기본으로 합니다.

### 5) 파일 및 형상 관리
- 루트 디렉터리에 임의의 SVG, 스크립트, 마크다운 파일을 생성하지 마십시오.
  - 설계/문서: `docs/`
  - 이미지: `assets/images/`
  - 스크립트: `scripts/`
- 코드 작업 후 반드시 `npm run typecheck`, `npm run lint`, `npm test`를 실행하여 오류가 없는지 검증하십시오.

---

## 6. 서비스 경계와 지침 문서 (필독)
- 이 폴더는 **북콕 키즈** 전용이다. 성인 서비스 **북콕**은 형제 폴더 `bookok`(`bookok-e/bookok-app`)에 있으며, 앱·로그인·데이터가 모두 분리되어 있다. **그 폴더의 파일은 수정하지 않는다.**
- 작업 전에 [`docs/service-guide.md`](docs/service-guide.md)(서비스 지도, 작업 경계, 아동 서비스 규칙, 미결정 사항)를 읽는다.
- 특히 지킬 것: ① `www.bookok.kr`의 서버 응답을 바꾸지 않는다(설치된 이전 버전 앱이 사용, 웹은 `bookok-web` 레포). ② 자녀 데이터를 북콕으로 보내지 않는다. ③ 추천 도서는 어린이·유아·초등·청소년 분류만 노출한다. ④ 앱 ID `com.bookok.kr`는 변경하지 않는다.
