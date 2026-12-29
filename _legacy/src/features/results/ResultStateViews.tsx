"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, BookX, HeartHandshake, Phone, RefreshCw, SlidersHorizontal } from "lucide-react";
import type { ConciergeApiError, RelaxSuggestion } from "@shared/api/types";
import RelaxSuggestionsBar from "./RelaxSuggestionsBar";

const LOADING_MESSAGES = [
  "고민의 맥락을 분석하고 있어요...",
  "목차에서 해답을 찾는 중...",
  "맞춤 추천 이유를 정리하고 있어요...",
];

export function ResultLoadingView() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      {/* Progress Status Pill */}
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3.5 flex items-center gap-3">
        <span className="relative flex h-3 w-3 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#16A34A] opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#16A34A]" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#2E5A44]">
            {LOADING_MESSAGES[stepIndex]}
          </p>
          <p className="text-[12px] text-[#6B7280] mt-0.5">
            목차와 책 내용을 함께 대조하고 있어요. 처음 요청은 최대 30초 정도 걸릴 수 있어요.
          </p>
        </div>
      </div>

      {/* 3 Skeleton Cards matching P-2 / M-2 exact layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-[28px] lg:rounded-[32px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5 lg:p-6 space-y-4 animate-pulse"
          >
            <div className="flex flex-row lg:flex-col items-start lg:items-center gap-3.5">
              <div className="w-[92px] h-[128px] lg:w-[144px] lg:h-[202px] rounded-xl bg-gray-200 shrink-0" />
              <div className="flex-1 lg:w-full space-y-2 lg:flex lg:flex-col lg:items-center">
                <div className="flex gap-1.5">
                  <div className="h-5 w-8 rounded-md bg-gray-200" />
                </div>
                <div className="h-5 w-4/5 rounded bg-gray-200" />
                <div className="h-3.5 w-1/2 rounded bg-gray-100" />
                <div className="h-6 w-24 rounded-full bg-gray-100" />
              </div>
            </div>
            <div className="h-24 rounded-2xl bg-gray-100" />
            <div className="h-10 rounded-xl bg-gray-100" />
            <div className="space-y-2 pt-1">
              <div className="h-[46px] rounded-2xl bg-gray-100" />
              <div className="h-[46px] rounded-2xl bg-emerald-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ConcernNotAppliedBanner({
  onRetry,
  isRetrying = false,
}: {
  onRetry: () => void;
  isRetrying?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-[13px] font-bold text-amber-900">
            일시적인 분석 지연으로 고민 내용이 충분히 반영되지 않았어요
          </p>
          <p className="text-[12px] text-amber-800/90 leading-relaxed">
            선택하신 연령대와 분야의 인기 대출 도서를 먼저 안내해 드려요. 잠시 후 다시 시도하면 맞춤 분석 결과를 볼 수 있어요.
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={isRetrying}
        onClick={onRetry}
        className="shrink-0 min-h-[38px] px-4 rounded-xl bg-white border border-amber-300 hover:bg-amber-100/60 text-amber-900 text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
      >
        <RefreshCw size={13} className={isRetrying ? "animate-spin" : ""} />
        <span>다시 시도하기</span>
      </button>
    </div>
  );
}

export function EmptyResultView({
  relaxSuggestions,
  onApplyRelax,
  onEditForm,
}: {
  relaxSuggestions?: RelaxSuggestion[];
  onApplyRelax: (suggestion: RelaxSuggestion) => void;
  onEditForm: () => void;
}) {
  return (
    <div className="bg-white rounded-[28px] lg:rounded-[32px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 sm:p-10 text-center space-y-5">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F9FAFB] border border-gray-100 flex items-center justify-center text-[#6B7280]">
        <BookX size={28} />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="text-[18px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
          조건에 꼭 맞는 책을 찾지 못했어요
        </h3>
        <p className="text-[13px] text-[#6B7280] leading-relaxed">
          선택한 분량이나 카테고리 조건을 조금 넓히면 고민에 맞는 더 좋은 책을 찾을 수 있어요.
        </p>
      </div>

      {relaxSuggestions && relaxSuggestions.length > 0 && (
        <div className="max-w-lg mx-auto text-left">
          <RelaxSuggestionsBar suggestions={relaxSuggestions} onApply={onApplyRelax} />
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={onEditForm}
          className="min-h-[46px] px-6 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
        >
          <SlidersHorizontal size={15} />
          <span>조건 직접 수정하기</span>
        </button>
      </div>
    </div>
  );
}

export function ErrorResultView({
  error,
  onRetry,
  onEditForm,
}: {
  error: ConciergeApiError;
  onRetry: () => void;
  onEditForm: () => void;
}) {
  const isRateLimited = error.code === "rate_limited" || error.status === 429;

  return (
    <div className="bg-white rounded-[28px] lg:rounded-[32px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 sm:p-10 text-center space-y-5">
      <div
        className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center ${
          isRateLimited
            ? "bg-amber-50 text-amber-600"
            : "bg-red-50 text-[#DC2626]"
        }`}
      >
        <AlertTriangle size={28} />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="text-[18px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
          {isRateLimited
            ? "요청이 많아 잠시 쉬고 있어요"
            : "추천을 불러오는 중 문제가 발생했어요"}
        </h3>
        <p className="text-[13px] text-[#6B7280] leading-relaxed">{error.message}</p>
      </div>

      <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[46px] px-6 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
        >
          <RefreshCw size={15} />
          <span>같은 조건으로 다시 시도</span>
        </button>
        <button
          type="button"
          onClick={onEditForm}
          className="min-h-[46px] px-6 rounded-2xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#1A1A1A] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>조건 수정하기</span>
        </button>
      </div>
    </div>
  );
}

export function CrisisSupportView({ onEditForm }: { onEditForm: () => void }) {
  return (
    <div className="bg-white rounded-[28px] lg:rounded-[32px] border border-rose-200 shadow-[0_4px_20px_rgba(0,0,0,0.04)] p-6 sm:p-8 space-y-5">
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
          <HeartHandshake size={24} />
        </div>
        <div className="space-y-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
            도움이 필요하신가요?
          </span>
          <h3 className="text-[19px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
            지금 많이 힘드시다면 혼자 감당하지 마세요
          </h3>
          <p className="text-[13px] text-[#4B5563] leading-relaxed">
            마음이 지치고 힘든 순간에는 책 추천보다 전문가와 바로 이야기를 나누는 것이 도움이 될 수 있어요. 아래 상담 기관에서 24시간 도움을 받으실 수 있습니다.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <a
          href="tel:109"
          className="rounded-2xl border border-rose-100 bg-rose-50/60 hover:bg-rose-50 p-4 space-y-1 transition-colors no-underline"
        >
          <p className="text-[12px] font-bold text-rose-700">자살예방 상담전화</p>
          <p className="text-[20px] font-black text-[#1A1A1A] flex items-center gap-1.5">
            <Phone size={16} className="text-rose-600" />
            109
          </p>
          <p className="text-[11px] text-[#6B7280]">24시간 무료 상담</p>
        </a>

        <a
          href="tel:1577-0199"
          className="rounded-2xl border border-gray-100 bg-[#F9FAFB] hover:bg-gray-100/70 p-4 space-y-1 transition-colors no-underline"
        >
          <p className="text-[12px] font-bold text-[#2E5A44]">정신건강 상담전화</p>
          <p className="text-[20px] font-black text-[#1A1A1A] flex items-center gap-1.5">
            <Phone size={16} className="text-[#2E5A44]" />
            1577-0199
          </p>
          <p className="text-[11px] text-[#6B7280]">전문가 심리 상담</p>
        </a>

        <a
          href="tel:1388"
          className="rounded-2xl border border-gray-100 bg-[#F9FAFB] hover:bg-gray-100/70 p-4 space-y-1 transition-colors no-underline"
        >
          <p className="text-[12px] font-bold text-[#2E5A44]">청소년 전화</p>
          <p className="text-[20px] font-black text-[#1A1A1A] flex items-center gap-1.5">
            <Phone size={16} className="text-[#2E5A44]" />
            1388
          </p>
          <p className="text-[11px] text-[#6B7280]">24시간 문자·전화 상담</p>
        </a>
      </div>

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={onEditForm}
          className="min-h-[42px] px-4 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[13px] font-bold text-[#4B5563] cursor-pointer"
        >
          입력 화면으로 돌아가기
        </button>
      </div>
    </div>
  );
}
