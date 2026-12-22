/**
 * 문해력 진단 API (bookok-api /api/v1/kids/children/{child_id}/literacy/*)
 * 옛 Edge Function `literacy-test`(start·check·submit)와 literacy_assessments 직접 조회를 대신한다.
 */
import { apiRequest } from "@shared/lib/api";
import type { ChildId } from "./children";
import type { Assessment, AssessmentListResponse, CheckWordRequest, CheckWordResponse, StartSessionResponse, SubmitRequest } from "./schema";

const literacyPath = (childId: ChildId) => `/api/v1/kids/children/${encodeURIComponent(String(childId))}/literacy`;

/** gradeLevel: 0 유아, 1~6 초등 학년 */
export const startLiteracySession = (childId: ChildId, gradeLevel: number) =>
  apiRequest<StartSessionResponse>(`${literacyPath(childId)}/sessions`, { method: "POST", body: { gradeLevel } });

/** 낱말 문항 확인: 첫 답만 인정하고 정답·해설을 준다 */
export const checkLiteracyWordAnswer = (childId: ChildId, body: CheckWordRequest) =>
  apiRequest<CheckWordResponse>(`${literacyPath(childId)}/word-answers`, { method: "POST", body });

/** 제출(세션마다 한 번, 409 already_submitted). AI 총평을 만들어 늦을 수 있어 시간 한도를 넉넉히 둔다 */
export const submitLiteracyAssessment = (childId: ChildId, body: SubmitRequest) =>
  apiRequest<Assessment>(`${literacyPath(childId)}/assessments`, { method: "POST", body, timeoutMs: 60_000 });

export const listLiteracyAssessments = (childId: ChildId, query: { limit?: number; cursor?: string | null } = {}) =>
  apiRequest<AssessmentListResponse>(`${literacyPath(childId)}/assessments`, { query });
