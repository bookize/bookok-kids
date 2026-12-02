// Figma P-1 / M-1 Aligned Constants for Adult Book Recommendation Form

import type { AgeGroup, FeedbackValue, PageRange } from "@shared/api/types";

export interface AgeGroupOption {
  value: AgeGroup;
  label: string;
}

export const AGE_GROUPS: AgeGroupOption[] = [
  { value: "child", label: "어린이" },
  { value: "teen", label: "청소년" },
  { value: "20s", label: "20대" },
  { value: "30s", label: "30대" },
  { value: "40s", label: "40대" },
  { value: "50s_plus", label: "50대 이상" },
];

export interface PageRangeOption {
  value: PageRange;
  label: string;
  chipLabel: string;
}

export const PAGE_RANGES: PageRangeOption[] = [
  { value: "0-200", label: "가볍게 200쪽 이하", chipLabel: "200쪽 이하" },
  { value: "201-350", label: "적당한 200~350쪽", chipLabel: "200~350쪽" },
  { value: "351+", label: "깊이 있는 350쪽 이상", chipLabel: "350쪽 이상" },
  { value: "any", label: "상관없음", chipLabel: "분량 무관" },
];

export interface CategoryOption {
  id: string;
  label: string;
  /** Optional KDC main class hint for backend adapter mapping */
  kdcCode: string;
}

export const CATEGORIES: CategoryOption[] = [
  { id: "novel", label: "소설", kdcCode: "8" },
  { id: "essay", label: "시·에세이", kdcCode: "8" },
  { id: "humanities", label: "인문", kdcCode: "1" },
  { id: "history", label: "역사·문화", kdcCode: "9" },
  { id: "society", label: "사회·정치", kdcCode: "3" },
  { id: "economy", label: "경제·경영", kdcCode: "3" },
  { id: "self_dev", label: "자기계발", kdcCode: "1" },
  { id: "psychology", label: "심리", kdcCode: "1" },
  { id: "science", label: "과학", kdcCode: "4" },
  { id: "it", label: "IT·컴퓨터", kdcCode: "5" },
  { id: "art", label: "예술·취미", kdcCode: "6" },
  { id: "health", label: "건강·육아", kdcCode: "5" },
];

export const EXAMPLE_CONCERNS: string[] = [
  "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요",
  "번아웃이 와서 아무 생각 없이 위로받고 싶어요",
  "요즘 집중력이 떨어져서 가볍게 읽을 책이 필요해요",
  "아이와 함께 읽을 만한 책을 찾고 있어요",
];

export const MAX_CATEGORY_COUNT = 3;
export const CONCERN_MIN_LENGTH = 10;
export const CONCERN_MAX_LENGTH = 500;

export const FEEDBACK_OPTIONS: Array<{ value: FeedbackValue; label: string }> = [
  { value: "like", label: "딱 내 얘기예요" },
  { value: "already_read", label: "이미 읽었어요" },
  { value: "dislike", label: "조금 안 맞아요" },
];

export const DISLIKE_REASON_CHIPS: string[] = [
  "너무 어려움",
  "주제가 다름",
  "분량 안 맞음",
  "이미 아는 내용",
];

export function getAgeGroupLabel(value: AgeGroup): string {
  return AGE_GROUPS.find((a) => a.value === value)?.label || "30대";
}

export function getPageRangeChipLabel(value: PageRange): string {
  return PAGE_RANGES.find((p) => p.value === value)?.chipLabel || "200~350쪽";
}

export function getCategoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label || id;
}
