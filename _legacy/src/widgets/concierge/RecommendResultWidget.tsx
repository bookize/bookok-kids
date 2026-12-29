"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  Eye,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { getMockScenarioResponse } from "@shared/api/mock";
import { isConciergeMockMode } from "@shared/api/recommendClient";
import {
  ConciergeApiError,
  type RecommendedBookItem,
  type RelaxSuggestion,
} from "@shared/api/types";
import FeedbackButtons from "@features/engagement/FeedbackButtons";
import { trackOutboundClick } from "@features/engagement/trackClick";
import NearbyLibraryMapModal from "@features/libraries/NearbyLibraryMapModal";
import {
  getAgeGroupLabel,
  getCategoryLabel,
  getPageRangeChipLabel,
} from "@features/recommend-form/constants";
import BookRecommendationCard from "@features/results/BookRecommendationCard";
import RelaxSuggestionsBar from "@features/results/RelaxSuggestionsBar";
import {
  ConcernNotAppliedBanner,
  CrisisSupportView,
  EmptyResultView,
  ErrorResultView,
  ResultLoadingView,
} from "@features/results/ResultStateViews";
import ShareResultSheet from "@features/results/ShareResultSheet";
import { useConcierge } from "./ConciergeContext";
import { trackEvent } from "@shared/lib/analytics";

type PreviewMode =
  | "auto"
  | "loading"
  | "ready"
  | "degraded"
  | "empty"
  | "error_429"
  | "error_503"
  | "crisis"
  | "shared";

const PREVIEW_BUTTONS: Array<{ id: PreviewMode; label: string }> = [
  { id: "auto", label: "실제 상태" },
  { id: "ready", label: "완료 Top 3" },
  { id: "loading", label: "로딩" },
  { id: "degraded", label: "고민미반영" },
  { id: "empty", label: "빈결과" },
  { id: "error_429", label: "429 제한" },
  { id: "error_503", label: "503 장애" },
  { id: "crisis", label: "위기안내" },
  { id: "shared", label: "공유뷰" },
];

export default function RecommendResultWidget() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const previewParam = (searchParams?.get("preview") as PreviewMode | null) || null;
  const [localPreview, setLocalPreview] = useState<PreviewMode>("auto");
  const [qaOpen, setQaOpen] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);

  const activePreview: PreviewMode = previewParam || localPreview;
  const isSharedFromQuery = searchParams?.get("shared") === "1";
  const isSharedView = isSharedFromQuery || activePreview === "shared";
  const showConcernOnShared = searchParams?.get("showConcern") === "1";
  const activeIsbn = searchParams?.get("isbn") || null;
  const activeMapTab =
    searchParams?.get("tab") === "bookstore" ? "bookstore" : "library";

  const {
    formState,
    regionSelection,
    lastResponse,
    isSubmitting,
    apiError,
    feedbackMap,
    setRegionSelection,
    setFeedbackLocked,
    retryLastRecommendation,
    applyRelaxSuggestion,
  } = useConcierge();

  const mockMode = isConciergeMockMode();

  // Compute effective display state (supports live state + direct-link mock fallback + QA previews)
  const effectiveState = useMemo(() => {
    if (activePreview === "loading") {
      return { loading: true, error: null, response: null };
    }
    if (activePreview === "error_429") {
      return {
        loading: false,
        error: new ConciergeApiError(
          429,
          "rate_limited",
          "요청이 많아 잠시 쉬고 있어요. 1분 뒤 다시 시도해 주세요."
        ),
        response: null,
      };
    }
    if (activePreview === "error_503") {
      return {
        loading: false,
        error: new ConciergeApiError(
          503,
          "upstream_unavailable",
          "도서 추천 서버와 연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요."
        ),
        response: null,
      };
    }
    if (
      activePreview === "ready" ||
      activePreview === "degraded" ||
      activePreview === "empty" ||
      activePreview === "crisis" ||
      activePreview === "shared"
    ) {
      const scenario = activePreview === "shared" ? "ready" : activePreview;
      return {
        loading: false,
        error: null,
        response: getMockScenarioResponse(
          scenario,
          formState.concern || "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요"
        ),
      };
    }

    // Auto mode: use live ConciergeContext state
    if (isSubmitting) {
      return { loading: true, error: null, response: null };
    }
    if (apiError) {
      return { loading: false, error: apiError, response: null };
    }
    if (lastResponse) {
      return { loading: false, error: null, response: lastResponse };
    }

    // Fallback when user lands directly on /recommend/result (e.g. refresh or shared link)
    if (mockMode || isSharedFromQuery) {
      return {
        loading: false,
        error: null,
        response: getMockScenarioResponse(
          "ready",
          formState.concern || "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요"
        ),
      };
    }

    return { loading: false, error: null, response: null };
  }, [
    activePreview,
    isSubmitting,
    apiError,
    lastResponse,
    mockMode,
    isSharedFromQuery,
    formState.concern,
  ]);

  const effectiveConcern =
    formState.concern || "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요";
  const effectiveCategories =
    formState.categories.length > 0 ? formState.categories : ["humanities", "self_dev"];

  const selectedBookForMap: RecommendedBookItem | null = useMemo(() => {
    if (!activeIsbn || !effectiveState.response) return null;
    return (
      effectiveState.response.recommendations.find((b) => b.isbn === activeIsbn) ||
      null
    );
  }, [activeIsbn, effectiveState.response]);

  const handleOpenMap = (book: RecommendedBookItem) => {
    trackEvent("concierge_library_map_open", { book_id: book.isbn });
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("isbn", book.isbn);
    params.set("tab", "library");
    router.replace(`/recommend/result/?${params.toString()}`, { scroll: false });
  };

  const handleCloseMap = () => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.delete("isbn");
    params.delete("tab");
    const qs = params.toString();
    router.replace(qs ? `/recommend/result/?${qs}` : "/recommend/result/", {
      scroll: false,
    });
  };

  const handleEditForm = () => {
    router.push("/recommend?edit=1");
  };

  const handleRetry = () => {
    if (activePreview !== "auto") {
      setLocalPreview("auto");
    }
    void retryLastRecommendation();
  };

  const handleApplyRelax = (suggestion: RelaxSuggestion) => {
    trackEvent("concierge_relax_apply", { source: "result_bar" });
    if (activePreview !== "auto") {
      setLocalPreview("auto");
    }
    void applyRelaxSuggestion(suggestion);
  };

  const handleSelectPreview = (mode: PreviewMode) => {
    setLocalPreview(mode);
    if (previewParam) {
      const params = new URLSearchParams(searchParams?.toString() || "");
      params.delete("preview");
      const qs = params.toString();
      router.replace(qs ? `/recommend/result/?${qs}` : "/recommend/result/", {
        scroll: false,
      });
    }
  };

  const response = effectiveState.response;
  const hasBooks = Boolean(response && response.recommendations.length > 0);
  const lastTrackedResultRef = useRef<string | null>(null);

  useEffect(() => {
    if (effectiveState.loading) return;
    if (activePreview !== "auto") return;

    let status: "ready" | "degraded" | "empty" | "crisis" | "error" | null = null;
    if (effectiveState.error) {
      status = "error";
    } else if (response) {
      if (response.crisisFlag) status = "crisis";
      else if (response.recommendations.length === 0) status = "empty";
      else if (!response.concernApplied) status = "degraded";
      else status = "ready";
    }
    if (!status) return;

    const dedupKey = `${response?.requestId || "none"}:${status}:${effectiveState.error?.code || ""}`;
    if (lastTrackedResultRef.current === dedupKey) return;
    lastTrackedResultRef.current = dedupKey;

    trackEvent("concierge_result_view", {
      status,
      book_count: response?.recommendations.length ?? 0,
      is_shared_view: isSharedView,
      ...(effectiveState.error?.code ? { error_code: effectiveState.error.code } : {}),
    });
  }, [effectiveState.loading, effectiveState.error, response, activePreview, isSharedView]);

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#FDFDFD] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 lg:py-10 space-y-6">
        {/* Shared Link Visitor Banner */}
        {isSharedView && (
          <div className="rounded-2xl border border-emerald-200 bg-[#ECFDF5]/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#2E5A44]">
              <Sparkles size={16} className="text-[#16A34A] shrink-0" />
              <span>공유받은 AI 북 컨시어지 추천 결과입니다.</span>
            </div>
            <Link
              href="/recommend"
              className="shrink-0 min-h-[38px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[13px] font-bold inline-flex items-center justify-center no-underline transition-colors"
            >
              나도 내 고민으로 책 추천받기 →
            </Link>
          </div>
        )}

        {/* Title Row (PC & Mobile) */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEditForm}
              aria-label="입력 화면으로 뒤로가기"
              className="lg:hidden w-8 h-8 -ml-1 rounded-full hover:bg-gray-100 flex items-center justify-center text-[#1A1A1A] cursor-pointer"
            >
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-[20px] sm:text-[26px] lg:text-[30px] font-black text-[#2E5A44] tracking-[-0.02em]">
              추천 결과
            </h1>
          </div>

          {/* Desktop Header Actions */}
          {!isSharedView && (
            <div className="hidden lg:flex items-center gap-2.5">
              {hasBooks && (
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="min-h-[44px] px-4 rounded-2xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#1A1A1A] font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Share2 size={15} />
                  <span>결과 공유하기</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleEditForm}
                className="min-h-[44px] px-5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[14px] inline-flex items-center gap-1.5 shadow-sm shadow-[#16A34A]/20 cursor-pointer transition-colors"
              >
                <SlidersHorizontal size={15} />
                <span>조건 수정 · 다시 추천</span>
              </button>
            </div>
          )}
        </div>

        {/* Summary Card: Respect privacy on shared links */}
        {(!isSharedView || showConcernOnShared || response?.analyzedIntent) && (
          <section className="bg-white rounded-[24px] lg:rounded-[28px] border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-3">
            {(!isSharedView || showConcernOnShared) ? (
              <>
                <p className="text-[12px] font-bold text-[#6B7280]">내 고민</p>
                <p className="text-[14px] sm:text-[15px] font-medium text-[#1A1A1A] leading-relaxed">
                  “{effectiveConcern}”
                </p>
              </>
            ) : (
              <>
                <p className="text-[12px] font-bold text-[#6B7280]">분석된 독서 키워드</p>
                <div className="flex flex-wrap gap-1.5">
                  {response?.analyzedIntent?.extractedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#16A34A]/30 text-[12px] font-bold text-[#2E5A44]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </>
            )}

            {!isSharedView && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="px-2.5 py-1 rounded-full bg-[#F9FAFB] border border-[#E5E7EB] text-[12px] font-medium text-[#374151]">
                  {getAgeGroupLabel(formState.ageGroup)}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#F9FAFB] border border-[#E5E7EB] text-[12px] font-medium text-[#374151]">
                  {getPageRangeChipLabel(formState.pageRange)}
                </span>
                {effectiveCategories.map((catId) => (
                  <span
                    key={catId}
                    className="px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#16A34A]/30 text-[12px] font-semibold text-[#15803D]"
                  >
                    {getCategoryLabel(catId)}
                  </span>
                ))}
                {regionSelection && (
                  <span className="px-2.5 py-1 rounded-full bg-[#F9FAFB] border border-[#E5E7EB] text-[12px] font-medium text-[#374151]">
                    {regionSelection.label}
                  </span>
                )}
              </div>
            )}

            {/* Mobile Condition Edit Button inside summary card (matches M-2) */}
            {!isSharedView && (
              <button
                type="button"
                onClick={handleEditForm}
                className="lg:hidden w-full min-h-[44px] mt-1 rounded-2xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#1A1A1A] font-bold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal size={15} />
                <span>조건 수정 · 다시 추천</span>
              </button>
            )}
          </section>
        )}

        {/* Main Result Area */}
        {effectiveState.loading ? (
          <ResultLoadingView />
        ) : effectiveState.error ? (
          <ErrorResultView
            error={effectiveState.error}
            onRetry={handleRetry}
            onEditForm={handleEditForm}
          />
        ) : !response ? (
          <EmptyResultView onApplyRelax={handleApplyRelax} onEditForm={handleEditForm} />
        ) : response.crisisFlag ? (
          <CrisisSupportView onEditForm={handleEditForm} />
        ) : response.recommendations.length === 0 ? (
          <EmptyResultView
            relaxSuggestions={response.relaxSuggestions}
            onApplyRelax={handleApplyRelax}
            onEditForm={handleEditForm}
          />
        ) : (
          <div className="space-y-5">
            {!response.concernApplied && (
              <ConcernNotAppliedBanner
                onRetry={handleRetry}
                isRetrying={isSubmitting}
              />
            )}

            {response.relaxSuggestions && response.relaxSuggestions.length > 0 && (
              <RelaxSuggestionsBar
                suggestions={response.relaxSuggestions}
                disabled={isSubmitting}
                onApply={handleApplyRelax}
              />
            )}

            {/* Top 3 Grid (PC 3-col / Mobile stacked) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch">
              {response.recommendations.map((book) => {
                const feedbackKey = `${response.requestId}:${book.isbn}`;
                return (
                  <BookRecommendationCard
                    key={book.isbn}
                    book={book}
                    isNearMatch={Boolean(response.isNearMatch)}
                    onOpenLibraryMap={handleOpenMap}
                    onOutboundClick={(target) => {
                      trackEvent("concierge_outbound_click", {
                        target,
                        book_id: book.isbn,
                        source: "card",
                      });
                      trackOutboundClick({
                        requestId: response.requestId,
                        isbn: book.isbn,
                        target,
                      });
                    }}
                    feedbackSlot={
                      !isSharedView ? (
                        <FeedbackButtons
                          requestId={response.requestId}
                          isbn={book.isbn}
                          lockedFeedback={feedbackMap[feedbackKey]}
                          onFeedbackLocked={(fb) =>
                            setFeedbackLocked(response.requestId, book.isbn, fb)
                          }
                        />
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Mandatory 3-Line Legal & System Disclosures */}
        <footer className="pt-2 space-y-1 text-[12px] text-[#6B7280] leading-relaxed">
          <p>AI가 생성한 추천 이유입니다.</p>
          <p>
            제휴 링크를 통해 구매 시 북콕이 수수료를 받을 수 있어요. 추천 순위는 수수료와 무관합니다.
          </p>
          <p>
            도서관 소장·대출 정보는 도서관 시스템 기준(어제 기준)이며 실제와 다를 수 있어요.
          </p>
        </footer>

        {/* Mobile Bottom Share & Retry Actions (matches M-2) */}
        {!isSharedView && hasBooks && (
          <div className="lg:hidden space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="w-full min-h-[48px] rounded-2xl border border-[#E5E7EB] bg-white text-[#1A1A1A] font-bold text-[15px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <Share2 size={16} />
              <span>결과 공유하기</span>
            </button>
            <button
              type="button"
              onClick={handleEditForm}
              className="w-full min-h-[48px] rounded-2xl bg-[#16A34A] text-white font-bold text-[15px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <RotateCcw size={16} />
              <span>다시 추천 받기</span>
            </button>
          </div>
        )}
      </div>

      {/* S4. Nearby Library & Bookstore Kakao Map Modal / Bottom Sheet */}
      <NearbyLibraryMapModal
        open={Boolean(selectedBookForMap)}
        book={selectedBookForMap}
        region={regionSelection}
        initialTab={activeMapTab}
        onChangeRegion={(next) => setRegionSelection(next)}
        onClose={handleCloseMap}
        onOutboundClick={(target, libName) => {
          if (!selectedBookForMap) return;
          trackEvent("concierge_outbound_click", {
            target,
            book_id: selectedBookForMap.isbn,
            source: "map_modal",
          });
          trackOutboundClick({
            requestId: response?.requestId,
            isbn: selectedBookForMap.isbn,
            target,
            libName,
          });
        }}
      />

      {/* Share Result Modal / Sheet */}
      {response && (
        <ShareResultSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          requestId={response.requestId}
          concern={effectiveConcern}
          books={response.recommendations}
          keywords={response.analyzedIntent?.extractedKeywords}
        />
      )}

      {/* Mock Mode QA State Switcher (allows verifying every state screen pre-backend) */}
      {mockMode && (
        <div className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)]">
          {qaOpen ? (
            <div className="rounded-2xl bg-[#111827]/95 backdrop-blur-md text-white p-3 shadow-xl border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                  <Eye size={12} />
                  화면 상태 미리보기 (Mock)
                </span>
                <button
                  type="button"
                  onClick={() => setQaOpen(false)}
                  className="text-[11px] text-gray-300 hover:text-white cursor-pointer"
                >
                  접기
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-w-[340px]">
                {PREVIEW_BUTTONS.map((btn) => {
                  const active = activePreview === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleSelectPreview(btn.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? "bg-[#16A34A] text-white"
                          : "bg-white/10 text-gray-200 hover:bg-white/20"
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setQaOpen(true)}
              className="px-3.5 py-2 rounded-full bg-[#111827]/90 text-white text-[11px] font-bold shadow-lg border border-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye size={13} className="text-emerald-400" />
              <span>상태 미리보기</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
