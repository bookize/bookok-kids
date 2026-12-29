"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Lock, Share2, X } from "lucide-react";
import { toast } from "sonner";
import type { RecommendedBookItem } from "@shared/api/types";
import { trackEvent } from "@shared/lib/analytics";

interface ShareResultSheetProps {
  open: boolean;
  onClose: () => void;
  requestId: string;
  concern: string;
  books: RecommendedBookItem[];
  keywords?: string[];
}

export default function ShareResultSheet({
  open,
  onClose,
  requestId,
  concern,
  books,
  keywords = [],
}: ShareResultSheetProps) {
  // PRD v4 privacy rule: do not expose raw concern text on share links unless explicitly opted in
  const [exposeConcern, setExposeConcern] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const buildShareUrl = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://www.bookok.kr";
    const params = new URLSearchParams({
      rid: requestId || "mock_ready",
      shared: "1",
    });
    if (exposeConcern) {
      params.set("showConcern", "1");
    }
    return `${origin}/recommend/result/?${params.toString()}`;
  };

  const handleCopy = async () => {
    const url = buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      trackEvent("concierge_share", {
        method: "copy",
        book_count: books.length,
        expose_concern: exposeConcern,
      });
      setCopied(true);
      toast.success("공유 링크를 복사했어요!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("링크 복사에 실패했어요.");
    }
  };

  const handleNativeShare = async () => {
    const url = buildShareUrl();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Book,ok AI 북 컨시어지 추천 결과",
          text: `나를 위한 맞춤 추천 도서 Top ${books.length}을 확인해 보세요!`,
          url,
        });
        trackEvent("concierge_share", {
          method: "native_share",
          book_count: books.length,
          expose_concern: exposeConcern,
        });
      } catch {
        // User cancelled share sheet
      }
      return;
    }
    await handleCopy();
  };

  return (
    <div className="fixed inset-0 z-100 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="추천 결과 공유하기"
        className="relative w-full sm:max-w-md bg-white rounded-t-[32px] sm:rounded-[32px] border border-gray-100 shadow-2xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-5 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-gray-200 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#2E5A44] text-[11px] font-bold mb-1">
              결과 공유
            </span>
            <h2 className="text-[19px] font-bold text-[#1A1A1A] tracking-[-0.02em]">
              추천 도서 Top {books.length} 공유하기
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-full bg-[#F9FAFB] hover:bg-gray-100 text-[#6B7280] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Share Preview Card */}
        <div className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-4 space-y-3">
          {keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {keywords.map((kw) => (
                <span
                  key={kw}
                  className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-semibold text-[#2E5A44]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          )}

          {exposeConcern && concern ? (
            <p className="text-[13px] font-medium text-[#1A1A1A] bg-white rounded-xl p-2.5 border border-gray-100">
              “{concern}”
            </p>
          ) : (
            <p className="text-[12px] text-[#6B7280] flex items-center gap-1.5">
              <Lock size={13} className="text-[#2E5A44]" />
              <span>개인정보 보호를 위해 고민 원문은 숨기고 추천 책만 공유돼요.</span>
            </p>
          )}

          <ul className="space-y-2 pt-1">
            {books.map((book) => (
              <li
                key={book.isbn}
                className="flex items-center gap-2.5 bg-white rounded-xl p-2 border border-gray-100"
              >
                <span className="w-6 h-6 rounded-md bg-[#111827] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  #{book.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-[#1A1A1A] truncate">
                    {book.title}
                  </p>
                  <p className="text-[11px] text-[#6B7280] truncate">{book.author}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Opt-in Toggle for Raw Concern */}
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 px-4 py-3 cursor-pointer hover:bg-[#F9FAFB] transition-colors">
          <div>
            <p className="text-[13px] font-bold text-[#1A1A1A]">내 고민 문구도 함께 공유하기</p>
            <p className="text-[11px] text-[#6B7280]">기본값은 비공개예요</p>
          </div>
          <input
            type="checkbox"
            checked={exposeConcern}
            onChange={(e) => setExposeConcern(e.target.checked)}
            className="h-4 w-4 accent-[#16A34A] rounded cursor-pointer"
          />
        </label>

        {/* Action Buttons */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 min-h-[48px] rounded-2xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#1A1A1A] font-bold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            {copied ? <Check size={16} className="text-[#16A34A]" /> : <Copy size={16} />}
            <span>{copied ? "복사 완료" : "링크 복사"}</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="flex-1 min-h-[48px] rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Share2 size={16} />
            <span>공유하기</span>
          </button>
        </div>
      </div>
    </div>
  );
}
