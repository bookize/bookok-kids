# GTM (`GTM-NFF46XTP`) & GA4 콘솔 연동 매뉴얼

웹 코드(`app/layout.tsx`, `src/shared/lib/analytics.ts`, `src/widgets/layout/AnalyticsTracker.tsx`)는 이미 `GTM-NFF46XTP`와 `window.dataLayer`를 통해 모든 이벤트를 송출하도록 구현되어 있습니다. 아래 순서대로 **GTM 관리 콘솔**과 **GA4 관리 콘솔**을 설정하면 즉시 데이터 수집이 시작됩니다.

---

## 1. 사전 준비: GA4 측정 ID 확인

1. [Google Analytics](https://analytics.google.com/) → **관리(Admin)** → **데이터 스트림** → 웹 스트림 선택(없다면 `https://bookok.kr` 웹 스트림 생성).
2. 우측 상단의 **측정 ID(`G-XXXXXXXXXX`)**를 복사합니다.
3. **매우 중요 — 향상된 측정 중복 방지**:
   - 해당 웹 스트림의 **향상된 측정(Enhanced Measurement)** 설정(톱니바퀴 아이콘)을 엽니다.
   - **페이지 조회수** 항목에서 **"브라우저 기록 이벤트를 기반으로 한 페이지 변경(Page changes based on browser history events)" 체크를 해제**합니다.
   - 이유: Next.js App Router 페이지뷰는 코드의 `virtual_page_view` 이벤트가 `view_mode`(`landing` | `app`)와 함께 훨씬 정확하게 보내므로, 기본 히스토리 감지를 끄지 않으면 페이지뷰가 2번씩 잡힙니다.

---

## 2. GTM (`GTM-NFF46XTP`) 변수(Variables) 생성

GTM 워크스페이스 → **변수** → **사용자 정의 변수** → **새로 만들기**에서 아래 변수들을 생성합니다.

### 2-1. 상수 변수
| 변수 이름 | 유형 | 값 |
| :--- | :--- | :--- |
| `CONST - GA4 Measurement ID` | 상수(Constant) | `G-XXXXXXXXXX` (1단계에서 복사한 측정 ID) |

### 2-2. 데이터 영역 변수 (Data Layer Variables, 버전 2)
| GTM 변수 이름 | 데이터 영역 변수 이름 | 용도 |
| :--- | :--- | :--- |
| `DLV - user_id` | `user_id` | SHA-256 해시된 익명 사용자 ID |
| `DLV - app_env` | `app_env` | `production` / `preview` / `development` |
| `DLV - debug_mode` | `debug_mode` | 비운영 환경 DebugView 활성화 |
| `DLV - page_path` | `page_path` | SPA 가상 경로 + 쿼리 |
| `DLV - page_location` | `page_location` | 전체 URL |
| `DLV - page_title` | `page_title` | 문서 제목 |
| `DLV - service_key` | `service_key` | 서비스 영역 (`home`, `solution`, `chat`, `book` 등) |
| `DLV - view_mode` | `view_mode` | `landing` vs `app` 구분 |
| `DLV - device_type` | `device_type` | `mobile_web`, `desktop_web`, `tablet_web` |
| `DLV - initial_utm_source` | `initial_utm_source` | 세션 최초 유입 소스 (OAuth 후 유지) |
| `DLV - initial_utm_medium` | `initial_utm_medium` | 세션 최초 유입 매체 |
| `DLV - initial_utm_campaign` | `initial_utm_campaign` | 세션 최초 캠페인 |
| `DLV - up_is_logged_in` | `user_properties.is_logged_in` | 로그인 여부 |
| `DLV - up_has_child_profile` | `user_properties.has_child_profile` | 자녀 프로필 보유 여부 |
| `DLV - up_child_age_group` | `user_properties.child_age_group` | 자녀 연령대 구간 |
| `DLV - up_favorite_library_count` | `user_properties.favorite_library_count` | 등록 도서관 수 |

---

## 3. GTM 트리거(Triggers) 생성

GTM → **트리거** → **새로 만들기**에서 아래 3개의 트리거를 만듭니다.

1. **`CE - virtual_page_view`**
   - 트리거 유형: **맞춤 이벤트(Custom Event)**
   - 이벤트 이름: `virtual_page_view`
   - 실행 조건: 모든 맞춤 이벤트

2. **`CE - user_context_update`**
   - 트리거 유형: **맞춤 이벤트(Custom Event)**
   - 이벤트 이름: `user_context_update`
   - 실행 조건: 모든 맞춤 이벤트

3. **`CE - BookOk AARRR Events`**
   - 트리거 유형: **맞춤 이벤트(Custom Event)**
   - 이벤트 이름: 아래 정규식을 그대로 복사해 입력하고 **"정규 표현식 일치 사용(Use regex matching)"** 체크
   ```regex
   ^(landing_cta_click|app_download_click|quick_trial_start|quick_trial_complete|quick_trial_cta_click|login_modal_open|login_attempt|login|sign_up|child_profile_create|favorite_library_add|literacy_start|literacy_step_complete|literacy_abandon|literacy_complete|book_search|book_card_click|book_view|book_scrap|library_holding_click|library_outbound_click|reading_log_create|ai_chat_send|reading_analysis_run|affiliate_purchase_click|literacy_share_click|literacy_share_done|book_review_create|community_post_create|concierge_submit|concierge_result_view|concierge_toc_toggle|concierge_library_map_open|concierge_outbound_click|concierge_feedback|concierge_relax_apply|concierge_share)$
   ```

---

## 4. GTM 태그(Tags) 생성

### 태그 1. `GA4 - Google Tag (Config)`
- 태그 유형: **Google 태그(Google Tag)**
- 태그 ID: `{{CONST - GA4 Measurement ID}}`
- **구성 설정(Configuration settings)** 매개변수 추가:
  - `send_page_view`: `false` *(필수! `virtual_page_view`로 수동 전송하므로 자동 페이지뷰 끄기)*
  - `user_id`: `{{DLV - user_id}}`
  - `app_env`: `{{DLV - app_env}}`
  - `debug_mode`: `{{DLV - debug_mode}}`
- 트리거: **Initialization - All Pages** (또는 **All Pages**)

### 태그 2. `GA4 - Virtual Page View`
- 태그 유형: **Google 애널리틱스: GA4 이벤트**
- 측정 ID: `{{CONST - GA4 Measurement ID}}`
- 이벤트 이름: `page_view`
- 이벤트 매개변수:
  - `page_location`: `{{DLV - page_location}}`
  - `page_path`: `{{DLV - page_path}}`
  - `page_title`: `{{DLV - page_title}}`
  - `service_key`: `{{DLV - service_key}}`
  - `view_mode`: `{{DLV - view_mode}}`
  - `device_type`: `{{DLV - device_type}}`
  - `app_env`: `{{DLV - app_env}}`
  - `debug_mode`: `{{DLV - debug_mode}}`
  - `initial_utm_source`: `{{DLV - initial_utm_source}}`
  - `initial_utm_medium`: `{{DLV - initial_utm_medium}}`
  - `initial_utm_campaign`: `{{DLV - initial_utm_campaign}}`
- 트리거: `CE - virtual_page_view`

### 태그 3. `GA4 - User Context Update`
- 태그 유형: **Google 애널리틱스: GA4 이벤트**
- 측정 ID: `{{CONST - GA4 Measurement ID}}`
- 이벤트 이름: `user_context_update`
- 이벤트 매개변수:
  - `user_id`: `{{DLV - user_id}}`
  - `app_env`: `{{DLV - app_env}}`
  - `debug_mode`: `{{DLV - debug_mode}}`
- **사용자 속성(User Properties)**:
  - `is_logged_in`: `{{DLV - up_is_logged_in}}`
  - `has_child_profile`: `{{DLV - up_has_child_profile}}`
  - `child_age_group`: `{{DLV - up_child_age_group}}`
  - `favorite_library_count`: `{{DLV - up_favorite_library_count}}`
  - `device_type`: `{{DLV - device_type}}`
- 트리거: `CE - user_context_update`

### 태그 4. `GA4 - AARRR Product Events`
- 태그 유형: **Google 애널리틱스: GA4 이벤트**
- 측정 ID: `{{CONST - GA4 Measurement ID}}`
- 이벤트 이름: `{{Event}}` *(기본 내장 변수 `Event` 선택)*
- **기타 설정 → 전자상거래/데이터 영역에서 이벤트 매개변수 가져오기** 또는 주요 파라미터를 개별 DLV로 매핑:
  > 💡 **Tip**: GTM의 GA4 이벤트 태그는 `dataLayer.push`에 담긴 키를 자동 전달하지 않으므로, 분석에 쓰려는 핵심 매개변수(`cta_location`, `cta_label`, `store`, `target`, `method`, `child_age_group`, `source`, `grade`, `step`, `abandoned_step`, `total_score`, `bli_tier`, `weakest_area`, `search_term`, `result_count`, `book_id`, `book_category`, `action`, `loan_status`, `chat_mode`, `status`, `partner`, `variant`, `rating`, `category`, `app_env`, `debug_mode`, `device_type`, `initial_utm_source`, `initial_utm_medium`, `initial_utm_campaign`) 중 필요한 항목을 **데이터 영역 변수**로 등록해 이벤트 매개변수에 연결하세요.
- 트리거: `CE - BookOk AARRR Events`

---

## 5. GA4 콘솔 추가 설정 (보고서·퍼널 활용)

### 5-1. 주요 이벤트(Key Events / 전환) 지정
GA4 → **관리** → **데이터 표시** → **이벤트**에서 아래 5개 이벤트를 **주요 이벤트(Key Event)**로 켜둡니다.
1. `reading_log_create` (북극성 지표 — 완독 기록)
2. `literacy_complete` (활성화 — 문해력 진단 완료)
3. `sign_up` (신규 가입)
4. `child_profile_create` (자녀 온보딩 완료)
5. `affiliate_purchase_click` (YES24 제휴 전환)

### 5-2. 맞춤 측정기준(Custom Dimensions) 등록
GA4 → **관리** → **데이터 표시** → **맞춤 정의** → **맞춤 측정기준 만들기**:
- **사용자 범위 (User-scoped)**:
  - `is_logged_in`, `has_child_profile`, `child_age_group`, `favorite_library_count`, `device_type`
- **이벤트 범위 (Event-scoped)**:
  - `app_env`, `view_mode`, `service_key`, `initial_utm_source`, `initial_utm_medium`, `initial_utm_campaign`, `cta_location`, `grade`, `step`, `abandoned_step`, `weakest_area`, `book_category`, `loan_status`, `chat_mode`, `partner`, `source`

### 5-3. 개발·프리뷰 트래픽 필터링
- 코드에서 `localhost`와 프리뷰 도메인은 자동으로 `app_env = development | preview` 및 `debug_mode = true`를 보냅니다.
- GA4 → **관리** → **데이터 설정** → **데이터 필터** → **개발자 트래픽(Developer Traffic)** 필터를 **"활성(Active)"**으로 변경하면, 운영 보고서에는 `bookok.kr` 사용자만 집계되고 로컬 테스트는 **DebugView**에서만 확인할 수 있습니다.

---

## 6. QA 및 검증 체크리스트

1. **GTM 미리보기(Tag Assistant)**:
   - `http://localhost:3000` 또는 스테이징 URL 연결 후 `GTM-NFF46XTP` 컨테이너가 정상 인식되는지 확인.
   - 데스크톱(너비 ≥1024px) `/` 접속 시 `virtual_page_view`의 `view_mode`가 `"landing"`, 모바일 뷰포트(<1024px) `/` 접속 시 `"app"`으로 찍히는지 확인.
   - `/admin` 경로 진입 시 `gtm-init` 스크립트와 `dataLayer` 푸시가 차단되는지 확인.
2. **GA4 DebugView**:
   - 로컬에서 `?utm_source=instagram&utm_medium=social&utm_campaign=launch`로 접속 → 로그인 → 1분 맛보기 → 진단 시작/이탈/완료 → 도서 상세 → 도서관 모달 → 완독 기록까지 이벤트가 순차적으로 도착하고 `user_id`가 `bk_...` 해시 형태인지 확인.
   - 이메일·아이 이름·생년월일·리뷰 원문 등 PII가 어떤 이벤트 파라미터에도 노출되지 않는지 확인.
3. **GTM 게시(Publish)**:
   - 검증 완료 후 GTM 우측 상단 **제출(Submit)** → **게시(Publish)** 버튼을 눌러야 실제 `bookok.kr` 사용자에게 반영됩니다.
