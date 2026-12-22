/**
 * 자녀·독서 기록·독서 목표 API (bookok-api /api/v1/kids/children/*, /api/v1/kids/reading-goals/*)
 */
import { apiRequest } from "@shared/lib/api";
import { calculateExactAge } from "@shared/lib/age-utils";
import type { Child } from "@shared/types";
import type {
  ChildResponse,
  CreateChildRequest,
  CreateGoalRequest,
  CreateReadBookRequest,
  KidsGoalItem,
  KidsGoalListResponse,
  ReadBookItem,
  ReadBookListResponse,
  ReadBookSummary,
  UpdateChildRequest,
  UpdateGoalRequest,
} from "./schema";

/** 자녀 id. 서버는 정수, 앱의 Child.id 는 문자열이라 둘 다 받는다. */
export type ChildId = string | number;

const childPath = (childId: ChildId) => `/api/v1/kids/children/${encodeURIComponent(String(childId))}`;

/**
 * 자녀 추가 때 함께 보내는 법정대리인(보호자) 동의 버전.
 * 서버는 형식을 정하지 않고 기록만 남긴다. 약관 버전 관리가 정해지면 바꾼다(지금은 개인정보 처리방침 시행일).
 */
export const GUARDIAN_CONSENT_VERSION = "2026-05-11";

/* ───────────── 자녀 ───────────── */

export const listChildren = () => apiRequest<ChildResponse[]>("/api/v1/kids/children");

export const createChild = (body: CreateChildRequest) => apiRequest<ChildResponse>("/api/v1/kids/children", { method: "POST", body });

export const updateChild = (childId: ChildId, body: UpdateChildRequest) => apiRequest<ChildResponse>(childPath(childId), { method: "PATCH", body });

export const deleteChild = (childId: ChildId) => apiRequest(childPath(childId), { method: "DELETE" });

/** 서버 자녀 응답 → 앱 화면이 쓰는 Child 모양(AuthContext·화면 공용). */
export function childFromApi(c: ChildResponse): Child {
  return {
    id: String(c.id),
    name: c.name || c.nickname || "",
    age: c.birthdate ? calculateExactAge(c.birthdate) : 0,
    type: c.ageGroup || "",
    parent_id: "",
    birthdate: c.birthdate || "",
    gender: c.gender || undefined,
    preferred_topics: Array.isArray(c.preferredTopics) ? c.preferredTopics : [],
  };
}

/* ───────────── 독서 기록 ───────────── */

/** 서버가 받는 관찰 문항 키(키즈 앱 연령별 관찰 문항 id) */
export const OBSERVATION_KEYS = ["interest", "interaction", "decoding", "phonics", "fluency", "independence", "critical", "vocabulary", "advanced", "preference"] as const;

/** 서버가 받지 않는 키와 빈 답을 뺀다. 남는 답이 없으면 undefined. */
export function pickObservation(observations?: Record<string, string> | null): Record<string, string> | undefined {
  if (!observations) return undefined;
  const allowed = new Set<string>(OBSERVATION_KEYS);
  const kept = Object.fromEntries(Object.entries(observations).filter(([k, v]) => allowed.has(k) && v?.trim()).map(([k, v]) => [k, v.trim().slice(0, 500)]));
  return Object.keys(kept).length > 0 ? kept : undefined;
}

export const listReadBooks = (childId: ChildId, query: { limit?: number; cursor?: string | null; isbn13?: string | null } = {}) =>
  apiRequest<ReadBookListResponse>(`${childPath(childId)}/read-books`, { query });

/** 커서를 따라 끝까지(또는 max 권까지) 모은다. */
export async function listAllReadBooks(childId: ChildId, max = 500): Promise<ReadBookItem[]> {
  const items: ReadBookItem[] = [];
  let cursor: string | null = null;
  do {
    const page: ReadBookListResponse = await listReadBooks(childId, { limit: 50, cursor });
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor && items.length < max);
  return items.slice(0, max);
}

export const createReadBook = (childId: ChildId, body: CreateReadBookRequest) => apiRequest<ReadBookItem>(`${childPath(childId)}/read-books`, { method: "POST", body });

export const getReadBookSummary = (childId: ChildId) => apiRequest<ReadBookSummary>(`${childPath(childId)}/read-books/summary`);

/** 기록 제목: 책 기록은 예스24 제목, 챌린지는 입력한 제목 */
export const readBookTitle = (item: ReadBookItem) => item.book?.title || item.challengeTitle || "";

/* ───────────── 독서 목표 ───────────── */

export const listReadingGoals = (childId: ChildId, active?: boolean) => apiRequest<KidsGoalListResponse>(`${childPath(childId)}/reading-goals`, { query: { active } });

export const createReadingGoal = (childId: ChildId, body: CreateGoalRequest) => apiRequest<KidsGoalItem>(`${childPath(childId)}/reading-goals`, { method: "POST", body });

export const updateReadingGoal = (goalId: string, body: UpdateGoalRequest) =>
  apiRequest<KidsGoalItem>(`/api/v1/kids/reading-goals/${encodeURIComponent(goalId)}`, { method: "PATCH", body });

export const deleteReadingGoal = (goalId: string) => apiRequest(`/api/v1/kids/reading-goals/${encodeURIComponent(goalId)}`, { method: "DELETE" });
