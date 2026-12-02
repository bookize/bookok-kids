import test from "node:test";
import assert from "node:assert/strict";
import { buildXlsx, parseXlsx } from "../literacy/xlsx.mjs";
import {
    SHEET_NAMES,
    buildSheetsFromDb,
    mergeDraftsIntoDbShape,
    parseAndValidateSheets,
    parseBoolCell,
    syncParsedToDb,
} from "../literacy/sheets.mjs";

const SAMPLE_PASSAGE = {
    id: "11111111-1111-4111-8111-111111111111",
    title: "다람쥐의 도토리",
    content: "가을 숲에서 다람쥐가 도토리를 모았어요. 겨울에 먹을 양식을 참나무 아래에 숨겼답니다.",
    grade_level: 1,
    genre: "동화",
    interest_tags: ["animal", "emotion"],
    key_vocabularies: [{ word: "양식", meaning: "먹을거리", level: "초등1" }],
    source_attribution: "Book,ok 자체 제작 지문",
    word_count: 11,
    char_count: 51,
    is_active: true,
};

const SAMPLE_P_QUESTIONS = [
    {
        id: "22222222-2222-4222-8222-222222222221",
        passage_id: SAMPLE_PASSAGE.id,
        area: "vocabulary",
        item_order: 0,
        question: "‘양식’은 무슨 뜻인가요?",
        options: ["먹을거리", "장난감", "나뭇잎", "눈사람"],
        correct_answer: 0,
        evidence: "겨울에 먹을 양식을 참나무 아래에 숨겼답니다.",
        explanation: "겨울에 먹을 음식이라는 뜻이에요.",
        is_verified: true,
        review_note: null,
    },
    {
        id: "22222222-2222-4222-8222-222222222222",
        passage_id: SAMPLE_PASSAGE.id,
        area: "factual",
        item_order: 0,
        question: "도토리를 어디에 숨겼나요?",
        options: ["바위 밑", "참나무 아래", "강가 옆", "소나무 위"],
        correct_answer: 1,
        evidence: "겨울에 먹을 양식을 참나무 아래에 숨겼답니다.",
        explanation: "지문에 참나무 아래라고 나와 있어요.",
        is_verified: true,
        review_note: null,
    },
    {
        id: "22222222-2222-4222-8222-222222222223",
        passage_id: SAMPLE_PASSAGE.id,
        area: "inferential",
        item_order: 0,
        question: "다람쥐가 도토리를 모은 까닭은?",
        options: ["놀려고", "버리려고", "겨울에 먹으려고", "선물하려고"],
        correct_answer: 2,
        evidence: "겨울에 먹을 양식을 참나무 아래에 숨겼답니다.",
        explanation: "겨울을 대비해 모았어요.",
        is_verified: true,
        review_note: null,
    },
    {
        id: "22222222-2222-4222-8222-222222222224",
        passage_id: SAMPLE_PASSAGE.id,
        area: "critical",
        item_order: 0,
        question: "글의 중심 내용으로 알맞은 것은?",
        options: ["겨울 준비의 중요성", "여름 물놀이", "봄꽃 구경", "가을 소풍"],
        correct_answer: 0,
        evidence: "가을 숲에서 다람쥐가 도토리를 모았어요.",
        explanation: "미리 겨울을 준비하는 모습을 보여 줘요.",
        is_verified: true,
        review_note: null,
    },
];

const SAMPLE_WORD_Q = {
    id: "33333333-3333-4333-8333-333333333331",
    passage_id: null,
    grade_level: 1,
    question_type: "antonym",
    area: "vocabulary",
    question: "'크다'의 반대말은?",
    options: ["길다", "작다", "높다", "넓다"],
    correct_answer: 1,
    explanation: "반대말은 '작다'예요.",
    is_verified: true,
    review_note: null,
};

test("xlsx build/parse 왕복: 한글·줄바꿈·특수문자·빈 셀·불리언을 보존한다", () => {
    const buf = buildXlsx([
        {
            name: "테스트시트",
            headers: ["a", "b", "c", "d"],
            rows: [
                ["안녕\n세상", "", true, 42],
                ["<tag> & \"quote\"", null, false, 0],
            ],
        },
    ]);
    const parsed = parseXlsx(buf);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, "테스트시트");
    assert.deepEqual(parsed[0].rows[0], ["안녕\n세상", "", "TRUE", "42"]);
    assert.deepEqual(parsed[0].rows[1], ["<tag> & \"quote\"", "", "FALSE", "0"]);
});

test("DB -> XLSX -> parseAndValidateSheets 왕복 변환과 1~4 정답 인덱스 매핑", () => {
    const sheets = buildSheetsFromDb({
        passages: [SAMPLE_PASSAGE],
        questions: [...SAMPLE_P_QUESTIONS, SAMPLE_WORD_Q],
    });
    const roundTrip = parseXlsx(buildXlsx(sheets));
    // Google Sheets가 정수를 "1.0" 형식으로 내보내는 경우도 시뮬레이션
    roundTrip[0].objects[0].grade_level = "1.0";
    roundTrip[1].objects[0].correct_answer = "1.0";
    roundTrip[2].objects[0].correct_answer = "2.0";

    const validated = parseAndValidateSheets(roundTrip);
    assert.deepEqual(validated.errors, []);
    assert.equal(validated.passages.length, 1);
    assert.equal(validated.passageQuestions.length, 4);
    assert.equal(validated.wordQuestions.length, 1);
    assert.equal(validated.passageQuestions[0].correct_answer, 0);
    assert.equal(validated.passageQuestions[1].correct_answer, 1);
    assert.equal(validated.wordQuestions[0].correct_answer, 1);
});

test("검증: 잘못된 정답 번호·지문에 없는 근거·중복 보기를 차단한다", () => {
    const sheets = buildSheetsFromDb({
        passages: [SAMPLE_PASSAGE],
        questions: [...SAMPLE_P_QUESTIONS, SAMPLE_WORD_Q],
    });
    const parsed = parseXlsx(buildXlsx(sheets));
    parsed[1].objects[0].correct_answer = "5"; // 1~4 범위 초과
    parsed[1].objects[1].evidence = "지문에 전혀 없는 문장";
    parsed[2].objects[0].option_3 = parsed[2].objects[0].option_2; // 보기 중복

    const res = parseAndValidateSheets(parsed);
    assert.equal(res.errors.length, 3);
    assert.ok(res.errors.some((e) => e.includes("1~4")));
    assert.ok(res.errors.some((e) => e.includes("evidence_not_found")));
    assert.ok(res.errors.some((e) => e.includes("서로 달라야")));
});

test("새 지문과 문항을 id 없이 제목으로 연결해 검증·동기화한다", async () => {
    const sheets = [
        {
            name: SHEET_NAMES.passages,
            objects: [
                {
                    _rowNumber: 2,
                    id: "",
                    grade_level: "2",
                    genre: "과학",
                    title: "새 지문",
                    content: "물은 낮은 곳으로 흐릅니다. 비가 오면 개울이 차오릅니다.",
                    interest_tags: "science, nature",
                    key_vocabularies: "[]",
                    source_attribution: "자체 제작",
                    is_active: "TRUE",
                },
            ],
        },
        {
            name: SHEET_NAMES.passageQuestions,
            objects: [
                {
                    _rowNumber: 2,
                    id: "",
                    passage_id: "",
                    passage_title: "새 지문",
                    area: "factual",
                    item_order: "0",
                    question: "물은 어디로 흐르나요?",
                    option_1: "높은 곳",
                    option_2: "낮은 곳",
                    option_3: "하늘 위",
                    option_4: "구름 속",
                    correct_answer: "2",
                    evidence: "물은 낮은 곳으로 흐릅니다.",
                    explanation: "지문에 낮은 곳으로 흐른다고 쓰여 있어요.",
                    is_verified: "TRUE",
                    review_note: "",
                },
            ],
        },
        {
            name: SHEET_NAMES.wordQuestions,
            objects: [],
        },
    ];

    const parsed = parseAndValidateSheets(sheets);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.passageQuestions.length, 1);

    // Mock Supabase
    const db = {
        literacy_passages: [],
        literacy_questions: [],
    };
    let seq = 1;
    const mockSupabase = {
        from(table) {
            return {
                select() {
                    return Promise.resolve({ data: [...db[table]], error: null });
                },
                insert(payload) {
                    const row = { id: `00000000-0000-4000-8000-${String(seq++).padStart(12, "0")}`, ...payload };
                    db[table].push(row);
                    return {
                        select() {
                            return {
                                single() {
                                    return Promise.resolve({ data: row, error: null });
                                },
                            };
                        },
                    };
                },
                update(payload) {
                    return {
                        eq(col, val) {
                            const idx = db[table].findIndex((r) => r[col] === val);
                            if (idx >= 0) db[table][idx] = { ...db[table][idx], ...payload };
                            return Promise.resolve({ error: null });
                        },
                    };
                },
            };
        },
    };

    const first = await syncParsedToDb({ supabase: mockSupabase, parsed });
    assert.equal(first.passagesInserted, 1);
    assert.equal(first.passageQsInserted, 1);
    assert.equal(db.literacy_questions[0].passage_id, db.literacy_passages[0].id);

    // 같은 데이터 재반영 시 변경 없음
    const second = await syncParsedToDb({ supabase: mockSupabase, parsed });
    assert.equal(second.passagesUnchanged, 1);
    assert.equal(second.passageQsUnchanged, 1);
});

test("parseBoolCell은 다양한 불리언 표기를 처리한다", () => {
    assert.equal(parseBoolCell("TRUE"), true);
    assert.equal(parseBoolCell("false"), false);
    assert.equal(parseBoolCell("예"), true);
    assert.equal(parseBoolCell("N"), false);
    assert.equal(parseBoolCell("", true), true);
    assert.equal(parseBoolCell("maybe"), null);
});

test("mergeDraftsIntoDbShape: 초안을 시트용 데이터로 병합하고 중복·반려 문항을 건너뛴다", () => {
    const merged = mergeDraftsIntoDbShape({
        basePassages: [SAMPLE_PASSAGE],
        baseQuestions: [...SAMPLE_P_QUESTIONS, SAMPLE_WORD_Q],
        draftPassages: [
            {
                title: "새 초안 지문",
                grade_level: 3,
                genre: "과학",
                interest_tags: ["science"],
                content: "식물은 햇빛을 받아 양분을 만듭니다. 이를 광합성이라고 부릅니다.",
                questions: [
                    {
                        area: "factual",
                        item_order: 0,
                        question: "식물이 햇빛으로 양분을 만드는 과정은?",
                        options: ["광합성", "증발", "응결", "발아"],
                        correct_answer: 0,
                        evidence: "이를 광합성이라고 부릅니다.",
                        explanation: "광합성이라고 합니다.",
                        status: "pending",
                        checks: { flags: ["length_cue"] },
                    },
                    {
                        area: "vocabulary",
                        item_order: 0,
                        question: "반려 문항",
                        options: ["a", "b", "c", "d"],
                        correct_answer: 0,
                        evidence: "식물은 햇빛을 받아 양분을 만듭니다.",
                        explanation: "해설",
                        status: "auto_rejected",
                    },
                ],
            },
        ],
        draftWords: [
            {
                grade_level: 3,
                question_type: "antonym",
                question: "'어둡다'의 반대말은?",
                correct: "밝다",
                wrong: ["넓다", "크다", "높다"],
                explanation: "반대말은 밝다입니다.",
                status: "pending",
            },
            {
                grade_level: 1,
                question_type: "antonym",
                question: "'크다'의 반대말은?",
                correct: "작다",
                wrong: ["길다", "높다", "넓다"],
                explanation: "중복 문항",
                status: "approved",
            },
        ],
    });

    assert.equal(merged.added.passages, 1);
    assert.equal(merged.added.passageQuestions, 1);
    assert.equal(merged.added.wordQuestions, 1);
    assert.equal(merged.added.skipped, 2); // auto_rejected 1 + 중복 word 1

    // id가 비어 있는 새 초안 지문/문항도 XLSX 생성 후 재파싱·검증 통과해야 한다
    const sheets = buildSheetsFromDb({ passages: merged.passages, questions: merged.questions });
    const reParsed = parseAndValidateSheets(parseXlsx(buildXlsx(sheets)));
    assert.deepEqual(reParsed.errors, []);
    assert.equal(reParsed.passages.length, 2);
    assert.equal(reParsed.passageQuestions.length, 5);
    assert.equal(reParsed.wordQuestions.length, 2);
    const addedQ = reParsed.passageQuestions.find((q) => q.passage_title === "새 초안 지문");
    assert.equal(addedQ.is_verified, false);
    assert.match(addedQ.review_note, /length_cue/);
});
