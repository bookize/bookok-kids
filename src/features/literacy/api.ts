import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { bookFromRecommended } from "@shared/api/books";
import { checkLiteracyWordAnswer, listLiteracyAssessments, startLiteracySession, submitLiteracyAssessment } from "@shared/api/literacy";
import type { Assessment, GradedAnswer, Passage, SessionQuestion, SessionWordQuestion } from "@shared/api/schema";
import type {
    LiteracyArea,
    LiteracyAssessment,
    LiteracyGradedAnswer,
    LiteracyPassage,
    LiteracyPrescribedBook,
    LiteracyQuestion,
    LiteracyVocabularyItem,
    LiteracyWordType,
} from "@shared/types";
import { AREA_METADATA } from "./scoring";

/**
 * 문해력 진단 API(bookok-api)를 앱의 문해력 도메인 모델(@shared/types Literacy*)로 바꿔 주는 층.
 * 채점 화면·리포트·공유 카드가 모두 이 모델을 쓰므로 서버 응답(camelCase)은 여기서만 다룬다.
 */

/** 서버가 내려준 HTTP 상태를 함께 전달해, 만료·중복 제출 같은 복구 불가 오류를 구분한다 */
export class LiteracyApiError extends Error {
    constructor(message: string, public status: number, public code?: string) {
        super(message);
        this.name = "LiteracyApiError";
    }
}

const ERROR_MESSAGES: Record<string, string> = {
    invalid_session: "진단 시간이 지나 새 지문으로 다시 시작할게요.",
    already_submitted: "이미 제출한 진단이에요. 새 지문으로 다시 시작할게요.",
    passage_not_found: "이 학년에 맞는 지문을 찾지 못했어요.",
    questions_not_ready: "진단 문항을 준비하고 있어요. 잠시 후 다시 시도해 주세요.",
    not_found: "자녀 정보를 찾지 못했어요. 자녀를 다시 선택해 주세요.",
};

function toLiteracyError(err: unknown, fallback: string): LiteracyApiError {
    if (err instanceof ApiError) {
        return new LiteracyApiError(ERROR_MESSAGES[err.code] || apiErrorMessage(err, fallback), err.status, err.code);
    }
    return new LiteracyApiError(fallback, 0);
}

function requireChild(childId?: string | number | null): string | number {
    if (childId === null || childId === undefined || childId === "") {
        throw new LiteracyApiError("로그인하고 자녀 프로필을 등록하면 문해력 진단을 할 수 있어요.", 401, "no_child");
    }
    return childId;
}

/* ───────────── 변환 ───────────── */

function toPassage(p: Passage): LiteracyPassage {
    return {
        id: p.id,
        title: p.title,
        content: p.content,
        grade_level: p.gradeLevel,
        grade_label: p.gradeLabel,
        genre: p.genre,
        interest_tags: p.interestTags,
        word_count: p.wordCount,
        char_count: p.charCount,
        source_attribution: p.sourceAttribution ?? undefined,
        key_vocabularies: Array.isArray(p.keyVocabularies) ? (p.keyVocabularies as LiteracyVocabularyItem[]) : undefined,
        norm_wpm: p.normWpm,
    };
}

function toQuestion(q: SessionQuestion | SessionWordQuestion, passageId: string | null): LiteracyQuestion {
    const wordType = "questionType" in q ? (q.questionType as LiteracyWordType) : undefined;
    return {
        id: q.id,
        passage_id: passageId,
        ...(wordType ? { question_type: wordType } : {}),
        area: q.area as LiteracyArea,
        question: q.question,
        options: q.options,
    };
}

function toGradedAnswer(a: GradedAnswer): LiteracyGradedAnswer {
    const area = a.area as LiteracyArea;
    return {
        question_id: a.questionId,
        area,
        area_label: a.areaLabel || AREA_METADATA[area]?.label || a.area,
        question: a.question || "",
        options: a.options || [],
        selected: a.selected ?? -1,
        correct_answer: a.correctAnswer ?? -1,
        is_correct: Boolean(a.isCorrect),
        unsure: a.unsure,
        evidence: a.evidence || "",
        explanation: a.explanation || "",
        time_spent_sec: a.timeSpentSec ?? 0,
        question_type: (a.questionType as LiteracyWordType | null | undefined) ?? undefined,
    };
}

export function toAssessment(a: Assessment): LiteracyAssessment {
    const prescribed: LiteracyPrescribedBook[] = a.prescribedBooks.map((b) => ({
        ...bookFromRecommended(b),
        prescriptionArea: b.prescriptionArea,
        prescriptionReason: b.prescriptionReason,
    }));
    return {
        id: a.id,
        passage_id: a.passageId,
        passage_title: a.passageTitle || "문해력 진단 지문",
        passage_content: a.passageContent,
        passage_genre: a.passageGenre,
        word_count: a.wordCount,
        grade_level: a.gradeLevel,
        grade_label: a.gradeLabel,
        norm_wpm: a.normWpm,
        reading_time_seconds: a.readingTimeSeconds,
        raw_wpm: a.rawWpm,
        effective_wpm: a.effectiveWpm,
        score_vocabulary: a.scoreVocabulary,
        score_factual: a.scoreFactual,
        score_inferential: a.scoreInferential,
        score_critical: a.scoreCritical,
        score_fluency: a.scoreFluency,
        fluency_reason: a.fluencyReason,
        scoring_version: a.scoringVersion,
        saved: true,
        save_status: "saved",
        total_bli_score: a.totalBliScore,
        bli_tier: a.bliTier,
        weakest_area: a.weakestArea,
        weakest_area_label: a.weakestAreaLabel,
        strength_area: a.strengthArea,
        strength_area_label: a.strengthAreaLabel,
        ai_diagnosis_summary: a.aiDiagnosisSummary,
        // 코칭 팁은 화면 어디서나 같은 문구가 보이도록 클라이언트 상수를 단일 출처로 쓴다
        coaching_tip: AREA_METADATA[a.weakestArea]?.coachingGuide || a.coachingTip,
        answers: a.answers.map(toGradedAnswer),
        prescribed_keywords: a.prescribedKeywords,
        prescribed_books: prescribed,
        created_at: a.createdAt,
    };
}

/* ───────────── 시작 ───────────── */

export interface StartLiteracyTestParams {
    childId?: string | number | null;
    gradeLevel: number;
}

export interface StartLiteracyTestResponse {
    passage: LiteracyPassage;
    questions: LiteracyQuestion[];
    /** 지문 없이 바로 푸는 낱말 퀴즈 문항. 없으면(문항 준비 전) 빈 배열 */
    word_questions: LiteracyQuestion[];
    /** 서버가 발급한 진단 세션 토큰(2시간). 확인·제출에 그대로 보낸다 */
    session_token: string;
}

/**
 * 지문과 검수된 문항을 받는다. 자녀 관심사·최근 푼 지문은 서버가 자녀 정보로 고른다.
 */
export async function startLiteracyTest(params: StartLiteracyTestParams): Promise<StartLiteracyTestResponse> {
    const childId = requireChild(params.childId);
    try {
        const res = await startLiteracySession(childId, params.gradeLevel);
        return {
            passage: toPassage(res.passage),
            questions: res.questions.map((q) => toQuestion(q, res.passage.id)),
            word_questions: res.wordQuestions.map((q) => toQuestion(q, null)),
            session_token: res.sessionToken,
        };
    } catch (err) {
        throw toLiteracyError(err, "문해력 진단 문항을 불러올 수 없어요. 잠시 후 다시 시도해 주세요.");
    }
}

/* ───────────── 낱말 확인 ───────────── */

/** 낱말 퀴즈 한 문항의 즉시 확인 결과 (서버가 첫 답을 고정하고 정답·해설을 알려 준다) */
export interface LiteracyWordCheckResult {
    question_id: string;
    /** 서버에 고정된 첫 답 (섞인 보기 기준) */
    selected: number;
    is_correct: boolean;
    /** 섞인 보기 기준 정답 인덱스 */
    correct_answer: number;
    explanation: string;
}

export async function checkLiteracyWord(params: {
    childId?: string | number | null;
    sessionToken?: string;
    questionId: string;
    selected: number;
}): Promise<LiteracyWordCheckResult> {
    const childId = requireChild(params.childId);
    try {
        const res = await checkLiteracyWordAnswer(childId, {
            sessionToken: params.sessionToken || "",
            questionId: params.questionId,
            selected: params.selected,
        });
        return {
            question_id: res.questionId,
            selected: res.selected,
            is_correct: res.isCorrect,
            correct_answer: res.correctAnswer,
            explanation: res.explanation,
        };
    } catch (err) {
        throw toLiteracyError(err, "답을 확인하지 못했어요.");
    }
}

/* ───────────── 제출 ───────────── */

export interface SubmitLiteracyAnswerItem {
    question_id: string;
    /** 화면에 보인 보기 순서 기준 인덱스. 미응답/모르겠어요는 -1 */
    selected: number;
    time_spent_sec: number;
    /** "잘 모르겠어요"를 직접 고른 경우 */
    unsure?: boolean;
}

export interface SubmitLiteracyTestParams {
    childId?: string | number | null;
    sessionToken?: string;
    readingTimeSeconds: number;
    answers: SubmitLiteracyAnswerItem[];
}

/**
 * 답안 제출: 서버가 채점·저장하고 AI 총평과 보완 도서를 붙여 돌려준다
 */
export async function submitLiteracyTest(params: SubmitLiteracyTestParams): Promise<LiteracyAssessment> {
    const childId = requireChild(params.childId);
    try {
        const res = await submitLiteracyAssessment(childId, {
            sessionToken: params.sessionToken || "",
            readingTimeSeconds: Math.max(0, Math.round(params.readingTimeSeconds)),
            answers: params.answers.map((a) => ({
                questionId: a.question_id,
                selected: a.selected,
                timeSpentSec: Math.max(0, Math.round(a.time_spent_sec)),
                unsure: Boolean(a.unsure),
            })),
        });
        return toAssessment(res);
    } catch (err) {
        throw toLiteracyError(err, "문해력 채점 중 오류가 발생했습니다.");
    }
}

/* ───────────── 이력 ───────────── */

/**
 * 자녀의 과거 문해력 진단 이력 (최신순, 최근 10회)
 */
export async function fetchChildLiteracyHistory(childId?: string | number | null): Promise<LiteracyAssessment[]> {
    if (!childId) return [];
    try {
        const res = await listLiteracyAssessments(childId, { limit: 10 });
        return res.items.map(toAssessment);
    } catch (err) {
        console.warn("fetchChildLiteracyHistory failed:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
        return [];
    }
}
