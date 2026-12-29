"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import RecommendForm from "@features/recommend-form/RecommendForm";
import type { RecommendationRequest } from "@shared/api/types";
import { useConcierge } from "./ConciergeContext";
import CookieConsentBanner from "./CookieConsentBanner";
import { trackEvent } from "@shared/lib/analytics";

export default function RecommendOnboardingWidget() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEditing = searchParams?.get("edit") === "1";

  const {
    formState,
    isSubmitting,
    apiError,
    submitRecommendation,
  } = useConcierge();

  const handleSubmit = async (request: RecommendationRequest) => {
    trackEvent("concierge_submit", {
      age_group: request.ageGroup,
      page_range: request.pageRange,
      category_count: request.categories.length,
      is_edit: isEditing,
    });
    const promise = submitRecommendation(request);
    router.push("/recommend/result");
    const res = await promise;
    if (!res) {
      toast.info("추천 결과를 불러오는 중 문제가 발생했어요.");
    }
  };

  const initialValues = isEditing
    ? {
        ageGroup: formState.ageGroup,
        pageRange: formState.pageRange,
        categories: formState.categories,
        concern: formState.concern,
      }
    : undefined;

  const serverFieldError =
    apiError?.code === "invalid_input"
      ? { field: apiError.field, message: apiError.message }
      : null;

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#FDFDFD]">
      {/* PC Cookie Consent Bar */}
      <CookieConsentBanner variant="bar" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-14 items-start">
          {/* Left Intro Column (PC sticky, Mobile compact header) */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4 lg:space-y-5">
            <div className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
              AI 북 컨시어지 · Beta
            </div>

            <div className="space-y-2.5 lg:space-y-3">
              <h1 className="text-[26px] sm:text-[34px] lg:text-[42px] font-black text-[#2E5A44] leading-[1.2] tracking-[-0.02em]">
                어떤 책이 필요하세요?
              </h1>
              <p className="text-[14px] sm:text-[16px] text-[#6B7280] leading-relaxed">
                지금의 고민과 상황을 알려 주시면, 목차까지 읽고 책을 골라 드려요.
              </p>
            </div>

            <ul className="hidden lg:flex flex-col gap-3.5 pt-2">
              {[
                "목차까지 읽고 근거와 함께 추천해요",
                "주변 도서관·서점을 바로 확인해요",
                "로그인 없이 익명으로 이용해요",
              ].map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-center gap-2.5 text-[15px] font-medium text-[#1A1A1A]"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 max-w-[640px] w-full lg:ml-auto space-y-4">
            <RecommendForm
              initialValues={initialValues}
              isSubmitting={isSubmitting}
              serverFieldError={serverFieldError}
              onSubmit={handleSubmit}
            />

            {/* Mobile Cookie Consent Card */}
            <CookieConsentBanner variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
}
