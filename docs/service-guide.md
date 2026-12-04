# 북콕 키즈 — 서비스 지침서 (에이전트·개발자용)

> 이 폴더(`bookok_kids`)는 **북콕 키즈** 서비스만 다룬다. 작업을 시작하기 전에 이 문서와 [`AGENTS.md`](../AGENTS.md)를 먼저 읽는다.
> 최종 갱신: 2026-12-04

## 1. 서비스 지도 (두 서비스는 완전히 분리되어 있다)
| | **북콕 키즈** (이 폴더) | **북콕** (형제 서비스) |
| :--- | :--- | :--- |
| 대상 | 유아·초등 자녀를 둔 학부모, 어린이 | 모든 독서인(성인) |
| 폴더 / 저장소 | `bookok_kids` / `s-zuni/book-ok` | `bookok` / `bookok-e/bookok-app` (비공개) |
| 앱 ID | `com.bookok.kr` (변경 금지) | `com.bookok.reader` |
| 백엔드 | **Supabase** (Auth, PostgreSQL+RLS, Storage, Edge Functions) | Google Cloud (Cloud Run, Cloud SQL) + Firebase Auth |
| 로그인 | Supabase Auth (구글·애플, 이메일 로그인 없음) | Firebase Auth (구글·애플) |
| 웹 | `www.bookok.kr` (Vercel 프로젝트 `book-ok`) | `app.bookok.kr` (Vercel 프로젝트 `bookok-reader`) |
| 핵심 가치 | 자녀 문해력 진단, 맞춤 추천, 자녀별 독서 기록 | 읽은 책 기록과 통계 |

- 두 서비스는 **앱·로그인·데이터가 각각 별도**다. 같은 구글/애플 계정으로 로그인할 수는 있지만 서로의 회원 DB를 공유하지 않는다.
- 북콕(성인) 앱의 마이페이지에는 **북콕 키즈 바로가기 카드(이동 링크)만** 있다. 북콕에서는 자녀 정보·자녀 독서 기록을 **절대 보여주지 않는다.** 자녀 관리와 독서 기록은 키즈 앱 안에서만 이용한다.
- 공개 웹 `bookok.kr`은 앞으로 랜딩 + 도서 추천 페이지로 쓸 예정이다(§6 미결정 사항).

## 2. 작업 경계 (에이전트가 지켜야 할 것)
1. **이 폴더 안에서만 작업한다.** 북콕(`bookok`) 폴더의 파일을 읽을 수는 있어도 수정하지 않는다. 두 서비스에 걸친 변경이 필요하면 각 폴더에서 따로 작업하고 PR도 따로 올린다.
2. **키즈 데이터를 북콕으로 내보내지 않는다.** 자녀 이름·생년월일·독서 기록 등은 이 서비스의 Supabase 안에서만 다룬다. 북콕 쪽 API·DB로 보내는 코드를 만들지 않는다.
3. **`www.bookok.kr`의 서버 주소를 바꾸지 않는다.** 설치된 키즈 앱(네이티브)이 `https://www.bookok.kr`을 서버로 불러 쓴다. 이 도메인의 응답을 랜딩 페이지 등으로 바꾸면 이미 설치된 앱이 깨진다. 변경은 앱의 새 버전과 사용자 업데이트가 필요하다.
4. **앱 ID `com.bookok.kr`, 법적 상호 "북콕"은 유지한다.** 화면에 보이는 서비스명만 "북콕 키즈"다.
5. **새 기능은 이 서비스의 목적(유아·초등 자녀 독서)에 맞는 것만 추가한다.** 성인 독서 기록 기능은 북콕 서비스의 일이다.
6. 단, 현재 `app/recommend/*`(성인 AI 북 컨시어지, Beta)가 이 폴더에 남아 있다. 이 기능의 최종 위치(공개 웹의 도서 추천 페이지)는 미정이므로 **임의로 옮기거나 삭제하지 않는다.** 먼저 사용자에게 확인한다.

## 3. 기술 구조
- Next.js 16 (App Router) + React 19, Tailwind v4, Capacitor 8, FSD 경량 구조(`app → widgets → features → shared`, 단방향). 상세 규칙은 [`AGENTS.md`](../AGENTS.md).
- 라우트: `app/(main)/` = `home`, `book`, `chat`(AI 사서), `community`, `mypage`, `search`, `solution`(문해력 진단·독서 솔루션), `terms`, `privacy` / `app/admin` / `app/landing` / `app/intro` / `app/recommend`(성인 컨시어지).
- Supabase Edge Functions (`supabase/functions/`): `recommendations`(YES24 도서 조회·추천), `chat`, `library`, `literacy-test`, `reading-plan`, `delete-account`. 외부 API 키(OpenAI·YES24·도서관정보나루)는 여기서만 쓴다.
- 도서 데이터: YES24 Open API(`goodsSortNm` 분류), 도서관정보나루(소장·대출).
- 마이그레이션: `supabase/migrations/*.sql` — 기존 파일은 수정하지 않고 새 파일을 추가한다.

## 4. 데이터·보안·아동 서비스 규칙
- 자녀 개인정보(이름, 생년월일)와 독서 기록은 RLS(`parent_id = auth.uid()`)로 보호한다. RLS를 약화하는 변경은 하지 않는다.
- `supabase.auth.onAuthStateChange` 콜백 안에서 `await supabase.from(...)` 등 DB 쿼리를 하지 않는다(모바일 웹뷰 세션 락 데드락). 무거운 작업은 `setTimeout(..., 0)`으로 분리.
- 보호자 확인(`ParentalGate`) 등 아동 안전장치와 만 14세 미만 개인정보 보호 흐름을 우회하지 않는다. 외부 링크·구매·계정 설정은 보호자 확인 뒤에만 연다.
- **추천 도서는 어린이·유아·초등·청소년 분류만** 노출한다. YES24 키워드 검색은 `categoryId`를 적용하지 못하므로 `recommendations` 함수가 `goodsSortNm` 분류로 거른다(검색 화면 `apiType=Search`만 예외). 추천 기능을 고칠 때 이 필터를 제거하지 않는다.
- 키·토큰·서비스 롤 키는 코드와 Git에 두지 않는다.

## 5. 배포·운영
- 웹: Vercel(`book-ok`, `main` 푸시). 앱: Capacitor 네이티브 빌드(iOS/Android), 스토어 제출은 사람이 한다.
- **Edge Function은 머지만으로 반영되지 않는다.** `supabase functions deploy <함수명>`으로 배포해야 한다(CLI·로그인 필요).
- 스토어 표시명은 "북콕 키즈"로 변경 중이다(번들 ID는 그대로).
- 작업 후 `npm run typecheck`를 실행한다.

## 6. 미결정·진행 중 (2026-12-04 기준)
- 공개 웹 `bookok.kr`을 랜딩+도서 추천 페이지로 쓰는 방식(루트 도메인만 분리할지, 경로 분기할지, 앱 내장 전환 후 `www` 정리할지)은 **결정 전**이다. `www.bookok.kr`은 그동안 변경 금지.
- 두 서비스 간 계정 연결(구글/애플 고유 ID 기준)은 **설계만 논의된 상태이며 미구현**이다.
- 북콕 키즈 이름 변경 PR(#9)과 추천 도서 성인 노출 수정 PR(#10)은 머지·배포 대기 중일 수 있다. `git log`와 PR 상태를 먼저 확인한다.
