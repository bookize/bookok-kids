"use client";

import { SlidersHorizontal } from "lucide-react";
import type { RelaxSuggestion } from "@shared/api/types";

interface RelaxSuggestionsBarProps {
  suggestions?: RelaxSuggestion[];
  disabled?: boolean;
  onApply: (suggestion: RelaxSuggestion) => void;
}

export default function RelaxSuggestionsBar({
  suggestions,
  disabled = false,
  onApply,
}: RelaxSuggestionsBarProps) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
      <div className="flex items-center gap-2 text-[13px] font-bold text-[#2E5A44]">
        <SlidersHorizontal size={15} />
        <span>조건을 조금 넓혀서 다시 찾아볼까요?</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, idx) => (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            onClick={() => onApply(suggestion)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white border border-[#16A34A]/40 hover:border-[#16A34A] hover:bg-[#ECFDF5] text-[#15803D] text-[12px] font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            {suggestion.label}
          </button>
        ))}
      </div>
    </div>
  );
}
