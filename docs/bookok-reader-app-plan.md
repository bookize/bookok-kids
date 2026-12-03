# 📚 북콕(Book,ok) 성인 독서앱 기획서 — 브랜드 분리 & 독서 기록 서비스

> 작성일: 2026-12-03 · 상태: **확정 v1** (2026-12-03 결정 반영, §11)
> 대상 레포(신규): `bookok-e/bookok-app` · 인프라: Google Cloud (서울 리전 `asia-northeast3`)

---

## 0. 한 줄 요약

기존 유아동 서비스는 **'북콕 키즈'** 로 이름을 바꿔 그대로 운영하고, 모든 독서인을 위한 **'북콕'** 을 새 레포·새 GCP 인프라로 만든다.
북콕은 키즈의 UI/UX(디자인 시스템, 화면 골격, 도서 검색·상세·도서관 소장 조회, AI 사서)를 그대로 가져오되,
**커뮤니티 탭을 없애고 그 자리에 '독서 기록' 탭** 을 넣는다. 독서 기록은 *책 검색 → 읽은 날짜·평점·서평(선택) 입력 → 저장* 의 3단계로 끝나고,
쌓인 기록은 **연/월 단위, 카테고리별 통계** 로 보여준다.

---

## 1. 배경과 목표

### 1.1 왜 분리하는가
| 구분 | 북콕 키즈 (기존) | 북콕 (신규) |
| :--- | :--- | :--- |
| 사용자 | 유아·초등 자녀를 둔 부모 | 책을 읽는 모든 성인 |
| 핵심 단위 | 자녀 프로필(`children`) | 나 자신(1인 1계정) |
| 핵심 가치 | 연령 맞춤 추천, 문해력 진단, 독서 솔루션 | **내 독서를 기록하고 돌아보는 경험** |
| 정책 부담 | 아동 개인정보, Families 정책, 부모 게이트 | 일반 앱 정책 |
| 인프라 | Supabase (유지) | **Google Cloud (신규)** |

자녀 중심 데이터 모델(`children`, `parent_id` RLS, 부모 게이트)이 성인 서비스에는 맞지 않고, 아동 정책 제약이 성인 기능의 발목을 잡기 때문에 코드베이스와 인프라를 완전히 나눈다.

### 1.2 제품 목표 (출시 후 3개월)
- **북극성 지표**: 주간 기록 사용자 수(WAU-R, 한 주에 1건 이상 기록한 사용자)
- 보조 지표
  - 가입 → 첫 기록 전환율(D0): **60% 이상**
  - 첫 기록 소요 시간(검색 시작 → 저장): **중앙값 30초 이내**
  - 기록 사용자 D30 리텐션: **25% 이상**
  - 통계 화면 월간 조회율(기록 사용자 중): **50% 이상**
  - 서평 작성 비율(선택 입력): 참고 지표로만 추적

---

## 2. 브랜드 분리 계획 (북콕 → 북콕 키즈)

### 2.1 순서가 중요한 이유
App Store·Google Play에서 앱 이름은 사실상 중복할 수 없다. **기존 '북콕' 스토어 이름을 '북콕 키즈'로 먼저 바꿔야** 신규 앱이 '북콕' 이름을 쓸 수 있다.

| 순서 | 작업 | 위치 |
| :--- | :--- | :--- |
| 1 | `capacitor.config.ts`의 `appName: '북콕'` → `'북콕 키즈'`, 네이티브 표시 이름(iOS `CFBundleDisplayName`, Android `app_name`) 변경 | 현 레포 |
| 2 | 랜딩·인트로·메타태그·`manifest`·README·`AGENTS.md`·`docs/Design.md`의 서비스명 교체 | 현 레포 |
| 3 | 키즈 아이콘/스플래시에 'Kids' 표식 추가(신규 앱과 홈 화면에서 구분) | `assets/` |
| 4 | 스토어 이름·부제 변경 업데이트 제출 → 심사 통과 | App Store Connect / Play Console |
| 5 | 신규 앱 '북콕' 이름 예약 및 등록 | 스토어 |

- **번들 ID는 바꾸지 않는다.** 키즈는 `com.bookok.kr`를 그대로 쓴다(바꾸면 기존 설치·리뷰가 끊김).
- 신규 앱 번들 ID: `com.bookok.reader` (확정)
- 기존 키즈 사용자에게 앱 내 공지 + 스토어 업데이트 노트로 이름 변경을 알린다.
- 계정은 공유하지 않는다(백엔드가 다름). 키즈 ↔ 북콕 계정 연동은 출시 후 과제로 미룬다.

---

## 3. 정보 구조(IA)와 화면

### 3.1 하단 탭 변경
```
북콕 키즈 :  홈 | 솔루션 | (AI 사서) | 커뮤니티 | 마이
북콕      :  홈 | 추천   | (AI 사서) | 기록     | 마이
```
- **홈**: 키즈 홈 레이아웃 유지. 콘텐츠를 성인용으로 교체(인기 대출 도서, 신간, 최근 기록 요약 카드, "이어서 기록하기").
- **추천**: 키즈의 '솔루션'(문해력·독서 플랜) 대신 최근 만든 성인 추천 플로우(`/recommend`)와 `bookok-api`(고민 기반 3권 추천)를 연결한다.
- **AI 사서**: 그대로 유지. 시스템 프롬프트를 성인 독서용으로 바꾸고, **내 기록을 참고해 답하게** 한다(예: "작년에 읽은 책이랑 비슷한 거 추천해줘").
- **기록 (신규)**: 커뮤니티를 대체한다. §4에서 자세히 다룬다.
- **마이**: 자녀 관리를 없애고 프로필, 연간 목표(2차), 데이터 내보내기(2차), 계정 삭제를 둔다.

### 3.2 키즈에서 가져올 것 / 버릴 것
| 가져온다 (그대로 또는 약간 수정) | 버린다 |
| :--- | :--- |
| `docs/Design.md` 디자인 토큰, Pretendard, `globals.css` `@theme` | `features/children` (자녀 온보딩·선택) |
| `widgets/layout` (Header, MobileBottomNav, Sidebar) — 탭만 교체 | `features/literacy`, `solution/literacy` (문해력 진단) |
| `features/books` (BookGrid, BookList, BookInfoHero, 도서관 소장·대출 상태, YES24 구매/저작권 표기) | `app/(main)/community`, `posts/comments/post_images/reports` |
| `app/(main)/search`, `book` 상세 화면 | 부모 게이트, 연령 계산(`age-utils`) |
| `widgets/chatbot` (AI 사서 UI) | Supabase 클라이언트·Edge Functions (GCP로 재구현) |
| `shared/ui` (Skeleton, EmptyState, Drawer 등), `MobileUXProvider`, `native-bridge` | 키즈 전용 카피·일러스트 |
| iOS/Android CI 파이프라인 (서명·배포 설정) | — |

> **디자인 무드 조정**: Design.md의 "Sophisticated Child-friendly"를 **"차분한 서재(Quiet Library)"** 로 바꾼다. 색 토큰(Forest Green `#2E5A44`, CTA `#16A34A`, 별점 `#FACC15`)과 곡률·그림자 규칙은 그대로 두고, 일러스트와 카피 톤만 성인용으로 바꾼다.

---

## 4. 핵심 기능 상세 — 독서 기록

### 4.1 사용자 시나리오
1. 사용자가 '기록' 탭에서 **[+ 책 기록하기]** 를 누른다. (진입점은 이 밖에도 도서 상세의 **[읽었어요]**, 검색 결과 카드의 빠른 기록 버튼, 홈의 "최근 본 책 기록하기" 카드가 있다.)
2. 검색창에 제목·저자·ISBN을 입력해 책을 고른다.
3. 바텀시트에서 **읽은 날짜**(기본값 오늘), **평점**(필수), **한 줄~짧은 서평**(선택)을 입력한다.
4. **[저장]** → 토스트 "올해 12번째 책을 기록했어요" → 기록 목록과 통계에 바로 반영된다.

### 4.2 기록 입력 플로우 (와이어프레임)
```
┌─────────────────────────┐   ┌─────────────────────────┐   ┌─────────────────────────┐
│ ← 책 기록하기            │   │ ← 검색 결과              │   │ ━━━━  (바텀시트)          │
│ ┌─────────────────────┐ │   │ ┌──┐ 불편한 편의점        │   │ ┌──┐ 불편한 편의점        │
│ │🔍 제목, 저자, ISBN    │ │   │ │표│ 김호연 · 나무옆의자   │   │ │표│ 김호연               │
│ └─────────────────────┘ │ → │ └──┘ 2021      [선택]    │ → │ └──┘                     │
│ 최근 본 책               │   │ ┌──┐ 불편한 편의점 2      │   │ 읽은 날짜  2026.12.03 ▾  │
│  [표지][표지][표지]       │   │ │표│ ...                 │   │ 평점  ★★★★☆ (4.0)       │
│                         │   │ └──┘                     │   │ 서평 (선택)              │
│ 찾는 책이 없나요?         │   │ 찾는 책이 없나요?          │   │ ┌─────────────────────┐ │
│  → 직접 입력하기          │   │  → 직접 입력하기           │   │ │                     │ │
└─────────────────────────┘   └─────────────────────────┘   │ └─────────────────────┘ │
                                                            │ [      저장하기       ] │
                                                            └─────────────────────────┘
```

### 4.3 입력 필드 명세
| 필드 | 필수 | 규칙 | 비고 |
| :--- | :---: | :--- | :--- |
| 책 | ✅ | 검색 결과에서 선택. 못 찾으면 직접 입력(제목 필수, 저자·쪽수·카테고리 선택) | ISBN13 기준으로 도서 마스터에 저장 |
| 읽은 날짜 | ✅ | 기본값 오늘(KST). **미래 날짜는 고를 수 없음**. 날짜만 저장하고 시간은 저장하지 않음 | `DATE` 타입 저장으로 시간대 문제를 원천 차단 |
| 평점 | ✅ | 0.5~5.0, 0.5 단위 (별 반 개 탭/드래그) | 통계의 평균 평점·분포에 사용 |
| 서평 | ⬜ | 최대 2,000자, 줄바꿈 허용 | 비공개(커뮤니티가 없으므로 공유 노출 없음) |
| 카테고리 | 자동 | 도서 정보로 자동 분류. 사용자가 기록 단위로 바꿀 수 있음 | §4.6 |

- **다시 읽기**: 같은 책을 여러 번 기록할 수 있다. 목록에 "2회차" 뱃지를 붙이고, 통계에서는 각각 1권으로 센다(설정에서 "다시 읽은 책은 1권으로 세기"로 바꿀 수 있게 하는 것은 2차 과제).
- **중복 방지**: 같은 책·같은 날짜로 다시 저장하면 "이미 기록한 책이에요. 수정할까요?"로 안내한다.
- **수정/삭제**: 기록 상세에서 할 수 있다. 삭제는 확인 시트를 거치며 5초 실행 취소 토스트를 띄운다.

### 4.4 기록 탭 화면 구성
```
기록                                    [+]
┌───────────────────────────────────────┐
│ 2026년  ◀ ▶      [서재] [리스트] [캘린더] │
│ ┌───────────┐ ┌───────────┐ ┌────────┐ │
│ │ 올해 32권   │ │ 이번 달 3권 │ │ 평균 4.1│ │  ← 요약 카드 (탭하면 통계로 이동)
│ └───────────┘ └───────────┘ └────────┘ │
│  [전체] [소설] [에세이] [인문] [경제] ... │  ← 카테고리 필터 칩
│  ┌──┐ ┌──┐ ┌──┐                        │
│  │  │ │  │ │  │   서재 보기: 표지 그리드  │
│  └──┘ └──┘ └──┘                        │
│              [ 통계 자세히 보기 → ]       │
└───────────────────────────────────────┘
```
- **서재 보기**: 표지 3열 그리드, 읽은 날짜 최신순.
- **리스트 보기**: 표지·제목·저자·날짜·별점·서평 첫 줄.
- **캘린더 보기**: 월 달력의 날짜 칸에 그날 읽은 책 표지 썸네일을 놓는다(한국 독서앱 사용자에게 익숙한 '독서 달력').
- 빈 상태: `EmptyState` — "첫 책을 기록해보세요" + [책 기록하기] 버튼.

### 4.5 통계 화면
| 영역 | 내용 | 차트 |
| :--- | :--- | :--- |
| 기간 선택 | **연 / 월** 세그먼트 + 이전·다음 화살표. '전체 기간'도 둔다 | — |
| 요약 | 읽은 권수, 읽은 쪽수(쪽수 정보가 있는 책만 합산하고 그 사실을 표기), 평균 평점, 서평 쓴 책 수 | 숫자 타일 |
| 시간 흐름 | 연 단위: 월별 권수 / 월 단위: 주별 권수, 지난해·지난달 대비 증감 | 막대 |
| 카테고리 | 카테고리별 권수와 비율, 탭하면 해당 기록 목록 | 도넛 + 순위 리스트 |
| 평점 분포 | 0.5~5.0 구간별 권수, "가장 높게 평가한 책" 3권 | 가로 막대 |
| 작가·출판사 | 많이 읽은 작가 Top 5, 출판사 Top 5 | 순위 리스트 |
| 연도 비교 (전체 기간) | 연도별 권수 추이 | 막대 |

- 차트는 키즈에서 쓰던 **recharts** 를 그대로 쓰고, 색은 Forest Green 계열 단색 그라데이션(Design.md 6.2)을 따른다.
- 모든 집계는 **읽은 날짜(read_date) 기준**이다(기록한 날 기준이 아님). 날짜는 KST 달력 날짜다.
- 기록이 3권 미만이면 차트 대신 "기록이 쌓이면 보여드릴게요" 안내를 띄운다.

### 4.6 카테고리 체계
도서 API마다 분류가 다르므로 **북콕 표준 카테고리** 로 정규화한다.

| 코드 | 이름 | 주요 매핑 근거 |
| :--- | :--- | :--- |
| NOVEL | 소설 | YES24 소설/시/희곡 > 소설, KDC 8xx 중 소설 |
| POEM_ESSAY | 시·에세이 | YES24 에세이, 시 / KDC 81x·814 |
| HUMANITIES | 인문 | YES24 인문, KDC 1xx(철학)·7xx(언어) |
| SOCIETY | 사회·정치 | YES24 사회 정치, KDC 3xx |
| ECON_BIZ | 경제·경영 | YES24 경제 경영, KDC 32x |
| SELF_DEV | 자기계발 | YES24 자기계발 |
| SCIENCE | 과학 | YES24 자연과학, KDC 4xx |
| HISTORY | 역사 | YES24 역사, KDC 9xx |
| ART | 예술·대중문화 | YES24 예술, KDC 6xx |
| IT | IT·컴퓨터 | YES24 IT 모바일, KDC 004·005 |
| TRAVEL_HOBBY | 여행·취미·건강 | YES24 여행/취미/건강, KDC 5xx 일부·98x |
| RELIGION | 종교 | KDC 2xx |
| COMICS | 만화 | YES24 만화/라이트노벨 |
| CHILD_YA | 어린이·청소년 | YES24 어린이/청소년 |
| ETC | 기타 | 매핑 실패 |

- **원본 분류(YES24 카테고리 경로, KDC)를 함께 저장** 해서 매핑 규칙을 바꿔도 다시 분류할 수 있게 한다.
- 매핑 우선순위: YES24 카테고리 → 정보나루/국립중앙도서관 KDC → `ETC`.
- 사용자가 기록에서 카테고리를 바꾸면 그 기록에만 적용한다(`reading_records.category_override`).

---

## 5. Google Cloud 아키텍처

### 5.1 서비스 선택
| 역할 | 선택 | 이유 |
| :--- | :--- | :--- |
| 인증 | **Firebase Authentication** (Identity Platform 업그레이드) | Google·Apple 네이티브 로그인 지원(`@capacitor-firebase/authentication`), 카카오는 Identity Platform의 OIDC 공급자로 연결, MAU 5만까지 무료 |
| API 서버 | **Cloud Run** (`bookok-api-gateway`, Node.js/TypeScript + Hono) | 요청이 없으면 0으로 줄어 비용이 거의 안 듦. 외부 API 키 은닉, 기록·통계 API 제공 |
| 추천 서버 | **Cloud Run** (`bookok-api` — 조직에 있는 FastAPI 레포를 그대로 배포) | 이미 설계된 추천 계약을 재사용 |
| 웹 | **Cloud Run** (Next.js standalone 컨테이너) + Cloud CDN(선택) | 서울 리전에서 SSR. 앱은 정적 export로 Capacitor에 번들 |
| DB | **Cloud SQL for PostgreSQL 16** (서울, Enterprise, 가장 작은 인스턴스) | 연·월·카테고리 통계는 SQL `GROUP BY` 한 번이면 끝남. Supabase에서 쓰던 Postgres 경험과 마이그레이션 방식을 그대로 활용 |
| 비밀값 | **Secret Manager** | YES24·정보나루·AI 키, DB 비밀번호 |
| 파일 | **Cloud Storage** | 프로필 이미지, 직접 입력한 책 표지, 데이터 내보내기 파일 |
| AI | **OpenAI API** (키는 Secret Manager, 호출은 Cloud Run에서만) | 키즈에서 검증된 프롬프트·응답 품질을 그대로 활용. Vertex AI Gemini 전환은 추후 비용·품질 비교 후 결정 |
| 푸시 | **Firebase Cloud Messaging** | "이번 달 아직 기록이 없어요" 리마인더(2차) |
| 분석 | **Google Analytics for Firebase → BigQuery Export** | 퍼널·리텐션 분석, 키즈의 `analytics` 테이블 대체 |
| 안정성 | **Firebase Crashlytics**, **Cloud Logging/Monitoring**, **Error Reporting** | 앱 크래시·API 오류 알림 |
| 배치 | **Cloud Scheduler → Cloud Run Jobs** | 도서 메타데이터 갱신, 카테고리 재매핑, 인기 도서 캐시 |
| 배포 | **GitHub Actions + Workload Identity Federation → Artifact Registry → Cloud Run** | 서비스 계정 키 파일 없이 배포 |
| IaC | **Terraform** (`infra/`) | dev/prod 환경을 같은 코드로 재현 |

### 5.2 구성도
```mermaid
flowchart LR
  subgraph Client
    APP[Capacitor 앱<br/>iOS / Android<br/>Next.js static export]
    WEB[웹 브라우저]
  end

  subgraph Firebase
    AUTH[Firebase Auth<br/>Google · Apple · Kakao OIDC]
    GA[Analytics / Crashlytics / FCM]
  end

  subgraph GCP["Google Cloud · asia-northeast3 (Seoul)"]
    WEBRUN[Cloud Run: web<br/>Next.js SSR]
    GW[Cloud Run: api-gateway<br/>Hono · TypeScript]
    REC[Cloud Run: bookok-api<br/>FastAPI 추천]
    SQL[(Cloud SQL<br/>PostgreSQL 16)]
    SM[Secret Manager]
    GCS[(Cloud Storage)]
    VAI[OpenAI API<br/>via Secret Manager 키]
    JOBS[Cloud Run Jobs<br/>+ Cloud Scheduler]
    BQ[(BigQuery)]
  end

  EXT[YES24 Open API<br/>정보나루 · 국립중앙도서관]

  APP -- ID 토큰 --> GW
  WEB --> WEBRUN --> GW
  APP <--> AUTH
  WEB <--> AUTH
  GW -- 토큰 검증 --> AUTH
  GW --> SQL
  GW --> REC
  GW --> VAI
  GW --> GCS
  GW --> EXT
  GW -. 키 조회 .-> SM
  JOBS --> SQL
  JOBS --> EXT
  APP --> GA --> BQ
```

### 5.3 프로젝트·환경 구성
| GCP 프로젝트 | 용도 | 비고 |
| :--- | :--- | :--- |
| `bookok-dev` | 개발·QA | Cloud SQL 가장 작은 인스턴스, 야간 중지 스케줄 |
| `bookok-prod` | 운영 | 자동 백업 7일, 시점 복구(PITR) 활성 |

- 두 프로젝트 모두 Firebase 프로젝트로 연결(Firebase 앱: iOS·Android·Web 각 1개).
- 결제 계정에 **예산 알림** 설정: 월 3만 원 / 5만 원 / 10만 원 단계별 알림.
- 기존 키즈의 Google 로그인 OAuth 클라이언트(GCP 프로젝트 `54141143854`)와는 **분리** 한다.

### 5.4 인증 흐름
1. 앱: `@capacitor-firebase/authentication`으로 네이티브 Google/Apple 로그인 → Firebase ID 토큰 획득.
2. 모든 API 요청에 `Authorization: Bearer <ID token>`을 붙인다.
3. API Gateway가 Firebase Admin SDK로 토큰을 검증하고 `firebase_uid` → `users.id`로 매핑한다(첫 요청 때 사용자 행을 만든다).
4. **모든 쿼리는 서버가 토큰에서 꺼낸 `user_id`로만 필터한다.** 클라이언트가 보낸 user_id는 믿지 않는다.
5. 방어선을 하나 더 두기 위해 Postgres RLS를 켜고, 요청마다 `SET LOCAL app.user_id = ...`를 걸어 정책 `user_id = current_setting('app.user_id')::uuid`로 한 번 더 막는다.

> iOS 정책상 Google 로그인을 제공하면 **Sign in with Apple도 필수** 다. 계정 삭제 기능(앱 내)도 필수다.

### 5.5 예상 비용 (MAU 1,000명 이하 초기 기준, 대략치)
| 항목 | 월 예상 |
| :--- | :--- |
| Cloud SQL (prod 최소 인스턴스 + 스토리지 10GB + 백업) | 약 1.5~2.5만 원 |
| Cloud SQL (dev, 야간 중지) | 약 0.5~1만 원 |
| Cloud Run (web, api, 추천) | 무료 등급 안 ~ 수천 원 |
| Firebase Auth / Analytics / Crashlytics / FCM | 무료 |
| OpenAI API (AI 사서 사용량에 비례, GCP 외 별도 결제) | 수천 원~ |
| Secret Manager / Storage / Logging | 1천 원 미만 |
| **합계** | **약 2.5~5만 원** |

> 정확한 금액은 출시 전 GCP 가격 계산기로 다시 산정한다. 고정비의 대부분은 Cloud SQL이다(§11 대안 참고).

---

## 6. 데이터 모델 (Cloud SQL · PostgreSQL)

```mermaid
erDiagram
  users ||--o{ reading_records : writes
  books ||--o{ reading_records : "is recorded in"
  categories ||--o{ books : classifies
  categories ||--o{ reading_records : "overrides"
  users ||--o{ reading_goals : sets

  users {
    uuid id PK
    text firebase_uid UK
    text nickname
    text auth_provider
    timestamptz created_at
    timestamptz deleted_at
  }
  books {
    uuid id PK
    char13 isbn13 UK "직접 입력 도서는 NULL"
    text title
    text_arr authors
    text publisher
    date published_at
    text cover_url
    int page_count
    text category_code FK
    text source_category "YES24 원본 경로"
    text kdc
    text source "yes24 | nl | manual"
    uuid created_by "manual일 때만"
    timestamptz refreshed_at
  }
  categories {
    text code PK
    text name
    int sort_order
  }
  reading_records {
    uuid id PK
    uuid user_id FK
    uuid book_id FK
    date read_date
    numeric rating "0.5~5.0"
    text review "nullable, 2000자"
    text category_override FK
    timestamptz created_at
    timestamptz updated_at
  }
  reading_goals {
    uuid user_id FK
    int year
    int target_count
  }
```

### 6.1 핵심 제약·인덱스
```sql
-- 평점: 0.5 단위, 0.5~5.0
CHECK (rating BETWEEN 0.5 AND 5.0 AND (rating * 2) = floor(rating * 2))
-- 미래 날짜 금지(KST)는 API 검증(zod)에서 처리한다.
-- now()를 쓰는 CHECK는 덤프/복원 시 과거 데이터가 깨질 수 있어 DB 제약으로 두지 않는다.
-- 같은 책·같은 날 중복 기록 방지
UNIQUE (user_id, book_id, read_date)
CHECK (char_length(review) <= 2000)

-- 통계·목록의 주 접근 경로
CREATE INDEX ON reading_records (user_id, read_date DESC);
CREATE INDEX ON reading_records (book_id);
```

### 6.2 통계 쿼리 예시 (연 단위, 월별·카테고리별)
```sql
-- 월별 권수
SELECT date_trunc('month', read_date)::date AS month, count(*) AS books
FROM reading_records
WHERE user_id = $1 AND read_date >= make_date($2, 1, 1) AND read_date < make_date($2 + 1, 1, 1)
GROUP BY 1 ORDER BY 1;

-- 카테고리별 권수 (사용자 지정 카테고리 우선)
SELECT COALESCE(r.category_override, b.category_code, 'ETC') AS category, count(*) AS books
FROM reading_records r JOIN books b ON b.id = r.book_id
WHERE r.user_id = $1 AND r.read_date >= $2 AND r.read_date < $3
GROUP BY 1 ORDER BY 2 DESC;
```
- 한 사람의 기록은 많아야 수천 건이라 **집계 테이블 없이 실시간으로 계산** 해도 충분히 빠르다. 사용자가 크게 늘면 그때 월별 요약 테이블을 둔다.

---

## 7. API 명세 (api-gateway, `/v1`)

| 메서드 | 경로 | 설명 |
| :--- | :--- | :--- |
| GET | `/books/search?q=&page=` | 도서 검색(YES24 → 결과 없으면 정보나루). 결과를 `books`에 캐시 |
| GET | `/books/:isbn13` | 도서 상세 + 도서관 소장·대출 상태 |
| POST | `/books/manual` | 직접 입력 도서 등록 |
| GET | `/records?from=&to=&category=&cursor=` | 내 기록 목록(커서 페이지네이션) |
| POST | `/records` | 기록 생성 `{ bookId, readDate, rating, review? }` |
| GET / PATCH / DELETE | `/records/:id` | 기록 조회·수정·삭제 |
| GET | `/stats/summary?period=year\|month&year=&month=` | 요약 타일 + 지난 기간 대비 |
| GET | `/stats/timeline?period=&year=&month=` | 월별/주별 권수 |
| GET | `/stats/categories?period=&year=&month=` | 카테고리 분포 |
| GET | `/stats/ratings?...` · `/stats/authors?...` | 평점 분포, 작가·출판사 Top 5 |
| GET | `/stats/years` | 연도별 추이(전체 기간) |
| POST | `/recommend` | `bookok-api` 프록시 |
| POST | `/chat` | AI 사서(내 최근 기록 20건을 맥락으로 넣음) |
| GET / PATCH / DELETE | `/me` | 프로필 조회·수정, **계정 삭제**(기록 영구 삭제) |

- 입력 검증: `zod` 스키마를 `packages/shared`에 두고 앱과 서버가 같이 쓴다.
- 요청 제한: 사용자·IP별 레이트 리밋(검색 분당 30회 등).
- 외부 API 응답 캐시: `books` 테이블(ISBN 기준, 30일 후 갱신) + 인스턴스 메모리 LRU.

---

## 8. 레포지토리 구성

### 8.1 레포: `bookok-e/bookok-app` (모노레포, pnpm workspaces)
```
bookok-app/
├── apps/
│   ├── web/                # Next.js 16 + Capacitor 8 (키즈 UI를 이식한 FSD 구조)
│   │   ├── app/(main)/     # home, recommend, chat, records, mypage, search, book
│   │   ├── src/{widgets,features,shared}
│   │   ├── android/ ios/
│   │   └── capacitor.config.ts   # appId: com.bookok.reader, appName: 북콕
│   └── api/                # Cloud Run api-gateway (Hono + TypeScript)
│       ├── src/routes/     # books, records, stats, me, chat, recommend
│       ├── src/db/         # Drizzle ORM 스키마 + 마이그레이션
│       └── Dockerfile
├── packages/
│   └── shared/             # zod 스키마, API 타입, 카테고리 상수
├── infra/                  # Terraform (dev, prod)
├── docs/                   # 이 기획서, Design.md(성인판), ADR
├── scripts/
└── .github/workflows/      # web/api 배포, iOS/Android 빌드
```
- 추천 엔진은 기존 `bookok-e/bookok-api` 레포를 독립적으로 유지하고 Cloud Run 서비스로만 연결한다.
- 키즈 코드는 **포크하지 않고 필요한 파일만 복사** 한다. 키즈 전용 히스토리·마이그레이션·아동 데이터 흔적이 새 레포에 남지 않게 하기 위해서다.

### 8.2 FSD 의존성 규칙 (키즈와 동일하게 유지)
`app → widgets → features → shared` 단방향. 신규 모듈 배치:
- `features/records` (기록 폼, 별점 입력, 기록 카드, 기록 API 훅)
- `features/stats` (통계 API 훅, 기간 선택 상태)
- `widgets/records` (서재/리스트/캘린더 뷰), `widgets/stats` (차트 대시보드)
- `shared/api/client.ts` (Firebase ID 토큰을 자동으로 붙이는 fetch 래퍼)

### 8.3 CI/CD
| 워크플로 | 트리거 | 단계 |
| :--- | :--- | :--- |
| `ci.yml` | PR | typecheck, lint, 단위 테스트, API 통합 테스트(Postgres 서비스 컨테이너) |
| `deploy-api.yml` | `main` 푸시(apps/api 변경) | WIF 인증 → 이미지 빌드 → Artifact Registry → `bookok-dev` 배포 → 수동 승인 → `bookok-prod` |
| `deploy-web.yml` | `main` 푸시(apps/web 변경) | 위와 동일 |
| `migrate.yml` | 수동 | Cloud SQL Auth Proxy로 Drizzle 마이그레이션 |
| `ios.yml` / `android.yml` | 태그 `v*` | 키즈의 서명·아카이브 파이프라인을 재사용(번들 ID·프로비저닝만 교체) |

---

## 9. 개인정보·보안·정책

- **수집 항목 최소화**: 이메일(로그인 공급자 제공), 닉네임, 독서 기록. 생년월일·실명은 받지 않는다.
- **데이터 위치**: DB·스토리지는 서울 리전. Firebase Auth·Analytics는 해외 처리 가능성이 있으므로 개인정보처리방침에 **국외 이전 항목** 을 명시한다.
- **계정 삭제**: 앱 안에서 바로 삭제 → `users.deleted_at` 표시 → 7일 뒤 배치로 기록·프로필 이미지까지 영구 삭제, Firebase 사용자도 삭제.
- **비밀값**: 모든 키는 Secret Manager에 두고 Cloud Run에 환경변수로 주입. 프론트엔드 번들에는 Firebase 공개 설정만 들어간다.
- **최소 권한 IAM**: Cloud Run 서비스별 전용 서비스 계정(`api-gateway`는 Cloud SQL Client + 필요한 시크릿 접근만).
- **YES24 약관**: 키즈에서 쓰던 저작권 표기(`Yes24Attribution`)와 구매 링크 규칙을 그대로 지킨다. 표지 이미지는 URL만 저장하고 복제하지 않는다.
- **청소년 사용**: 성인 대상이지만 연령 제한은 두지 않는다(만 14세 미만 가입 시 법정대리인 동의 문제 → 가입 화면에 "만 14세 이상" 확인 체크).

---

## 10. 일정 (약 9주)

| 단계 | 기간 | 산출물 | 완료 기준 |
| :--- | :--- | :--- | :--- |
| **P0. 분리 준비** | 1주 | 키즈 리브랜딩 PR, 신규 레포, GCP dev/prod 프로젝트, Firebase 연결, WIF, Terraform 기본 | 키즈 스토어 이름 변경 제출, `hello` API가 Cloud Run dev에서 응답 |
| **P1. 골격 이식** | 2주 | 키즈 UI 이식, 키즈 전용 기능 제거, 탭 교체, Firebase 로그인(Google·Apple), 검색·도서 상세 API | 앱에서 로그인 → 검색 → 상세까지 동작 |
| **P2. 독서 기록 MVP** | 2주 | DB 스키마, 기록 CRUD API, 기록 입력 바텀시트, 서재/리스트 보기, 직접 입력 도서 | 30초 안에 기록 저장, 수정·삭제 동작 |
| **P3. 통계** | 1.5주 | 통계 API, 통계 화면(연/월, 카테고리, 평점, 작가), 캘린더 보기, 카테고리 매핑 배치 | 연·월·카테고리 수치가 기록과 정확히 일치(테스트) |
| **P4. 출시 준비** | 1.5주 | AI 사서 이식(OpenAI, Cloud Run 경유), 계정 삭제, 개인정보처리방침, Crashlytics, 스토어 자료, QA | iOS·Android 심사 통과 |
| **P5. 출시 후** | 지속 | 아래 백로그 | 지표 기반 우선순위 |

### 출시 후 백로그 (우선순위 순)
1. 연간 독서 목표 + 달성률 링
2. 바코드(ISBN) 스캔으로 책 찾기 (`@capacitor-mlkit/barcode-scanning`)
3. 연말 결산 리포트 + 공유 이미지 카드
4. 읽고 싶은 책 / 읽는 중 상태 (현재는 '다 읽은 책'만 기록)
5. 데이터 내보내기(CSV) / 다른 앱 기록 가져오기
6. 기록 리마인더 푸시
7. 북콕 키즈 부모 계정 연동

---

## 11. 결정 사항 (2026-12-03 확정)

| # | 항목 | 결정 | 비고 |
| :---: | :--- | :--- | :--- |
| 1 | 신규 레포 | `bookok-e/bookok-app` (private) | 모노레포 |
| 2 | 신규 앱 번들 ID | `com.bookok.reader` | 키즈는 `com.bookok.kr` 유지 |
| 3 | DB | **Cloud SQL for PostgreSQL** | GCP 계정·결제는 오너가 별도 제공 → 받은 뒤 `bookok-dev`/`bookok-prod` 구성 |
| 4 | AI 공급자 | **OpenAI 유지** | Secret Manager 보관, api-gateway에서만 호출 |
| 5 | 카카오 로그인 | 출시 후(2차) | Identity Platform OIDC 연동 검증 필요 |
| 6 | 같은 책 다시 읽기 집계 | 기록마다 1권 | 설정 토글은 2차 |
| 7 | 웹 서비스 범위 | 앱 우선, 웹은 랜딩 + 기록 열람 | |

## 12. 리스크와 대응

| 리스크 | 영향 | 대응 |
| :--- | :--- | :--- |
| 스토어 이름 '북콕' 충돌 | 출시 지연 | P0에서 키즈 이름 변경을 가장 먼저 제출 |
| YES24 API 호출 한도·장애 | 검색 불가 | 정보나루 대체 검색, `books` 캐시, 직접 입력 경로 |
| 카테고리 매핑 품질 | 통계 신뢰도 하락 | 원본 분류 저장 + 재매핑 배치 + 사용자 수정 기능 |
| Cloud SQL 고정비 | 초기 비용 부담 | 최소 인스턴스, dev 야간 중지, 예산 알림 |
| 키즈 코드 이식 중 Supabase 의존성 잔존 | 빌드·런타임 오류 | `@supabase/*` import 0건을 CI 검사로 강제 |
| 두 앱 동시 운영 부담 | 개발 속도 저하 | 키즈는 유지보수 모드(보안·버그 수정만) 선언 |
