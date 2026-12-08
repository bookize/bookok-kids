# Book,ok Kids (북콕 키즈) GTM + GA4 풀-퍼널 분석 설계서

> **목적**: 웹(`bookok.kr`) 사용자 여정을 Google Tag Manager(`GTM-NFF46XTP`) + Google Analytics 4(GA4) 기반으로 정밀 계측하여, AARRR 퍼널 이탈 지점을 진단하고 북극성 지표(완독 기록 수) 성장을 검증한다.

---

## 1. 북극성 지표(NSM) 및 AARRR 핵심 KPI 체계

- **North Star Metric (북극성 지표)**: **월간 맞춤 추천 도서 완독 기록 수 (`reading_log_create`)**
  - 진단만 받고 이탈하는 것이 아니라, 맞춤 추천 도서를 탐색·대출·읽은 뒤 완독 기록까지 남길 때 제품의 핵심 가치(Aha-moment)가 완성된다.

| 퍼널 단계 | 핵심 질문 | 주요 측정 이벤트 | 핵심 지표 (KPI) |
| :--- | :--- | :--- | :--- |
| **Acquisition (획득)** | 어떤 채널이 랜딩 CTA·앱 다운로드·맛보기로 전환되는가? | `virtual_page_view`, `landing_cta_click`, `app_download_click`, `quick_trial_start`, `quick_trial_complete`, `quick_trial_cta_click` | 채널별 랜딩 전환율, 1분 맛보기 완료율(목표 > 80%), 맛보기→정밀진단 CTA 클릭률 |
| **Auth & Onboarding** | 로그인/가입 후 자녀 프로필과 도서관 등록까지 이어지는가? | `login_modal_open`, `login_attempt`, `login`, `sign_up`, `child_profile_create`, `favorite_library_add` | 로그인 시도→완료율, 가입 후 24시간 내 자녀 프로필 생성률, 자주가는 도서관 등록률 |
| **Activation (활성화)** | 정밀 문해력 진단의 어느 단계(낱말/읽기/문항)에서 이탈하는가? | `literacy_start`, `literacy_step_complete`, `literacy_abandon`, `literacy_complete` | 진단 시작→완료율(목표 > 70%), 단계별(`words`→`reading`→`quiz`) 드롭오프율 |
| **Core Value / Retention** | 진단 이후 도서 탐색, 도서관 대출, 완독 기록, AI 사서 활용이 지속되는가? | `book_search`, `book_card_click`, `book_view`, `book_scrap`, `library_holding_click`, `library_outbound_click`, `reading_log_create`, `ai_chat_send`, `reading_analysis_run` | 도서 상세→도서관 확인/외부이동 전환율, 추천→완독 기록 전환율(NSM), AI 사서 재사용률 |
| **Revenue (수익화)** | 도서 탐색 과정에서 YES24 제휴 구매 의향이 얼마나 발생하는가? | `affiliate_purchase_click` | 도서 상세 조회 대비 YES24 아웃바운드 CTR |
| **Referral (추천/참여)** | 진단 결과 공유와 학부모 커뮤니티 참여가 신규 유입을 만드는가? | `literacy_share_click`, `literacy_share_done`, `book_review_create`, `community_post_create` | 진단 완료 대비 공유율, 리뷰/커뮤니티 작성 전환율 |

---

## 2. 데이터 수집 아키텍처 (웹 전용 · 하이브리드 분리)

`bookok_kids`는 Next.js 16 App Router와 Capacitor 8(iOS/Android)을 단일 코드베이스로 사용한다. 아동 대상 앱스토어 심사 정책(Google Play Families / Apple App Review)과 이중 집계 방지를 위해 **웹 환경(`bookok.kr`)에서만 GTM/GA4를 실행**한다.

```mermaid
flowchart TD
    A["사용자 접속 (Next.js App Router)"] --> B{"빌드/런타임 환경"}
    B -->|"BUILD_TARGET=capacitor 또는 Capacitor.isNativePlatform()"| C["GTM 차단 (네이티브 앱 심사 보호)\nSupabase 체류시간 로그만 유지"]
    B -->|"경로 /admin/*"| D["GTM 차단 (관리자 트래픽 격리)"]
    B -->|"웹 브라우저 (일반 경로)"| E["GTM-NFF46XTP 로드 (app/layout.tsx)"]
    E --> F["AnalyticsTracker (SPA 라우팅 & 세션)"]
    F --> G{"DesktopLandingGate 판별"}
    G -->|"데스크톱 ≥1024px (비공개앱경로)"| H["virtual_page_view (view_mode: landing)"]
    G -->|"모바일 웹 또는 /book,/community/post 등"| I["virtual_page_view (view_mode: app)"]
    F --> J["user_context_update (SHA-256 해시 user_id + 비식별 속성)"]
    K["제품 인터랙션 (trackEvent)"] --> L["PII Blocklist 필터 + First-touch UTM 주입"]
    L --> M["window.dataLayer.push()"]
    H --> M
    I --> M
    J --> M
    M --> N["GTM-NFF46XTP → GA4 태그 전송 (app_env 기반 운영/개발 격리)"]
```

---

## 3. 전체 이벤트 택소노미 (Event Taxonomy)

### 3-1. 시스템·페이지뷰·컨텍스트 이벤트

| 이벤트명 | 발화 시점 | 구현 위치 | 주요 파라미터 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| `virtual_page_view` | 초기 진입 및 Next.js 라우트 변경 시 | `src/widgets/layout/AnalyticsTracker.tsx` | `page_path`, `page_location`, `page_title`, `service_key`, `view_mode` (`landing`\|`app`), `device_type`, `app_env`, `initial_utm_*` | GTM에서 GA4 `page_view` 태그로 매핑 |
| `user_context_update` | Auth 초기화·로그인·자녀/도서관 변경 시 | `src/widgets/layout/AnalyticsTracker.tsx` | `user_id` (`bk_<32hex>`), `user_properties` (`is_logged_in`, `has_child_profile`, `child_age_group`, `favorite_library_count`, `device_type`) | 이전 스냅샷과 동일하면 중복 미전송 |

### 3-2. Acquisition & Auth/Onboarding 이벤트

| 이벤트명 | 발화 시점 | 구현 위치 | 주요 파라미터 | GA4 주요 이벤트 |
| :--- | :--- | :--- | :--- | :---: |
| `landing_cta_click` | 랜딩 헤더/히어로/오퍼 CTA 클릭 시 | `src/widgets/landing/LandingPage.tsx` | `cta_location` (`header`\|`hero_primary`\|`hero_secondary`\|`offer`), `cta_label` | - |
| `app_download_click` | 랜딩 Google Play / App Store 링크 클릭 | `src/widgets/landing/LandingPage.tsx` | `store` (`google_play`\|`app_store`), `location` (`landing_download`) | 권장 |
| `quick_trial_start` | 1분 맛보기 첫 문항 보기 선택 시 | `src/widgets/solution/QuickLiteracyTrialWidget.tsx` | `question_id` | - |
| `quick_trial_complete` | 1분 맛보기 3문항 완료 시 | `src/widgets/solution/QuickLiteracyTrialWidget.tsx` | `correct_count`, `total_count` | - |
| `quick_trial_cta_click` | 맛보기 완료 후 정밀 진단/로그인 클릭 | `src/widgets/solution/QuickLiteracyTrialWidget.tsx` | `target` (`literacy_check`\|`login_save`) | - |
| `login_modal_open` | 로그인 모달 오픈 시 | `src/features/auth/LoginModalContext.tsx` | `trigger_path` | - |
| `login_attempt` | 소셜/이메일 로그인 시도 시 | `src/features/auth/LoginModal.tsx` | `method` (`google`\|`kakao`\|`apple`\|`email`) | - |
| `login` | 로그인 완료 시 (OAuth 복귀 포함) | `LoginModal.tsx`, `AnalyticsTracker.tsx` | `method` | - |
| `sign_up` | 신규 가입 완료 시 (`created_at` 120초 이내) | `src/widgets/layout/AnalyticsTracker.tsx` | `method` | **필수** |
| `child_profile_create` | 자녀 프로필 신규 등록 성공 시 | `ChildOnboardingModal.tsx`, `app/(main)/mypage/page.tsx` | `child_age_group`, `topic_count`, `source` (`onboarding_modal`\|`mypage`) | **필수** |
| `favorite_library_add` | 자주가는 도서관 등록 성공 시 | `app/(main)/mypage/page.tsx` | `library_count`, `region_code` | 권장 |

### 3-3. Activation (문해력 진단 퍼널) 이벤트

| 이벤트명 | 발화 시점 | 구현 위치 | 주요 파라미터 | GA4 주요 이벤트 |
| :--- | :--- | :--- | :--- | :---: |
| `literacy_start` | 정밀 문해력 진단 세션 로드 완료 시 | `src/features/literacy/useLiteracyTest.ts` | `grade`, `logged_in`, `word_quiz` | - |
| `literacy_step_complete` | 낱말퀴즈 완료 / 지문읽기 완료 시 | `src/features/literacy/useLiteracyTest.ts` | `step` (`words`\|`reading`), `grade`, (`word_correct_count`, `word_total_count` 또는 `reading_seconds`) | - |
| `literacy_abandon` | 진행 중 `진단 나가기` 확정 시 | `app/(main)/solution/literacy/page.tsx` | `abandoned_step` (`words`\|`reading`\|`quiz`), `grade` | - |
| `literacy_complete` | 최종 제출 및 채점 완료 시 | `src/features/literacy/useLiteracyTest.ts` | `grade`, `logged_in`, `saved`, `total_score`, `bli_tier`, `weakest_area`, `reading_seconds` | **필수** |

### 3-4. Core Value · NSM · Revenue · Referral 이벤트

| 이벤트명 | 발화 시점 | 구현 위치 | 주요 파라미터 | GA4 주요 이벤트 |
| :--- | :--- | :--- | :--- | :---: |
| `book_search` | 통합 도서 검색 API 응답 수신 시 | `app/(main)/search/page.tsx` | `search_term` (최대 60자), `result_count`, `page_num` | - |
| `book_card_click` | 홈·AI사서·진단리포트 도서 카드 클릭 | `HomeContent.tsx`, `chat/page.tsx`, `LiteracyReportPrescribedBooks.tsx` | `source` (`home_custom`\|`home_librarian`\|`home_award`\|`ai_chat`\|`literacy_report`), `book_id`, `position` | - |
| `book_view` | 도서 상세 페이지 데이터 로드 완료 시 | `app/(main)/book/BookDetailContent.tsx` | `book_id`, `book_category`, `has_purchase_link` | - |
| `book_scrap` | 도서 찜하기/취소 성공 시 | `app/(main)/book/BookDetailContent.tsx` | `book_id`, `book_category`, `action` (`add`\|`remove`) | - |
| `library_holding_click` | 도서 상세 내 동네 도서관 카드 클릭 | `app/(main)/book/BookDetailContent.tsx` | `book_id`, `loan_status` (`not_held`\|`loanable`\|`checked_out`) | - |
| `library_outbound_click` | 도서관 모달 청구기호 복사/홈페이지 이동 | `src/features/books/LibraryDetailModal.tsx` | `action` (`copy_call_number`\|`homepage`), `loan_status` | 권장 |
| `reading_log_create` | **완독 기록 DB 저장 성공 시 (NSM)** | `BookDetailContent.tsx`, `HomeContent.tsx` | `source` (`book_detail`\|`home_challenge`), `book_id`, `book_category`, `has_rating`, `difficulty_rating` 또는 `streak_days` | **필수 (NSM)** |
| `ai_chat_send` | AI 사서 채팅 메시지 전송 시 | `app/(main)/chat/page.tsx`, `src/widgets/chatbot/AIChatbot.tsx` | `chat_mode` (`recommend`\|`consult`\|`floating`), `has_active_child` | - |
| `reading_analysis_run` | 독서 성향 AI 분석 시작/완료/실패 시 | `app/(main)/solution/page.tsx` | `status` (`start`\|`complete`\|`error`), `read_book_count`, `has_observations` | - |
| `affiliate_purchase_click` | YES24 구매하기 버튼 클릭 시 | `src/features/books/Yes24PurchaseButton.tsx` | `partner` (`yes24`), `variant` (`compact`\|`full`), `book_id` | **필수** |
| `literacy_share_click` | 문해력 진단 공유 카드 버튼 클릭 시 | `src/widgets/solution/LiteracyReportView.tsx` | `grade` | - |
| `literacy_share_done` | 공유/다운로드 완료 시 | `src/widgets/solution/LiteracyReportView.tsx` | `method`, `grade` | 권장 |
| `book_review_create` | 도서 리뷰 등록 성공 시 | `app/(main)/book/BookDetailContent.tsx` | `book_id`, `rating` | - |
| `community_post_create` | 커뮤니티 게시글 등록 성공 시 | `app/(main)/community/write/page.tsx` | `category`, `has_image` | - |

### 3-5. AI 북 컨시어지 (`/recommend`) 이벤트

| 이벤트명 | 발화 시점 | 구현 위치 | 주요 파라미터 | GA4 주요 이벤트 |
| :--- | :--- | :--- | :--- | :---: |
| `concierge_submit` | `/recommend` 폼 제출 시 | `src/widgets/concierge/RecommendOnboardingWidget.tsx` | `age_group`, `page_range`, `category_count`, `is_edit` | 권장 |
| `concierge_result_view` | `/recommend/result` 결과 상태 노출 시 | `src/widgets/concierge/RecommendResultWidget.tsx` | `status` (`ready`\|`degraded`\|`empty`\|`crisis`\|`error`), `book_count`, `is_shared_view`, `error_code` | - |
| `concierge_toc_toggle` | 추천 도서 목차 미리보기 펼침 시 | `src/features/results/BookRecommendationCard.tsx` | `book_id` | - |
| `concierge_library_map_open` | 주변 도서관·서점 지도 모달 오픈 시 | `src/widgets/concierge/RecommendResultWidget.tsx` | `book_id` | - |
| `concierge_outbound_click` | 컨시어지 카드/모달 외부 이동(YES24/도서관/지도) | `src/widgets/concierge/RecommendResultWidget.tsx` | `target`, `book_id`, `source` (`card`\|`map_modal`) | 권장 |
| `concierge_feedback` | 도서 추천 피드백/아쉬운 점 선택 시 | `src/features/engagement/FeedbackButtons.tsx` | `book_id`, `feedback`, `reason_chip` | - |
| `concierge_relax_apply` | 조건 완화 제안 버튼 클릭 시 | `src/widgets/concierge/RecommendResultWidget.tsx` | `source` (`result_bar`) | - |
| `concierge_share` | 컨시어지 결과 링크 복사/네이티브 공유 시 | `src/features/results/ShareResultSheet.tsx` | `method` (`copy`\|`native_share`), `book_count`, `expose_concern` | - |

---

## 4. 아동 개인정보 보호 (Privacy-First) 및 데이터 정합성 정책

1. **PII 원천 차단**: `sanitizeParams()`가 `email`, `phone`, `name`, `child_name`, `nickname`, `birthdate`, `review_text`, `message`, `content`, `password` 키를 자동 폐기한다.
2. **익명 `user_id`**: Supabase UUID 원문 대신 `bookok_uid_v1:<uuid>`의 SHA-256 앞 32자리(`bk_...`)를 사용해 GA4 콘솔에서 개인을 역추적할 수 없도록 설계했다.
3. **비식별 세그먼트 속성**: 자녀 연령은 생년월일 대신 구간 값(`none` | `infant` | `toddler` | `lower_elem` | `upper_elem`)만 전송한다.
4. **OAuth UTM 유실 방지**: 카카오/구글 로그인 리다이렉트 시에도 첫 랜딩의 `utm_*` 파라미터를 `sessionStorage["bookok_initial_utm"]`에 First-touch로 보존해 모든 후속 이벤트(`initial_utm_source`, `initial_utm_medium`, `initial_utm_campaign` 등)에 자동 첨부한다.
5. **환경 격리**: `app_env` (`production`: `bookok.kr`/`www.bookok.kr`, `development`: `localhost`/`127.0.0.1`, `preview`: Vercel 프리뷰 도메인)와 `debug_mode: true`(비운영)를 모든 `dataLayer.push`에 자동 삽입해 운영 데이터를 보호한다.
