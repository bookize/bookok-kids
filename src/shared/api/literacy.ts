/**
 * 문해력 진단 API (bookok-api /api/v1/kids/children/{child_id}/literacy/*)
 * 옛 Edge Function `literacy-test`(start·check·submit)와 literacy_assessments 직접 조회를 대신한다.
 */
import { api, type QueryOf } from "./client";
import type { ChildId } from "./children";
import type { CheckWordRequest, SubmitRequest } from "./schema";

/** gradeLevel: 0 유아, 1~6 초등 학년 */
export const startLiteracySession = (childId: ChildId, gradeLevel: number) =>
  api.post("/api/v1/kids/children/{child_id}/literacy/sessions", { path: { child_id: childId }, body: { gradeLevel } });

/** 낱말 문항 확인: 첫 답만 인정하고 정답·해설을 준다 */
export const checkLiteracyWordAnswer = (childId: ChildId, body: CheckWordRequest) =>
  api.post("/api/v1/kids/children/{child_id}/literacy/word-answers", { path: { child_id: childId }, body });

/** 제출(세션마다 한 번, 409 already_submitted). AI 총평을 만들어 늦을 수 있어 시간 한도를 넉넉히 둔다 */
export const submitLiteracyAssessment = (childId: ChildId, body: SubmitRequest) =>
  api.post("/api/v1/kids/children/{child_id}/literacy/assessments", { path: { child_id: childId }, body, timeoutMs: 60_000 });

export const listLiteracyAssessments = (childId: ChildId, query: QueryOf<"/api/v1/kids/children/{child_id}/literacy/assessments"> = {}) =>
  api.get("/api/v1/kids/children/{child_id}/literacy/assessments", { path: { child_id: childId }, query });
