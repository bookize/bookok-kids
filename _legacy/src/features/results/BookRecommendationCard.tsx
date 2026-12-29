"use client";

import { useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, ChevronUp, ExternalLink, MapPin, Sparkles, Star } from "lucide-react";
import type { RecommendedBookItem } from "@shared/api/types";
import { trackEvent } from "@shared/lib/analytics";

interface BookRecommendationCardProps {
  book: RecommendedBookItem;
  isNearMatch?: boolean;
  feedbackSlot?: ReactNode;
  onOpenLibraryMap: (book: RecommendedBookItem) => void;
  onOutboundClick?: (target: "yes24_addon" | "yes24_ebook") => void;
}

/**
 * Highlights quoted TOC chapter fragments like 「2장. ...」 inside AI reason text.
 */
function renderHighlightedReason(reason: string) {
  const parts = reason.split(/(「[^」]+」)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("「") && part.endsWith("」")) {
      return (
        <span key={idx} className="font-bold text-[#2E5A44]">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function CoverThumbnail({
  src,
  alt,
  sideCoverUrl,
  sizeClass,
}: {
  src: string;
  alt: string;
  sideCoverUrl?: string;
  sizeClass: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`group/cover relative overflow-hidden rounded-xl bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB] border border-gray-100 shadow-sm shrink-0 ${sizeClass}`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover/cover:scale-[1.03]"
          loading="lazy"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-[#2E5A44]/10 via-[#ECFDF5] to-[#F9FAFB]">
          <BookOpen size={20} className="text-[#2E5A44]/60 mb-1.5" />
          <span className="text-[11px] font-bold text-[#2E5A44] line-clamp-3 leading-snug">
            {alt}
          </span>
        </div>
      )}

      {sideCoverUrl && !failed && (
        <div
          className="hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-3 opacity-0 group-hover/cover:opacity-100 transition-opacity duration-300 bg-cover bg-center border-r border-black/10"
          style={{ backgroundImage: `url(${sideCoverUrl})` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export default function BookRecommendationCard({
  book,
  isNearMatch = false,
  feedbackSlot,
  onOpenLibraryMap,
  onOutboundClick,
}: BookRecommendationCardProps) {
  const [tocOpen, setTocOpen] = useState(false);

  const tocLines = (book.tableOfContents || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const citedLower = (book.citedChapter || "").trim().toLowerCase();

  return (
    <article className="bg-white rounded-[28px] lg:rounded-[32px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-4 sm:p-5 lg:p-6 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
      <div className="space-y-4">
        {/* Top Book Meta: Mobile horizontal vs Desktop centered */}
        <div className="flex flex-row lg:flex-col items-start lg:items-center gap-3.5 lg:gap-3">
          <CoverThumbnail
            src={book.coverUrl}
            alt={book.title}
            sideCoverUrl={book.sideCoverUrl}
            sizeClass="w-[92px] h-[128px] lg:w-[144px] lg:h-[202px]"
          />

          <div className="min-w-0 flex-1 lg:w-full flex flex-col items-start lg:items-center lg:text-center gap-1.5">
            {/* Rank & Match Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#111827] text-white text-[11px] font-bold">
                #{book.rank}
              </span>
              {isNearMatch && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                  근접 추천
                </span>
              )}
            </div>

            <h3 className="text-[16px] lg:text-[17px] font-bold text-[#1A1A1A] leading-snug line-clamp-2 tracking-[-0.02em]">
              {book.title}
            </h3>

            <p className="text-[12px] text-[#6B7280] truncate w-full">
              {book.author}
              {book.publisher ? ` · ${book.publisher}` : ""}
            </p>

            {(typeof book.rating === "number" || typeof book.pageCount === "number") && (
              <div className="flex items-center gap-1.5 text-[12px] text-[#6B7280] font-medium">
                {typeof book.rating === "number" && (
                  <span className="inline-flex items-center gap-1">
                    <Star size={12} className="fill-[#FACC15] text-[#FACC15]" />
                    <span className="text-[#1A1A1A] font-semibold">
                      {book.rating.toFixed(1)}
                    </span>
                  </span>
                )}
                {typeof book.rating === "number" && typeof book.pageCount === "number" && (
                  <span aria-hidden="true">·</span>
                )}
                {typeof book.pageCount === "number" && <span>{book.pageCount}쪽</span>}
              </div>
            )}

            {book.purposeTag && (
              <span className="mt-0.5 inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9FAFB] border border-[#E5E7EB] text-[11px] font-medium text-[#374151]">
                {book.purposeTag}
              </span>
            )}
          </div>
        </div>

        {/* AI Recommendation Reason Box */}
        <div
          className={`rounded-2xl p-3.5 space-y-1.5 border ${
            book.reasonType === "template"
              ? "bg-amber-50/50 border-amber-200/70"
              : "bg-emerald-50/50 border-emerald-100"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Sparkles
              size={12}
              className={
                book.reasonType === "template" ? "text-amber-600" : "text-[#2E5A44]"
              }
            />
            <span
              className={`text-[11px] font-bold ${
                book.reasonType === "template" ? "text-amber-800" : "text-[#2E5A44]"
              }`}
            >
              {book.reasonType === "template"
                ? "도서 소개 기반 요약 안내"
                : "AI가 생성한 추천 이유"}
            </span>
          </div>

          {book.headline && (
            <p className="text-[13px] font-bold text-[#1A1A1A] leading-snug">
              {book.headline}
            </p>
          )}

          <p className="text-[13px] text-[#374151] leading-relaxed">
            {renderHighlightedReason(book.reason)}
          </p>
        </div>

        {/* TOC Preview Accordion */}
        <div className="border-t border-b border-gray-100 py-1">
          <button
            type="button"
            aria-expanded={tocOpen}
            onClick={() => {
              if (!tocOpen) {
                trackEvent("concierge_toc_toggle", { book_id: book.isbn });
              }
              setTocOpen((prev) => !prev);
            }}
            className="w-full min-h-[38px] px-1 flex items-center justify-between text-[13px] font-bold text-[#1A1A1A] hover:text-[#2E5A44] transition-colors cursor-pointer"
          >
            <span>목차 미리보기</span>
            {tocOpen ? (
              <ChevronUp size={16} className="text-[#6B7280]" />
            ) : (
              <ChevronDown size={16} className="text-[#6B7280]" />
            )}
          </button>

          {tocOpen && (
            <div className="px-1 pb-3 pt-1 animate-in fade-in duration-200">
              {tocLines.length > 0 ? (
                <ul className="space-y-1.5 text-[12px] text-[#4B5563]">
                  {tocLines.map((line, i) => {
                    const isCited =
                      Boolean(citedLower) &&
                      (line.toLowerCase().includes(citedLower) ||
                        citedLower.includes(line.toLowerCase()));
                    return (
                      <li
                        key={i}
                        className={`rounded-lg px-2.5 py-1.5 leading-snug flex items-start justify-between gap-2 ${
                          isCited
                            ? "bg-[#ECFDF5] text-[#2E5A44] font-bold border border-[#16A34A]/30"
                            : "bg-[#F9FAFB]"
                        }`}
                      >
                        <span>{line}</span>
                        {isCited && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#16A34A] text-white text-[10px] font-bold">
                            추천 근거
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[12px] text-[#9CA3AF] py-1">
                  제공된 목차 정보가 없어요.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Feedback + Actions */}
      <div className="space-y-3 pt-1">
        {feedbackSlot}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenLibraryMap(book)}
            className="w-full min-h-[46px] px-4 rounded-2xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] hover:border-gray-300 text-[#1A1A1A] font-bold text-[14px] flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
          >
            <MapPin size={16} className="text-[#2E5A44]" />
            <span>내 주변 도서관·서점 확인</span>
          </button>

          <a
            href={book.buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOutboundClick?.("yes24_addon")}
            className="w-full min-h-[46px] px-4 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[14px] flex items-center justify-center gap-1.5 shadow-sm shadow-[#16A34A]/20 transition-all active:scale-[0.99] no-underline"
          >
            <span>YES24에서 자세히 보기</span>
            <ExternalLink size={14} />
          </a>

          <div
            className={`pt-0.5 items-center justify-center ${
              book.ebookUrl ? "flex min-h-[24px]" : "hidden lg:flex lg:min-h-[24px]"
            }`}
          >
            {book.ebookUrl && (
              <a
                href={book.ebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOutboundClick?.("yes24_ebook")}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#6B7280] hover:text-[#2E5A44] underline underline-offset-2"
              >
                <span>eBook 바로보기</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
