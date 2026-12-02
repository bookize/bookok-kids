"use client";

import { useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AgeGroup, PageRange, RecommendationRequest } from "@shared/api/types";
import {
  AGE_GROUPS,
  CATEGORIES,
  CONCERN_MAX_LENGTH,
  CONCERN_MIN_LENGTH,
  EXAMPLE_CONCERNS,
  MAX_CATEGORY_COUNT,
  PAGE_RANGES,
} from "./constants";

export interface RecommendFormInitialValues {
  ageGroup: AgeGroup;
  pageRange: PageRange;
  categories: string[];
  concern: string;
}

interface RecommendFormProps {
  initialValues?: RecommendFormInitialValues;
  isSubmitting?: boolean;
  serverFieldError?: { field?: string; message: string } | null;
  onSubmit: (request: RecommendationRequest) => void;
}

export default function RecommendForm({
  initialValues,
  isSubmitting = false,
  serverFieldError,
  onSubmit,
}: RecommendFormProps) {
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(initialValues?.ageGroup ?? "30s");
  const [pageRange, setPageRange] = useState<PageRange>(
    initialValues?.pageRange ?? "201-350"
  );
  const [categories, setCategories] = useState<string[]>(
    initialValues?.categories ?? []
  );
  const [concern, setConcern] = useState<string>(initialValues?.concern ?? "");

  const [errors, setErrors] = useState<{
    categories?: string;
    concern?: string;
  }>({});

  const categoriesRef = useRef<HTMLDivElement>(null);
  const concernSectionRef = useRef<HTMLDivElement>(null);
  const concernTextareaRef = useRef<HTMLTextAreaElement>(null);

  const handleToggleCategory = (id: string) => {
    setErrors((prev) => ({ ...prev, categories: undefined }));
    setCategories((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_CATEGORY_COUNT) {
        toast.info(`선호 카테고리는 최대 ${MAX_CATEGORY_COUNT}개까지 선택할 수 있어요.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSelectExample = (example: string) => {
    setConcern(example);
    setErrors((prev) => ({ ...prev, concern: undefined }));
    concernTextareaRef.current?.focus();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedConcern = concern.trim();
    const nextErrors: { categories?: string; concern?: string } = {};

    if (categories.length === 0) {
      nextErrors.categories = "선호 카테고리를 최소 1개 이상 선택해 주세요.";
    }
    if (trimmedConcern.length < CONCERN_MIN_LENGTH) {
      nextErrors.concern = `고민이나 읽고 싶은 주제를 ${CONCERN_MIN_LENGTH}자 이상 적어 주세요.`;
    } else if (trimmedConcern.length > CONCERN_MAX_LENGTH) {
      nextErrors.concern = `최대 ${CONCERN_MAX_LENGTH}자까지 입력할 수 있어요.`;
    }

    if (nextErrors.categories || nextErrors.concern) {
      setErrors(nextErrors);
      if (nextErrors.categories) {
        categoriesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        toast.error(nextErrors.categories);
      } else if (nextErrors.concern) {
        concernSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        concernTextareaRef.current?.focus();
        toast.error(nextErrors.concern);
      }
      return;
    }

    onSubmit({
      ageGroup,
      pageRange,
      categories,
      concern: trimmedConcern,
    });
  };

  const trimmedLength = concern.trim().length;
  const activeServerConcernErr =
    serverFieldError?.field === "concern" ? serverFieldError.message : undefined;
  const activeServerCatErr =
    serverFieldError?.field === "categories" ? serverFieldError.message : undefined;

  return (
    <form onSubmit={handleFormSubmit} noValidate className="w-full space-y-4">
      <div className="bg-white rounded-[28px] lg:rounded-[32px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5 sm:p-6 lg:p-7 space-y-6">
        {/* 1. 연령대 */}
        <section className="space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
            연령대
          </h2>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="연령대 선택">
            {AGE_GROUPS.map((option) => {
              const selected = ageGroup === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAgeGroup(option.value)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer active:scale-95 border ${
                    selected
                      ? "bg-[#ECFDF5] border-[#16A34A] text-[#15803D] font-bold shadow-[0_1px_2px_rgba(22,163,74,0.08)]"
                      : "bg-white border-[#E5E7EB] text-[#1A1A1A] hover:border-gray-300 font-medium"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 원하는 분량 */}
        <section className="space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
            원하는 분량
          </h2>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="원하는 분량 선택">
            {PAGE_RANGES.map((option) => {
              const selected = pageRange === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPageRange(option.value)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer active:scale-95 border ${
                    selected
                      ? "bg-[#ECFDF5] border-[#16A34A] text-[#15803D] font-bold shadow-[0_1px_2px_rgba(22,163,74,0.08)]"
                      : "bg-white border-[#E5E7EB] text-[#1A1A1A] hover:border-gray-300 font-medium"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 선호 카테고리 */}
        <section ref={categoriesRef} className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-[15px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
                선호 카테고리
              </h2>
              <span className="text-[12px] text-[#6B7280]">
                최대 {MAX_CATEGORY_COUNT}개 · 추천 후보를 좁히는 데 쓰여요
              </span>
            </div>
            <span
              className={`shrink-0 text-[12px] font-bold ${
                categories.length > 0 ? "text-[#16A34A]" : "text-[#9CA3AF]"
              }`}
            >
              {categories.length} / {MAX_CATEGORY_COUNT} 선택
            </span>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="선호 카테고리 선택">
            {CATEGORIES.map((cat) => {
              const selected = categories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleToggleCategory(cat.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer active:scale-95 border ${
                    selected
                      ? "bg-[#ECFDF5] border-[#16A34A] text-[#15803D] font-bold shadow-[0_1px_2px_rgba(22,163,74,0.08)]"
                      : "bg-white border-[#E5E7EB] text-[#1A1A1A] hover:border-gray-300 font-medium"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {(errors.categories || activeServerCatErr) && (
            <p className="text-[12px] font-semibold text-[#DC2626]" role="alert">
              {errors.categories || activeServerCatErr}
            </p>
          )}
        </section>

        {/* 4. 지금 읽고 싶은 독서 주제 혹은 고민 */}
        <section ref={concernSectionRef} className="space-y-2.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <label
              htmlFor="concierge-concern-input"
              className="text-[15px] font-bold text-[#1A1A1A] tracking-[-0.02em]"
            >
              지금 읽고 싶은 독서 주제 혹은 고민을 적어 주세요
            </label>
            <span className="text-[12px] text-[#6B7280]">
              {CONCERN_MIN_LENGTH}~{CONCERN_MAX_LENGTH}자
            </span>
          </div>

          <textarea
            id="concierge-concern-input"
            ref={concernTextareaRef}
            value={concern}
            maxLength={CONCERN_MAX_LENGTH}
            onChange={(e) => {
              setConcern(e.target.value);
              if (errors.concern) setErrors((prev) => ({ ...prev, concern: undefined }));
            }}
            placeholder="예) 일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요"
            rows={4}
            className={`w-full rounded-2xl border bg-white p-3.5 text-[14px] leading-relaxed text-[#1A1A1A] placeholder:text-[#9CA3AF] outline-none transition-all resize-none ${
              errors.concern || activeServerConcernErr
                ? "border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15"
                : "border-[#E5E7EB] focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/15"
            }`}
          />

          <div className="flex items-center justify-between gap-2 text-[12px]">
            <div className="min-h-[18px]">
              {(errors.concern || activeServerConcernErr) ? (
                <span className="font-semibold text-[#DC2626]" role="alert">
                  {errors.concern || activeServerConcernErr}
                </span>
              ) : trimmedLength > 0 && trimmedLength < CONCERN_MIN_LENGTH ? (
                <span className="font-medium text-amber-600">
                  {CONCERN_MIN_LENGTH - trimmedLength}자 더 입력해 주세요
                </span>
              ) : trimmedLength >= CONCERN_MIN_LENGTH ? (
                <span className="inline-flex items-center gap-1 font-medium text-[#059669]">
                  <Check size={13} />
                  고민이 충분해요
                </span>
              ) : null}
            </div>
            <span className="text-[#6B7280] tabular-nums">
              {concern.length} / {CONCERN_MAX_LENGTH}
            </span>
          </div>

          {/* 예시 고민 4종 */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-0.5">
            {EXAMPLE_CONCERNS.map((example) => {
              const isActive = concern.trim() === example;
              return (
                <button
                  key={example}
                  type="button"
                  onClick={() => handleSelectExample(example)}
                  className={`min-h-[34px] text-left px-3.5 py-1.5 rounded-full text-[12px] transition-all cursor-pointer active:scale-[0.99] border ${
                    isActive
                      ? "bg-[#ECFDF5] border-[#16A34A] text-[#15803D] font-semibold"
                      : "bg-[#F9FAFB] sm:bg-white border-[#E5E7EB] text-[#4B5563] hover:text-[#1A1A1A] hover:border-gray-300"
                  }`}
                >
                  {example}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 추천받기 CTA */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[50px] rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[15px] shadow-sm shadow-[#16A34A]/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSubmitting && <Loader2 size={18} className="animate-spin" />}
        <span>{isSubmitting ? "추천 도서를 찾고 있어요..." : "추천받기"}</span>
      </button>

      <p className="text-[12px] text-[#6B7280] leading-relaxed">
        AI가 생성한 추천 이유입니다. 제휴 링크를 통해 구매 시 북콕이 수수료를 받을 수 있어요.
      </p>
    </form>
  );
}
