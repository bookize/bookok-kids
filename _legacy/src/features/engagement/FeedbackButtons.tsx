"use client";

import { useState } from "react";
import { toast } from "sonner";
import { submitFeedback } from "@shared/api/recommendClient";
import type { FeedbackValue } from "@shared/api/types";
import { trackEvent } from "@shared/lib/analytics";

const FEEDBACK_OPTIONS: Array<{ value: FeedbackValue; label: string }> = [
  { value: "like", label: "딱 내 얘기예요" },
  { value: "already_read", label: "이미 읽었어요" },
  { value: "dislike", label: "조금 안 맞아요" },
];

const DISLIKE_REASON_CHIPS: string[] = [
  "너무 어려움",
  "주제가 다름",
  "분량 안 맞음",
  "이미 아는 내용",
];

interface FeedbackButtonsProps {
  requestId: string;
  isbn: string;
  lockedFeedback?: FeedbackValue;
  onFeedbackLocked: (feedback: FeedbackValue) => void;
}

export default function FeedbackButtons({
  requestId,
  isbn,
  lockedFeedback,
  onFeedbackLocked,
}: FeedbackButtonsProps) {
  const [submitting, setSubmitting] = useState(false);
  const [selectedDislikeReason, setSelectedDislikeReason] = useState<string | null>(null);

  const handleSelectFeedback = async (value: FeedbackValue) => {
    if (lockedFeedback || submitting) return;
    setSubmitting(true);
    try {
      const result = await submitFeedback({
        requestId,
        isbn,
        feedback: value,
      });

      if (result === "submitted" || result === "already_submitted") {
        trackEvent("concierge_feedback", {
          book_id: isbn,
          feedback: value,
        });
        onFeedbackLocked(value);
        toast.success("피드백이 기록됐어요. 추천 개선에 활용할게요");
      }
    } catch {
      toast.error("피드백 전송 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectDislikeReason = (reason: string) => {
    if (selectedDislikeReason) return;
    setSelectedDislikeReason(reason);
    trackEvent("concierge_feedback", {
      book_id: isbn,
      feedback: "dislike",
      reason_chip: reason,
    });
    void submitFeedback({
      requestId,
      isbn,
      feedback: "dislike",
      reasonChip: reason,
    }).catch(() => {});
    toast.success("세부 의견도 함께 기록했어요.");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#6B7280]">
          이 추천 어땠나요?
        </span>
        {lockedFeedback && (
          <span className="text-[11px] font-semibold text-[#059669]">
            기록 완료
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FEEDBACK_OPTIONS.map((opt) => {
          const isSelected = lockedFeedback === opt.value;
          const isDisabled = Boolean(lockedFeedback) || submitting;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={isDisabled}
              onClick={() => handleSelectFeedback(opt.value)}
              className={`min-h-[32px] px-3 py-1 rounded-full text-[12px] border transition-all ${
                isSelected
                  ? "bg-[#ECFDF5] border-[#16A34A] text-[#15803D] font-bold"
                  : isDisabled
                  ? "bg-[#F9FAFB] border-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed"
                  : "bg-white border-[#E5E7EB] text-[#1A1A1A] hover:border-[#16A34A]/60 cursor-pointer active:scale-95"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {lockedFeedback === "dislike" && (
        <div className="pt-1 space-y-1.5 animate-in fade-in duration-200">
          <p className="text-[11px] text-[#6B7280]">
            어떤 점이 아쉬웠나요? (선택)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DISLIKE_REASON_CHIPS.map((reason) => {
              const active = selectedDislikeReason === reason;
              return (
                <button
                  key={reason}
                  type="button"
                  disabled={Boolean(selectedDislikeReason)}
                  onClick={() => handleSelectDislikeReason(reason)}
                  className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                    active
                      ? "bg-[#2E5A44] border-[#2E5A44] text-white font-semibold"
                      : selectedDislikeReason
                      ? "bg-[#F9FAFB] border-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed"
                      : "bg-[#F9FAFB] border-[#E5E7EB] text-[#4B5563] hover:border-gray-400 cursor-pointer"
                  }`}
                >
                  {reason}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
