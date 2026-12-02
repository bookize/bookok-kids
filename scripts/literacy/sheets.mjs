// 문해력 지문·문항 Google Sheets(.xlsx) 양방향 동기화 CLI
//
// 사용법:
//   node scripts/literacy/sheets.mjs push     [--sheet-id <ID>] [--file <out.xlsx>]
//   node scripts/literacy/sheets.mjs validate [--sheet-id <ID>] [--file <in.xlsx>]
//   node scripts/literacy/sheets.mjs pull     [--sheet-id <ID>] [--file <in.xlsx>] [--dry-run] [--deactivate-missing] [--sync-ids]
//   node scripts/literacy/sheets.mjs import   [--in <drafts.json>] [--words <words.json>] [--sheet-id <ID>] [--file <out.xlsx>] [--dry-run]
//
// - --sheet-id 생략 시 LITERACY_SHEET_ID 환경변수 또는 기본 시트(문해력_문제)를 사용합니다.
// - --file 을 지정하면 Google Drive CLI 없이 로컬 .xlsx 파일로 직접 내보내기/불러오기를 수행합니다.
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { pathToFileURL } from "url";
import { createClient } from "@supabase/supabase-js";
import {
    AREAS, BLOCKING_FLAGS, WORD_TYPES, buildWordOptions, checkPassage, checkQuestion, checkWordItem,
    compact, countWords, loadEnv, parseArgs, readJson,
} from "./lib.mjs";
import { buildXlsx, parseXlsx } from "./xlsx.mjs";

export const DEFAULT_SHEET_ID = "1KT9q-Cq0VkpKaT6PVjR5wQ9mCcL54Ol89yrq7qpOYOI";

export const SHEET_NAMES = {
    passages: "지문",
    passageQuestions: "지문문항",
    wordQuestions: "낱말퀴즈",
    guide: "안내",
};

const PASSAGE_HEADERS = [
    "id", "grade_level", "genre", "title", "content",
    "interest_tags", "key_vocabularies", "source_attribution",
    "word_count", "char_count", "is_active",
];

const PASSAGE_Q_HEADERS = [
    "id", "passage_id", "passage_title", "grade_level", "area", "item_order",
    "question", "option_1", "option_2", "option_3", "option_4", "correct_answer",
    "evidence", "explanation", "is_verified", "review_note",
];

const WORD_Q_HEADERS = [
    "id", "grade_level", "question_type", "question",
    "option_1", "option_2", "option_3", "option_4", "correct_answer",
    "explanation", "is_verified", "review_note",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseBoolCell(val, fallback = null) {
    if (typeof val === "boolean") return val;
    const raw = String(val ?? "").trim().toLowerCase();
    if (!raw) return fallback;
    if (["true", "1", "y", "yes", "예", "o"].includes(raw)) return true;
    if (["false", "0", "n", "no", "아니오", "x"].includes(raw)) return false;
    return null;
}

function parseIntCell(val) {
    const raw = String(val ?? "").trim();
    if (!raw) return NaN;
    const n = Number(raw);
    return Number.isInteger(n) ? n : NaN;
}

function normalizeText(v) {
    return String(v ?? "").replace(/\r\n/g, "\n").trim();
}

function parseTags(val) {
    return String(val ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
}

function parseKeyVocab(val) {
    const raw = String(val ?? "").trim();
    if (!raw) return { ok: true, value: [] };
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return { ok: false, error: "key_vocabularies는 JSON 배열이어야 합니다" };
        return { ok: true, value: parsed };
    } catch (e) {
        return { ok: false, error: `key_vocabularies JSON 파싱 오류: ${e.message}` };
    }
}

function buildGuideRows() {
    return [
        ["시트 구성", "지문", "문해력 점검 지문 본문 및 메타데이터를 관리합니다. (id는 DB UUID이므로 기존 행에서는 수정하지 마세요)"],
        ["시트 구성", "지문문항", "지문에 연결된 4대 영역(vocabulary, factual, inferential, critical) 객관식 문항을 관리합니다."],
        ["시트 구성", "낱말퀴즈", "지문 없이 푸는 학년별 어휘 퀴즈 문항을 관리합니다."],
        ["공통 규칙", "id (UUID)", "기존 행은 그대로 유지하세요. 새 지문/문항을 추가할 때는 비워 두면 DB 반영 시 자동 생성됩니다."],
        ["공통 규칙", "grade_level", "0=유아(만 5~6세), 1~6=초등 1~6학년 정수만 허용됩니다."],
        ["공통 규칙", "correct_answer", "시트에서는 1~4 번호를 사용합니다. (DB 저장 시 0~3 인덱스로 자동 변환됩니다)"],
        ["공통 규칙", "is_active / is_verified", "TRUE면 실제 서비스에 출제되고, FALSE면 저장만 되고 출제되지 않습니다."],
        ["지문 규칙", "interest_tags", "쉼표(,)로 구분된 관심사 태그 (예: animal, science, friendship)"],
        ["지문 규칙", "key_vocabularies", 'JSON 배열 형식 (예: [{"word":"수북이","meaning":"...","level":"기초"}])'],
        ["지문 규칙", "word_count / char_count", "참고용 표시 값입니다. DB 반영 시 content 본문을 기준으로 자동 재계산됩니다."],
        ["지문문항 규칙", "새 지문+문항 동시 추가", "지문 탭에 새 지문을 추가하고 id를 비워 둔 경우, 지문문항 탭에서도 passage_id를 비워 두고 passage_title만 정확히 같게 적으면 자동 연결됩니다."],
        ["지문문항 규칙", "area / item_order", "area는 vocabulary, factual, inferential, critical 중 하나, item_order는 영역 내 0부터 시작하는 정수입니다."],
        ["지문문항 규칙", "evidence", "지문 본문에 실제로 들어 있는 문장과 일치해야 합니다(공백 차이는 허용)."],
        ["낱말퀴즈 규칙", "question_type", `다음 중 하나: ${WORD_TYPES.join(", ")}`],
        ["동기화", "유효성 검사", "npm run literacy:sheets:validate"],
        ["동기화", "DB 반영 미리보기", "npm run literacy:sheets:pull -- --dry-run"],
        ["동기화", "DB에 반영 (시트 -> DB)", "npm run literacy:sheets:pull  (또는 파일 다운로드 후 -- --file 경로.xlsx)"],
        ["동기화", "시트 내보내기 (DB -> 시트)", "npm run literacy:sheets:push  (또는 -- --file 경로.xlsx)"],
    ];
}

/** DB의 지문·문항 데이터를 시트용 4개 탭 구조로 변환한다 */
export function buildSheetsFromDb({ passages, questions }) {
    const sortedPassages = [...(passages || [])].sort((a, b) => {
        if (a.grade_level !== b.grade_level) return a.grade_level - b.grade_level;
        return String(a.created_at || "").localeCompare(String(b.created_at || "")) ||
            String(a.title || "").localeCompare(String(b.title || ""));
    });

    const passageMap = new Map(sortedPassages.filter((p) => p.id).map((p) => [p.id, p]));
    const passageByTitle = new Map(sortedPassages.map((p) => [p.title, p]));
    const isWordQuestion = (q) => WORD_TYPES.includes(q.question_type) || (!q.passage_id && !q.passage_title);
    const resolvePassage = (q) => (q.passage_id ? passageMap.get(q.passage_id) : null) || passageByTitle.get(q.passage_title);

    const passageRows = sortedPassages.map((p) => [
        p.id,
        p.grade_level,
        p.genre,
        p.title,
        p.content,
        Array.isArray(p.interest_tags) ? p.interest_tags.join(", ") : "",
        JSON.stringify(p.key_vocabularies || []),
        p.source_attribution || "Book,ok 자체 제작 지문",
        p.word_count ?? countWords(p.content),
        p.char_count ?? String(p.content || "").trim().length,
        Boolean(p.is_active),
    ]);

    const passageQuestions = (questions || [])
        .filter((q) => !isWordQuestion(q))
        .sort((a, b) => {
            const pa = resolvePassage(a);
            const pb = resolvePassage(b);
            const ga = pa?.grade_level ?? 99;
            const gb = pb?.grade_level ?? 99;
            if (ga !== gb) return ga - gb;
            const ta = String(pa?.title || a.passage_title || "");
            const tb = String(pb?.title || b.passage_title || "");
            if (ta !== tb) return ta.localeCompare(tb);
            const aa = AREAS.indexOf(a.area);
            const ab = AREAS.indexOf(b.area);
            if (aa !== ab) return aa - ab;
            return (a.item_order ?? 0) - (b.item_order ?? 0);
        });

    const passageQRows = passageQuestions.map((q) => {
        const p = resolvePassage(q);
        const opts = Array.isArray(q.options) ? q.options : [];
        return [
            q.id || "",
            q.passage_id || "",
            p?.title || q.passage_title || "",
            p?.grade_level ?? "",
            q.area,
            q.item_order ?? 0,
            q.question,
            opts[0] ?? "",
            opts[1] ?? "",
            opts[2] ?? "",
            opts[3] ?? "",
            Number.isInteger(q.correct_answer) ? q.correct_answer + 1 : "",
            q.evidence ?? "",
            q.explanation ?? "",
            Boolean(q.is_verified),
            q.review_note ?? "",
        ];
    });

    const wordQuestions = (questions || [])
        .filter((q) => isWordQuestion(q))
        .sort((a, b) => {
            if ((a.grade_level ?? 99) !== (b.grade_level ?? 99)) return (a.grade_level ?? 99) - (b.grade_level ?? 99);
            if (String(a.question_type || "") !== String(b.question_type || "")) {
                return String(a.question_type || "").localeCompare(String(b.question_type || ""));
            }
            return String(a.created_at || "").localeCompare(String(b.created_at || "")) ||
                String(a.question || "").localeCompare(String(b.question || ""));
        });

    const wordQRows = wordQuestions.map((q) => {
        const opts = Array.isArray(q.options) ? q.options : [];
        return [
            q.id,
            q.grade_level,
            q.question_type,
            q.question,
            opts[0] ?? "",
            opts[1] ?? "",
            opts[2] ?? "",
            opts[3] ?? "",
            Number.isInteger(q.correct_answer) ? q.correct_answer + 1 : "",
            q.explanation ?? "",
            Boolean(q.is_verified),
            q.review_note ?? "",
        ];
    });

    return [
        {
            name: SHEET_NAMES.passages,
            headers: PASSAGE_HEADERS,
            rows: passageRows,
            colWidths: [38, 12, 12, 28, 72, 26, 44, 28, 12, 12, 12],
        },
        {
            name: SHEET_NAMES.passageQuestions,
            headers: PASSAGE_Q_HEADERS,
            rows: passageQRows,
            colWidths: [38, 38, 28, 12, 14, 12, 42, 28, 28, 28, 28, 14, 42, 46, 12, 24],
        },
        {
            name: SHEET_NAMES.wordQuestions,
            headers: WORD_Q_HEADERS,
            rows: wordQRows,
            colWidths: [38, 12, 16, 46, 26, 26, 26, 26, 14, 46, 12, 24],
        },
        {
            name: SHEET_NAMES.guide,
            headers: ["구분", "항목", "규칙 및 설명"],
            rows: buildGuideRows(),
            colWidths: [18, 26, 95],
            autoFilter: false,
        },
    ];
}

/** 파싱된 시트들을 검증하고 정규화된 엔티티 목록으로 변환한다 */
export function parseAndValidateSheets(sheets) {
    const byName = new Map(sheets.map((s) => [s.name.trim(), s]));
    const errors = [];
    const warnings = [];

    const passagesTab = byName.get(SHEET_NAMES.passages);
    const passageQsTab = byName.get(SHEET_NAMES.passageQuestions);
    const wordQsTab = byName.get(SHEET_NAMES.wordQuestions);

    if (!passagesTab) errors.push(`'${SHEET_NAMES.passages}' 시트를 찾을 수 없습니다`);
    if (!passageQsTab) errors.push(`'${SHEET_NAMES.passageQuestions}' 시트를 찾을 수 없습니다`);
    if (!wordQsTab) errors.push(`'${SHEET_NAMES.wordQuestions}' 시트를 찾을 수 없습니다`);
    if (errors.length) return { passages: [], passageQuestions: [], wordQuestions: [], errors, warnings };

    // 1. 지문 검증
    const passages = [];
    const seenPassageIds = new Set();
    const seenPassageTitles = new Set();
    const passageById = new Map();
    const passageByTitle = new Map();

    for (const row of passagesTab.objects) {
        const label = `[${SHEET_NAMES.passages} ${row._rowNumber}행]`;
        const id = normalizeText(row.id) || null;
        if (id && !UUID_RE.test(id)) {
            errors.push(`${label} id가 올바른 UUID 형식이 아닙니다: ${id}`);
            continue;
        }
        if (id && seenPassageIds.has(id)) {
            errors.push(`${label} 중복된 지문 id: ${id}`);
            continue;
        }

        const grade = parseIntCell(row.grade_level);
        const title = normalizeText(row.title);
        const genre = normalizeText(row.genre);
        const content = normalizeText(row.content);
        const interest_tags = parseTags(row.interest_tags);
        const vocabRes = parseKeyVocab(row.key_vocabularies);
        if (!vocabRes.ok) {
            errors.push(`${label} ${vocabRes.error}`);
            continue;
        }
        const is_active = parseBoolCell(row.is_active, true);
        if (is_active === null) {
            errors.push(`${label} is_active는 TRUE 또는 FALSE 여야 합니다: ${row.is_active}`);
            continue;
        }

        const candidate = {
            _rowNumber: row._rowNumber,
            id,
            grade_level: grade,
            genre,
            title,
            content,
            interest_tags,
            key_vocabularies: vocabRes.value,
            source_attribution: normalizeText(row.source_attribution) || "Book,ok 자체 제작 지문",
            word_count: countWords(content),
            char_count: content.length,
            is_active,
        };

        const { errors: pErrs, warnings: pWarns } = checkPassage(candidate);
        if (pErrs.length) {
            errors.push(`${label} ${pErrs.join("; ")}`);
            continue;
        }
        if (seenPassageTitles.has(title)) {
            errors.push(`${label} 중복된 지문 제목: ${title}`);
            continue;
        }
        pWarns.forEach((w) => warnings.push(`${label} [${title}] ${w}`));

        if (id) seenPassageIds.add(id);
        seenPassageTitles.add(title);
        passages.push(candidate);
        if (id) passageById.set(id, candidate);
        passageByTitle.set(title, candidate);
    }

    // 2. 지문문항 검증
    const passageQuestions = [];
    const seenPqIds = new Set();
    const seenPqSlot = new Set();
    const questionsByPassageKey = new Map();

    // 먼저 지문별로 묶기 위해 임시 파싱
    const pendingPqs = [];
    for (const row of passageQsTab.objects) {
        const label = `[${SHEET_NAMES.passageQuestions} ${row._rowNumber}행]`;
        const id = normalizeText(row.id) || null;
        if (id && !UUID_RE.test(id)) {
            errors.push(`${label} id가 올바른 UUID 형식이 아닙니다: ${id}`);
            continue;
        }
        if (id && seenPqIds.has(id)) {
            errors.push(`${label} 중복된 문항 id: ${id}`);
            continue;
        }

        const passageId = normalizeText(row.passage_id) || null;
        if (passageId && !UUID_RE.test(passageId)) {
            errors.push(`${label} passage_id가 UUID 형식이 아닙니다: ${passageId}`);
            continue;
        }
        const passageTitle = normalizeText(row.passage_title);
        const passage = (passageId ? passageById.get(passageId) : null) || (passageTitle ? passageByTitle.get(passageTitle) : null);
        if (!passage) {
            errors.push(`${label} 연결된 지문을 '${SHEET_NAMES.passages}' 탭에서 찾을 수 없습니다 (passage_id=${passageId || "-"}, passage_title=${passageTitle || "-"})`);
            continue;
        }
        if (passageId && passage.id && passageId !== passage.id) {
            errors.push(`${label} passage_id와 passage_title이 서로 다른 지문을 가리킵니다`);
            continue;
        }

        const area = normalizeText(row.area);
        const item_order = parseIntCell(row.item_order === "" ? 0 : row.item_order);
        if (!Number.isInteger(item_order) || item_order < 0 || item_order > 19) {
            errors.push(`${label} item_order는 0~19 정수여야 합니다: ${row.item_order}`);
            continue;
        }

        const sheetAnswer = parseIntCell(row.correct_answer);
        if (!Number.isInteger(sheetAnswer) || sheetAnswer < 1 || sheetAnswer > 4) {
            errors.push(`${label} correct_answer는 1~4 정수여야 합니다: ${row.correct_answer}`);
            continue;
        }

        const is_verified = parseBoolCell(row.is_verified, true);
        if (is_verified === null) {
            errors.push(`${label} is_verified는 TRUE 또는 FALSE 여야 합니다: ${row.is_verified}`);
            continue;
        }

        const passageKey = passage.id || `title:${passage.title}`;
        const slotKey = `${passageKey}|${area}|${item_order}`;
        if (seenPqSlot.has(slotKey)) {
            errors.push(`${label} 같은 지문·영역·순서(${passage.title} / ${area} / #${item_order})가 중복됩니다`);
            continue;
        }
        seenPqSlot.add(slotKey);
        if (id) seenPqIds.add(id);

        const qObj = {
            _rowNumber: row._rowNumber,
            _passage: passage,
            _passageKey: passageKey,
            id,
            passage_id: passage.id,
            passage_title: passage.title,
            area,
            item_order,
            question: normalizeText(row.question),
            options: [
                normalizeText(row.option_1),
                normalizeText(row.option_2),
                normalizeText(row.option_3),
                normalizeText(row.option_4),
            ],
            correct_answer: sheetAnswer - 1,
            evidence: normalizeText(row.evidence),
            explanation: normalizeText(row.explanation),
            is_verified,
            critic_score: is_verified ? 100 : 0,
            review_note: normalizeText(row.review_note) || null,
        };
        pendingPqs.push(qObj);
        if (!questionsByPassageKey.has(passageKey)) questionsByPassageKey.set(passageKey, []);
        questionsByPassageKey.get(passageKey).push(qObj);
    }

    for (const q of pendingPqs) {
        const label = `[${SHEET_NAMES.passageQuestions} ${q._rowNumber}행]`;
        const siblings = questionsByPassageKey.get(q._passageKey) || [];
        const flags = checkQuestion(q, q._passage.content, siblings);
        const blocking = flags.filter((f) => BLOCKING_FLAGS.has(f));
        const advisory = flags.filter((f) => !BLOCKING_FLAGS.has(f));
        if (blocking.length) {
            errors.push(`${label} [${q.passage_title}/${q.area}#${q.item_order}] ${blocking.join(", ")}`);
            continue;
        }
        if (advisory.length) {
            warnings.push(`${label} [${q.passage_title}/${q.area}#${q.item_order}] ${advisory.join(", ")}`);
        }
        passageQuestions.push(q);
    }

    // 활성 지문이 4대 영역 검수 문항을 갖추었는지 확인
    for (const p of passages) {
        if (!p.is_active) continue;
        const pKey = p.id || `title:${p.title}`;
        const qs = (questionsByPassageKey.get(pKey) || []).filter((q) => q.is_verified);
        const missing = AREAS.filter((a) => !qs.some((q) => q.area === a));
        if (missing.length) {
            warnings.push(`[${SHEET_NAMES.passages} ${p._rowNumber}행] 활성 지문 '${p.title}'에 검수 완료 문항이 없는 영역이 있습니다: ${missing.join(", ")}`);
        }
    }

    // 3. 낱말퀴즈 검증
    const wordQuestions = [];
    const seenWordIds = new Set();
    const seenWordExact = new Set();
    const seenWordCompact = new Map();

    for (const row of wordQsTab.objects) {
        const label = `[${SHEET_NAMES.wordQuestions} ${row._rowNumber}행]`;
        const id = normalizeText(row.id) || null;
        if (id && !UUID_RE.test(id)) {
            errors.push(`${label} id가 올바른 UUID 형식이 아닙니다: ${id}`);
            continue;
        }
        if (id && seenWordIds.has(id)) {
            errors.push(`${label} 중복된 낱말 문항 id: ${id}`);
            continue;
        }

        const grade_level = parseIntCell(row.grade_level);
        const question_type = normalizeText(row.question_type);
        const question = normalizeText(row.question);
        const options = [
            normalizeText(row.option_1),
            normalizeText(row.option_2),
            normalizeText(row.option_3),
            normalizeText(row.option_4),
        ];
        const sheetAnswer = parseIntCell(row.correct_answer);
        if (!Number.isInteger(sheetAnswer) || sheetAnswer < 1 || sheetAnswer > 4) {
            errors.push(`${label} correct_answer는 1~4 정수여야 합니다: ${row.correct_answer}`);
            continue;
        }
        const correct_answer = sheetAnswer - 1;
        const explanation = normalizeText(row.explanation);
        const is_verified = parseBoolCell(row.is_verified, true);
        if (is_verified === null) {
            errors.push(`${label} is_verified는 TRUE 또는 FALSE 여야 합니다: ${row.is_verified}`);
            continue;
        }

        const wordItem = {
            grade_level,
            question_type,
            question,
            correct: options[correct_answer],
            wrong: options.filter((_, i) => i !== correct_answer),
            explanation,
        };
        const { errors: wErrs, warnings: wWarns } = checkWordItem(wordItem);
        if (wErrs.length) {
            errors.push(`${label} ${wErrs.join("; ")}`);
            continue;
        }
        wWarns.forEach((w) => warnings.push(`${label} ${w}`));

        const exactKey = `${grade_level}|${question_type}|${question}`;
        if (seenWordExact.has(exactKey)) {
            errors.push(`${label} 중복된 낱말 문항입니다 ([${grade_level}학년/${question_type}] ${question.slice(0, 30)})`);
            continue;
        }
        const compactKey = `${grade_level}|${question_type}|${compact(question)}`;
        const prev = seenWordCompact.get(compactKey);
        if (prev) {
            if (prev.is_verified && is_verified) {
                errors.push(`${label} 공백을 제외하면 중복된 낱말 문항입니다 ([${grade_level}학년/${question_type}] ${question.slice(0, 30)})`);
                continue;
            }
            warnings.push(`${label} 공백만 다른 중복 낱말 문항이 있습니다(비승인 포함): [${grade_level}학년/${question_type}] ${question.slice(0, 30)}`);
        } else {
            seenWordCompact.set(compactKey, { is_verified });
        }
        seenWordExact.add(exactKey);
        if (id) seenWordIds.add(id);

        wordQuestions.push({
            _rowNumber: row._rowNumber,
            id,
            grade_level,
            question_type,
            area: "vocabulary",
            question,
            options,
            correct_answer,
            evidence: null,
            explanation,
            is_verified,
            critic_score: is_verified ? 100 : 0,
            review_note: normalizeText(row.review_note) || null,
        });
    }

    return { passages, passageQuestions, wordQuestions, errors, warnings };
}

function sameJson(a, b) {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function passageChanged(existing, next) {
    return (
        existing.grade_level !== next.grade_level ||
        existing.genre !== next.genre ||
        existing.title !== next.title ||
        existing.content !== next.content ||
        !sameJson(existing.interest_tags || [], next.interest_tags) ||
        !sameJson(existing.key_vocabularies || [], next.key_vocabularies) ||
        (existing.source_attribution || "") !== next.source_attribution ||
        existing.word_count !== next.word_count ||
        existing.char_count !== next.char_count ||
        Boolean(existing.is_active) !== Boolean(next.is_active)
    );
}

function passageQuestionChanged(existing, next) {
    return (
        existing.passage_id !== next.passage_id ||
        existing.area !== next.area ||
        (existing.item_order ?? 0) !== next.item_order ||
        existing.question !== next.question ||
        !sameJson(existing.options || [], next.options) ||
        existing.correct_answer !== next.correct_answer ||
        (existing.evidence || "") !== next.evidence ||
        (existing.explanation || "") !== next.explanation ||
        Boolean(existing.is_verified) !== Boolean(next.is_verified) ||
        (existing.review_note ?? null) !== (next.review_note ?? null)
    );
}

function wordQuestionChanged(existing, next) {
    return (
        existing.grade_level !== next.grade_level ||
        existing.question_type !== next.question_type ||
        existing.question !== next.question ||
        !sameJson(existing.options || [], next.options) ||
        existing.correct_answer !== next.correct_answer ||
        (existing.explanation || "") !== next.explanation ||
        Boolean(existing.is_verified) !== Boolean(next.is_verified) ||
        (existing.review_note ?? null) !== (next.review_note ?? null)
    );
}

/** 검증된 시트 데이터를 Supabase DB 와 비교해 증분 반영한다 */
export async function syncParsedToDb({ supabase, parsed, dryRun = false, deactivateMissing = false }) {
    const [{ data: dbPassages, error: pErr }, { data: dbQuestions, error: qErr }] = await Promise.all([
        supabase.from("literacy_passages").select("*"),
        supabase.from("literacy_questions").select("*"),
    ]);
    if (pErr) throw pErr;
    if (qErr) throw qErr;

    const dbPassageById = new Map((dbPassages || []).map((p) => [p.id, p]));
    const dbPassageByTitle = new Map((dbPassages || []).map((p) => [p.title, p]));
    const dbPassageQs = (dbQuestions || []).filter((q) => q.passage_id !== null);
    const dbWordQs = (dbQuestions || []).filter((q) => q.passage_id === null);

    const dbPqById = new Map(dbPassageQs.map((q) => [q.id, q]));
    const dbPqBySlot = new Map(dbPassageQs.map((q) => [`${q.passage_id}|${q.area}|${q.item_order ?? 0}`, q]));
    const dbWordById = new Map(dbWordQs.map((q) => [q.id, q]));
    const dbWordByNat = new Map(dbWordQs.map((q) => [`${q.grade_level}|${q.question_type}|${q.question}`, q]));

    const stats = {
        passagesInserted: 0,
        passagesUpdated: 0,
        passagesUnchanged: 0,
        passageQsInserted: 0,
        passageQsUpdated: 0,
        passageQsUnchanged: 0,
        wordQsInserted: 0,
        wordQsUpdated: 0,
        wordQsUnchanged: 0,
        deactivatedPassages: 0,
        deactivatedQuestions: 0,
        missingInSheet: { passages: 0, passageQuestions: 0, wordQuestions: 0 },
    };

    const resolvedPassageIdByTitle = new Map();
    const matchedPassageIds = new Set();

    // 1. 지문 반영
    for (const p of parsed.passages) {
        const existing = (p.id && dbPassageById.get(p.id)) || dbPassageByTitle.get(p.title);
        const payload = {
            title: p.title,
            content: p.content,
            grade_level: p.grade_level,
            genre: p.genre,
            interest_tags: p.interest_tags,
            word_count: p.word_count,
            char_count: p.char_count,
            source_attribution: p.source_attribution,
            key_vocabularies: p.key_vocabularies,
            is_active: p.is_active,
        };

        if (!existing) {
            if (!dryRun) {
                const { data: created, error } = await supabase
                    .from("literacy_passages")
                    .insert(p.id ? { id: p.id, ...payload } : payload)
                    .select("id")
                    .single();
                if (error) throw error;
                resolvedPassageIdByTitle.set(p.title, created.id);
                matchedPassageIds.add(created.id);
            } else {
                resolvedPassageIdByTitle.set(p.title, p.id || `dry:${p.title}`);
            }
            stats.passagesInserted++;
        } else {
            resolvedPassageIdByTitle.set(p.title, existing.id);
            matchedPassageIds.add(existing.id);
            if (passageChanged(existing, payload)) {
                if (!dryRun) {
                    const { error } = await supabase.from("literacy_passages").update(payload).eq("id", existing.id);
                    if (error) throw error;
                }
                stats.passagesUpdated++;
            } else {
                stats.passagesUnchanged++;
            }
        }
    }

    // 2. 지문문항 반영
    const matchedPqIds = new Set();
    for (const q of parsed.passageQuestions) {
        const resolvedPassageId = q.passage_id || resolvedPassageIdByTitle.get(q.passage_title);
        if (!resolvedPassageId) throw new Error(`지문 ID 확인 실패: ${q.passage_title}`);

        const existing = (q.id && dbPqById.get(q.id)) || dbPqBySlot.get(`${resolvedPassageId}|${q.area}|${q.item_order}`);
        const payload = {
            passage_id: resolvedPassageId,
            area: q.area,
            item_order: q.item_order,
            question_type: "passage",
            grade_level: null,
            question: q.question,
            options: q.options,
            correct_answer: q.correct_answer,
            evidence: q.evidence,
            explanation: q.explanation,
            critic_score: q.is_verified ? 100 : 0,
            is_verified: q.is_verified,
            review_note: q.review_note,
        };

        if (!existing) {
            if (!dryRun) {
                const { data: created, error } = await supabase
                    .from("literacy_questions")
                    .insert(q.id ? { id: q.id, ...payload } : payload)
                    .select("id")
                    .single();
                if (error) throw error;
                matchedPqIds.add(created.id);
            }
            stats.passageQsInserted++;
        } else {
            matchedPqIds.add(existing.id);
            if (passageQuestionChanged(existing, payload)) {
                if (!dryRun) {
                    const { error } = await supabase.from("literacy_questions").update(payload).eq("id", existing.id);
                    if (error) throw error;
                }
                stats.passageQsUpdated++;
            } else {
                stats.passageQsUnchanged++;
            }
        }
    }

    // 3. 낱말퀴즈 반영
    const matchedWordIds = new Set();
    for (const q of parsed.wordQuestions) {
        const existing = (q.id && dbWordById.get(q.id)) || dbWordByNat.get(`${q.grade_level}|${q.question_type}|${q.question}`);
        const payload = {
            passage_id: null,
            grade_level: q.grade_level,
            question_type: q.question_type,
            area: "vocabulary",
            item_order: 0,
            question: q.question,
            options: q.options,
            correct_answer: q.correct_answer,
            evidence: null,
            explanation: q.explanation,
            critic_score: q.is_verified ? 100 : 0,
            is_verified: q.is_verified,
            review_note: q.review_note,
        };

        if (!existing) {
            if (!dryRun) {
                const { data: created, error } = await supabase
                    .from("literacy_questions")
                    .insert(q.id ? { id: q.id, ...payload } : payload)
                    .select("id")
                    .single();
                if (error) throw error;
                matchedWordIds.add(created.id);
            }
            stats.wordQsInserted++;
        } else {
            matchedWordIds.add(existing.id);
            if (wordQuestionChanged(existing, payload)) {
                if (!dryRun) {
                    const { error } = await supabase.from("literacy_questions").update(payload).eq("id", existing.id);
                    if (error) throw error;
                }
                stats.wordQsUpdated++;
            } else {
                stats.wordQsUnchanged++;
            }
        }
    }

    // 4. 시트에서 빠진 DB 행 확인 (삭제 대신 선택적 비활성화만 지원)
    const missingPassages = (dbPassages || []).filter((p) => !matchedPassageIds.has(p.id));
    const missingPqs = dbPassageQs.filter((q) => !matchedPqIds.has(q.id));
    const missingWords = dbWordQs.filter((q) => !matchedWordIds.has(q.id));
    stats.missingInSheet = {
        passages: missingPassages.length,
        passageQuestions: missingPqs.length,
        wordQuestions: missingWords.length,
    };

    if (deactivateMissing) {
        for (const p of missingPassages) {
            if (!p.is_active) continue;
            if (!dryRun) {
                const { error } = await supabase.from("literacy_passages").update({ is_active: false }).eq("id", p.id);
                if (error) throw error;
            }
            stats.deactivatedPassages++;
        }
        for (const q of [...missingPqs, ...missingWords]) {
            if (!q.is_verified) continue;
            if (!dryRun) {
                const { error } = await supabase.from("literacy_questions").update({ is_verified: false }).eq("id", q.id);
                if (error) throw error;
            }
            stats.deactivatedQuestions++;
        }
    }

    return stats;
}

/** generate/validate 결과 JSON이나 words JSON 초안을 기존 시트 데이터에 병합한다 */
export function mergeDraftsIntoDbShape({
    basePassages = [],
    baseQuestions = [],
    draftPassages = [],
    draftWords = [],
    includeRejected = false,
}) {
    const passages = [...basePassages];
    const questions = [...baseQuestions];

    const passageByTitle = new Map(passages.map((p) => [p.title, p]));
    const passageById = new Map(passages.map((p) => [p.id, p]));
    const isWordQ = (q) => WORD_TYPES.includes(q.question_type) || (!q.passage_id && !q.passage_title);
    const existingPqKeys = new Set(
        questions
            .filter((q) => !isWordQ(q))
            .map((q) => {
                const pTitle = passageById.get(q.passage_id)?.title || q.passage_title || "";
                return `${pTitle}|${q.area}|${q.item_order ?? 0}`;
            })
    );
    const existingWordKeys = new Set(
        questions
            .filter((q) => isWordQ(q))
            .map((q) => `${q.grade_level}|${q.question_type}|${compact(q.question)}`)
    );

    const added = { passages: 0, passageQuestions: 0, wordQuestions: 0, skipped: 0 };

    for (const p of draftPassages) {
        if (!p?.title) continue;
        let targetPassage = passageByTitle.get(p.title);
        if (!targetPassage) {
            const tempId = p.id || "";
            targetPassage = {
                id: tempId,
                title: p.title,
                content: p.content,
                grade_level: p.grade_level,
                genre: p.genre,
                interest_tags: p.interest_tags || [],
                key_vocabularies: p.key_vocabularies || [],
                source_attribution: p.source_attribution || "Book,ok 자체 제작 지문",
                word_count: countWords(p.content),
                char_count: String(p.content || "").trim().length,
                is_active: false,
            };
            passages.push(targetPassage);
            passageByTitle.set(p.title, targetPassage);
            added.passages++;
        }

        for (const q of p.questions || []) {
            if (!includeRejected && (q.status === "rejected" || q.status === "auto_rejected")) {
                added.skipped++;
                continue;
            }
            const slotKey = `${p.title}|${q.area}|${q.item_order ?? 0}`;
            if (existingPqKeys.has(slotKey)) {
                added.skipped++;
                continue;
            }
            existingPqKeys.add(slotKey);
            const flags = Array.isArray(q.checks?.flags) && q.checks.flags.length
                ? `[자동검수] ${q.checks.flags.join(", ")}`
                : "";
            const note = [q.review_note, flags].filter(Boolean).join(" / ") || null;
            questions.push({
                id: q.id || "",
                passage_id: targetPassage.id || "",
                passage_title: targetPassage.title,
                area: q.area,
                item_order: q.item_order ?? 0,
                question: q.question,
                options: q.options || [],
                correct_answer: q.correct_answer,
                evidence: q.evidence,
                explanation: q.explanation,
                is_verified: q.status === "approved",
                review_note: note,
            });
            added.passageQuestions++;
        }
    }

    for (const w of draftWords) {
        if (!includeRejected && (w.status === "rejected" || w.status === "auto_rejected")) {
            added.skipped++;
            continue;
        }
        const natKey = `${w.grade_level}|${w.question_type}|${compact(w.question)}`;
        if (existingWordKeys.has(natKey)) {
            added.skipped++;
            continue;
        }
        existingWordKeys.add(natKey);
        const { options, correct_answer } = Array.isArray(w.options) && w.options.length === 4
            ? { options: w.options, correct_answer: w.correct_answer }
            : buildWordOptions(w);
        questions.push({
            id: w.id || "",
            passage_id: null,
            grade_level: w.grade_level,
            question_type: w.question_type,
            area: "vocabulary",
            question: w.question,
            options,
            correct_answer,
            explanation: w.explanation,
            is_verified: w.status === "approved",
            review_note: w.review_note || null,
        });
        added.wordQuestions++;
    }

    return { passages, questions, added };
}

// ---------------------------------------------------------------------------
// Google Drive CLI / 로컬 파일 입출력
// ---------------------------------------------------------------------------
function resolveGdriveBin() {
    const custom = process.env.GDRIVE_BIN;
    if (custom) return custom;
    return process.platform === "win32" ? "gdrive.cmd" : "gdrive";
}

function runGdrive(args) {
    const bin = resolveGdriveBin();
    try {
        return execFileSync(bin, args, {
            encoding: "utf-8",
            shell: process.platform === "win32",
            stdio: ["ignore", "pipe", "pipe"],
        });
    } catch (err) {
        const msg = String(err?.stderr || err?.message || err);
        if (err?.code === "ENOENT" || /not recognized|command not found/i.test(msg)) {
            throw new Error(
                "gdrive CLI를 찾을 수 없습니다. Google Sheets에서 '파일 > 다운로드 > Microsoft Excel(.xlsx)'로 내려받은 뒤 '--file <경로.xlsx>' 옵션을 사용하세요."
            );
        }
        throw new Error(`gdrive 실행 실패: ${msg.trim()}`);
    }
}

function loadWorkbookBuffer({ file, sheetId }) {
    if (file) {
        return fs.readFileSync(file);
    }
    const tmpPath = path.join(os.tmpdir(), `bookok-literacy-${Date.now()}.xlsx`);
    try {
        runGdrive(["readonly", "export", sheetId, tmpPath, "--format", "xlsx"]);
        return fs.readFileSync(tmpPath);
    } finally {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
}

function saveWorkbookBuffer({ buffer, file, sheetId }) {
    if (file) {
        fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
        fs.writeFileSync(file, buffer);
        return path.resolve(file);
    }
    const tmpPath = path.join(os.tmpdir(), `bookok-literacy-upload-${Date.now()}.xlsx`);
    try {
        fs.writeFileSync(tmpPath, buffer);
        runGdrive(["mutate", "update", sheetId, tmpPath]);
        return `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
    } finally {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
}

function createSupabaseAdmin() {
    loadEnv();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
        throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 필요합니다 (.env.local)");
    }
    return createClient(url, key);
}

async function fetchAllFromDb(supabase) {
    const [{ data: passages, error: pErr }, { data: questions, error: qErr }] = await Promise.all([
        supabase.from("literacy_passages").select("*"),
        supabase.from("literacy_questions").select("*"),
    ]);
    if (pErr) throw pErr;
    if (qErr) throw qErr;
    return { passages: passages || [], questions: questions || [] };
}

async function main() {
    const command = process.argv[2];
    const args = parseArgs(process.argv.slice(3));
    loadEnv();
    const sheetId = String(args["sheet-id"] || process.env.LITERACY_SHEET_ID || DEFAULT_SHEET_ID);
    const file = typeof args.file === "string" ? args.file : null;

    if (!["push", "validate", "pull", "import"].includes(command)) {
        console.error(
            "사용법: node scripts/literacy/sheets.mjs <push|validate|pull|import> [--sheet-id <ID>] [--file <path.xlsx>] [--in <drafts.json>] [--words <words.json>] [--dry-run] [--deactivate-missing] [--sync-ids]"
        );
        process.exit(1);
    }

    if (command === "import") {
        const inPath = typeof args.in === "string" ? args.in : null;
        const wordsPath = typeof args.words === "string" ? args.words : null;
        if (!inPath && !wordsPath) {
            console.error("사용법: node scripts/literacy/sheets.mjs import --in <drafts.json> [--words <words.json>] [--sheet-id <ID>] [--file <path.xlsx>] [--dry-run] [--include-rejected]");
            process.exit(1);
        }
        const draftPassages = inPath ? readJson(inPath) : [];
        const draftWords = wordsPath ? readJson(wordsPath) : [];

        // 현재 시트를 우선 기준으로 삼고, 로컬 --file 이 없으면 Google 시트에서 읽어온다
        let basePassages = [];
        let baseQuestions = [];
        if (!file || fs.existsSync(file)) {
            const existingBuf = loadWorkbookBuffer({ file, sheetId });
            const existingParsed = parseAndValidateSheets(parseXlsx(existingBuf));
            if (existingParsed.errors.length) {
                throw new Error(`기존 시트 검증 오류로 병합을 중단합니다:\n- ${existingParsed.errors.join("\n- ")}`);
            }
            basePassages = existingParsed.passages;
            baseQuestions = [...existingParsed.passageQuestions, ...existingParsed.wordQuestions];
        } else {
            const supabase = createSupabaseAdmin();
            const dbData = await fetchAllFromDb(supabase);
            basePassages = dbData.passages;
            baseQuestions = dbData.questions;
        }

        const merged = mergeDraftsIntoDbShape({
            basePassages,
            baseQuestions,
            draftPassages,
            draftWords,
            includeRejected: !!args["include-rejected"],
        });

        const dryRun = !!args["dry-run"];
        if (!dryRun) {
            const target = saveWorkbookBuffer({
                buffer: buildXlsx(buildSheetsFromDb({ passages: merged.passages, questions: merged.questions })),
                file,
                sheetId,
            });
            console.log(`✓ 시트 초안 반영 완료: 지문 +${merged.added.passages} · 지문문항 +${merged.added.passageQuestions} · 낱말퀴즈 +${merged.added.wordQuestions} (중복/제외 ${merged.added.skipped}건)`);
            console.log(`  대상: ${target}`);
        } else {
            console.log(`(dry-run) 시트 반영 예정: 지문 +${merged.added.passages} · 지문문항 +${merged.added.passageQuestions} · 낱말퀴즈 +${merged.added.wordQuestions} (중복/제외 ${merged.added.skipped}건)`);
        }
        return;
    }

    if (command === "push") {
        const supabase = createSupabaseAdmin();
        const dbData = await fetchAllFromDb(supabase);
        const sheets = buildSheetsFromDb(dbData);
        const buffer = buildXlsx(sheets);
        const target = saveWorkbookBuffer({ buffer, file, sheetId });
        const pQCount = dbData.questions.filter((q) => q.passage_id !== null).length;
        const wQCount = dbData.questions.filter((q) => q.passage_id === null).length;
        console.log(`✓ 시트 내보내기 완료: 지문 ${dbData.passages.length} · 지문문항 ${pQCount} · 낱말퀴즈 ${wQCount}`);
        console.log(`  대상: ${target}`);
        return;
    }

    // validate / pull
    const rawBuf = loadWorkbookBuffer({ file, sheetId });
    const parsedSheets = parseXlsx(rawBuf);
    const parsed = parseAndValidateSheets(parsedSheets);

    console.log(
        `파싱: 지문 ${parsed.passages.length} · 지문문항 ${parsed.passageQuestions.length} · 낱말퀴즈 ${parsed.wordQuestions.length}`
    );
    for (const w of parsed.warnings) console.warn(`⚠ ${w}`);
    if (parsed.errors.length) {
        console.error(`\n✗ 검증 오류 ${parsed.errors.length}건:`);
        parsed.errors.forEach((e) => console.error(`  - ${e}`));
        process.exit(1);
    }
    console.log("✓ 검증 통과 (차단 오류 0건)");
    if (command === "validate") return;

    const dryRun = !!args["dry-run"];
    const deactivateMissing = !!args["deactivate-missing"];
    const supabase = createSupabaseAdmin();
    const stats = await syncParsedToDb({ supabase, parsed, dryRun, deactivateMissing });

    console.log(
        `\n${dryRun ? "(dry-run) " : ""}DB 반영 완료:\n` +
        `  - 지문: 추가 ${stats.passagesInserted} · 수정 ${stats.passagesUpdated} · 변경 없음 ${stats.passagesUnchanged}\n` +
        `  - 지문문항: 추가 ${stats.passageQsInserted} · 수정 ${stats.passageQsUpdated} · 변경 없음 ${stats.passageQsUnchanged}\n` +
        `  - 낱말퀴즈: 추가 ${stats.wordQsInserted} · 수정 ${stats.wordQsUpdated} · 변경 없음 ${stats.wordQsUnchanged}`
    );
    const m = stats.missingInSheet;
    if (m.passages || m.passageQuestions || m.wordQuestions) {
        console.log(
            `  - 시트에 없는 DB 행: 지문 ${m.passages} · 지문문항 ${m.passageQuestions} · 낱말퀴즈 ${m.wordQuestions}` +
            (deactivateMissing
                ? ` (비활성화: 지문 ${stats.deactivatedPassages}, 문항 ${stats.deactivatedQuestions})`
                : " (유지됨; 비활성화하려면 --deactivate-missing)")
        );
    }

    if (!dryRun && args["sync-ids"] && (stats.passagesInserted || stats.passageQsInserted || stats.wordQsInserted)) {
        const dbData = await fetchAllFromDb(supabase);
        const target = saveWorkbookBuffer({ buffer: buildXlsx(buildSheetsFromDb(dbData)), file, sheetId });
        console.log(`✓ 신규 발급된 UUID를 시트에 다시 반영했습니다: ${target}`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((e) => {
        console.error("오류:", e.message || e);
        process.exit(1);
    });
}
