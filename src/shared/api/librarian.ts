/**
 * AI 사서·상담·자녀 맞춤 추천·독서 성향 분석·4주 플랜 API
 * (옛 Edge Function `chat`·`recommendations`·`reading-plan` 대체)
 *
 * 프롬프트·자녀 맥락(나이·기록)은 서버가 DB 로 만든다. 아이 이름은 AI 에 보내지 않는다(서버 규칙).
 */
import { api, type QueryOf } from "./client";
import type { ChildId } from "./children";
import type { KidsChatMessage, KidsPlanRequest } from "./schema";

/** AI 응답은 느릴 수 있어 시간 한도를 넉넉히 둔다 */
const AI_TIMEOUT_MS = 60_000;

/** AI 사서 채팅. history 는 오래된 것부터 최대 10개(이번 message 제외) */
export const sendLibrarianMessage = (message: string, history: KidsChatMessage[] = []) =>
  api.post("/api/v1/kids/librarian/messages", {
    body: { message: message.trim().slice(0, 1000), history: history.slice(-10).map((h) => ({ role: h.role, content: h.content.slice(0, 2000) })) },
    timeoutMs: AI_TIMEOUT_MS,
  });

/** 자녀 독서 고민 상담(서버가 자녀 나이·기록을 맥락으로 넣는다) */
export const consultAboutChild = (childId: ChildId, question: string) =>
  api.post("/api/v1/kids/children/{child_id}/consult", { path: { child_id: childId }, body: { question: question.trim().slice(0, 1000) }, timeoutMs: AI_TIMEOUT_MS });

/** 자녀 맞춤 추천 도서(관심사별 또는 연령 기준). sort 는 연령 기준일 때만 쓰인다 */
export const getChildRecommendations = (childId: ChildId, sort: NonNullable<QueryOf<"/api/v1/kids/children/{child_id}/recommendations">["sort"]> = "popular") =>
  api.get("/api/v1/kids/children/{child_id}/recommendations", { path: { child_id: childId }, query: { sort } });

/** 독서 성향 분석·AI 코치 한마디(최근 기록 5권). 기록이 없으면 409 no_read_books */
export const analyzeReading = (childId: ChildId) => api.post("/api/v1/kids/children/{child_id}/reading-analysis", { path: { child_id: childId }, timeoutMs: AI_TIMEOUT_MS });

/** 4주 독서 플랜(keywords·missingGenres 각 최대 10개, 1~30자) */
export function createReadingPlan(childId: ChildId, body: KidsPlanRequest = {}) {
  const clean = (list?: string[]) =>
    (list || [])
      .map((v) => v.trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 10);
  return api.post("/api/v1/kids/children/{child_id}/reading-plan", {
    path: { child_id: childId },
    body: { keywords: clean(body.keywords), missingGenres: clean(body.missingGenres) },
    timeoutMs: AI_TIMEOUT_MS,
  });
}
