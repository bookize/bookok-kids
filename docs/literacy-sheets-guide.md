# 문해력 분석/점검 문제 Google Sheets 관리 가이드

문해력 지문(`literacy_passages`)과 지문 문항·낱말 퀴즈(`literacy_questions`)를 Google 스프레드시트([문해력_문제](https://docs.google.com/spreadsheets/d/1KT9q-Cq0VkpKaT6PVjR5wQ9mCcL54Ol89yrq7qpOYOI/edit))에서 직접 조회·수정·승인하고 Supabase DB와 동기화하는 워크플로우입니다.

---

## 1. 시트 탭 구성

| 탭 이름 | 대상 데이터 | 주요 컬럼 |
| :--- | :--- | :--- |
| `지문` | 지문 본문 및 메타데이터 | `id`, `grade_level` (0~6), `genre`, `title`, `content`, `interest_tags`, `key_vocabularies`, `source_attribution`, `word_count`, `char_count`, `is_active` |
| `지문문항` | 지문 기반 4대 영역 객관식 문항 | `id`, `passage_id`, `passage_title`, `grade_level`, `area`, `item_order`, `question`, `option_1`~`4`, `correct_answer` (1~4), `evidence`, `explanation`, `is_verified`, `review_note` |
| `낱말퀴즈` | 지문 없이 푸는 어휘 문항 | `id`, `grade_level` (0~6), `question_type`, `question`, `option_1`~`4`, `correct_answer` (1~4), `explanation`, `is_verified`, `review_note` |
| `안내` | 편집 규칙 및 CLI 요약 | 읽기 전용 참고 탭 (동기화 시 무시됨) |

### 편집 시 주의사항
- **기존 행의 `id`는 수정하지 마세요.** DB UUID 매칭에 사용됩니다.
- **새 지문/문항 추가 시 `id`는 비워 두세요.** DB 반영 시 UUID가 자동 생성됩니다.
- **새 지문과 문항을 함께 추가할 때**: `지문` 탭에 새 지문을 추가하고 `id`를 비워 둔 뒤, `지문문항` 탭에서도 `passage_id`를 비워 두고 `passage_title`만 지문 제목과 똑같이 맞추면 자동으로 연결됩니다.
- **`correct_answer`는 `1~4` 번호를 사용합니다.** (DB 저장 시 `0~3`으로 자동 변환)
- **`evidence` 원문 일치**: `지문문항`의 `evidence`는 반드시 연결된 지문의 `content` 안에 포함된 문장이어야 합니다(공백 차이는 허용).

---

## 2. 동기화 명령어

기본 시트 ID(`1KT9q-Cq0VkpKaT6PVjR5wQ9mCcL54Ol89yrq7qpOYOI`)는 스크립트에 내장되어 있으며, `.env.local`의 `LITERACY_SHEET_ID` 또는 `--sheet-id`로 재정의할 수 있습니다.

### 1) 시트 유효성 검사 (DB 변경 없음)
```bash
npm run literacy:sheets:validate
```

### 2) 시트 → DB 반영 미리보기 (dry-run)
```bash
npm run literacy:sheets:pull -- --dry-run
```

### 3) 시트 → DB 실제 반영
```bash
npm run literacy:sheets:pull
```
- 시트에서 새로 추가한 행의 발급된 UUID를 시트에 다시 채우려면 `--sync-ids`를 붙입니다:
  ```bash
  npm run literacy:sheets:pull -- --sync-ids
  ```
- 시트에서 제외한 행을 DB에서 비활성화(`is_active=false` / `is_verified=false`)하려면 `--deactivate-missing`을 붙입니다(기존 진단 이력 보호를 위해 행 삭제는 수행하지 않습니다).

### 4) DB → 시트 내보내기
```bash
npm run literacy:sheets:push
```

### 5) AI 초안 JSON → 시트 병합 (`generate`/`validate` 연계)
```bash
npm run literacy:sheets:import -- --in scripts/literacy/data/validated.json
```

### 6) `gdrive` CLI가 없는 로컬 환경에서 사용하기 (`--file`)
Google 스프레드시트 메뉴에서 **파일 > 다운로드 > Microsoft Excel (.xlsx)**로 내려받은 뒤 `--file` 옵션을 넘기면 Google Drive CLI 없이도 동일하게 검증·반영할 수 있습니다.
```bash
npm run literacy:sheets:validate -- --file ./문해력_문제.xlsx
npm run literacy:sheets:pull -- --file ./문해력_문제.xlsx --dry-run
npm run literacy:sheets:pull -- --file ./문해력_문제.xlsx
npm run literacy:sheets:push -- --file ./literacy-export.xlsx
```
