"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchRecommendations } from "@shared/api/recommendClient";
import type {
  ConciergeApiError,
  FeedbackValue,
  RecommendationRequest,
  RecommendationResponse,
  RegionSelection,
  RelaxSuggestion,
} from "@shared/api/types";

export interface ConciergeFormState {
  ageGroup: RecommendationRequest["ageGroup"];
  pageRange: RecommendationRequest["pageRange"];
  categories: string[];
  concern: string;
}

const DEFAULT_FORM_STATE: ConciergeFormState = {
  ageGroup: "30s",
  pageRange: "201-350",
  categories: [],
  concern: "",
};

interface ConciergeContextValue {
  formState: ConciergeFormState;
  regionSelection: RegionSelection | null;
  lastResponse: RecommendationResponse | null;
  isSubmitting: boolean;
  apiError: ConciergeApiError | null;
  feedbackMap: Record<string, FeedbackValue>;
  setRegionSelection: (region: RegionSelection | null) => void;
  setFeedbackLocked: (requestId: string, isbn: string, feedback: FeedbackValue) => void;
  submitRecommendation: (
    request: RecommendationRequest,
    region?: RegionSelection | null
  ) => Promise<RecommendationResponse | null>;
  retryLastRecommendation: () => Promise<RecommendationResponse | null>;
  applyRelaxSuggestion: (
    suggestion: RelaxSuggestion
  ) => Promise<RecommendationResponse | null>;
}

const ConciergeContext = createContext<ConciergeContextValue | null>(null);

export function ConciergeProvider({ children }: { children: ReactNode }) {
  // Memory-only state per Notion 12/01 privacy policy (never persisted to localStorage/cookies)
  const [formState, setFormState] = useState<ConciergeFormState>(DEFAULT_FORM_STATE);
  const [regionSelection, setRegionSelection] = useState<RegionSelection | null>(null);
  const [lastResponse, setLastResponse] = useState<RecommendationResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<ConciergeApiError | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, FeedbackValue>>({});

  const submitRecommendation = useCallback(
    async (request: RecommendationRequest, region?: RegionSelection | null) => {
      setFormState({
        ageGroup: request.ageGroup,
        pageRange: request.pageRange,
        categories: request.categories,
        concern: request.concern,
      });
      if (region !== undefined) {
        setRegionSelection(region);
      }
      setIsSubmitting(true);
      setApiError(null);

      try {
        const res = await fetchRecommendations(request);
        setLastResponse(res);
        return res;
      } catch (err) {
        setApiError(err as ConciergeApiError);
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const retryLastRecommendation = useCallback(async () => {
    const req: RecommendationRequest = {
      ageGroup: formState.ageGroup,
      pageRange: formState.pageRange,
      categories:
        formState.categories.length > 0 ? formState.categories : ["humanities"],
      concern:
        formState.concern.trim().length >= 10
          ? formState.concern
          : "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요",
      ...(regionSelection ? { region: regionSelection.subRegionCode } : {}),
    };
    return submitRecommendation(req, regionSelection);
  }, [formState, regionSelection, submitRecommendation]);

  const applyRelaxSuggestion = useCallback(
    async (suggestion: RelaxSuggestion) => {
      const nextRequest: RecommendationRequest = {
        ageGroup: suggestion.patch.ageGroup ?? formState.ageGroup,
        pageRange: suggestion.patch.pageRange ?? formState.pageRange,
        categories:
          suggestion.patch.categories ??
          (formState.categories.length > 0 ? formState.categories : ["humanities"]),
        concern:
          suggestion.patch.concern ??
          (formState.concern.trim().length >= 10
            ? formState.concern
            : "일잘러가 되고 싶은데 뻔한 자기계발서는 싫어요"),
        ...(regionSelection ? { region: regionSelection.subRegionCode } : {}),
      };
      return submitRecommendation(nextRequest, regionSelection);
    },
    [formState, regionSelection, submitRecommendation]
  );

  const setFeedbackLocked = useCallback(
    (requestId: string, isbn: string, feedback: FeedbackValue) => {
      setFeedbackMap((prev) => ({
        ...prev,
        [`${requestId}:${isbn}`]: feedback,
      }));
    },
    []
  );

  const value = useMemo<ConciergeContextValue>(
    () => ({
      formState,
      regionSelection,
      lastResponse,
      isSubmitting,
      apiError,
      feedbackMap,
      setRegionSelection,
      setFeedbackLocked,
      submitRecommendation,
      retryLastRecommendation,
      applyRelaxSuggestion,
    }),
    [
      formState,
      regionSelection,
      lastResponse,
      isSubmitting,
      apiError,
      feedbackMap,
      setFeedbackLocked,
      submitRecommendation,
      retryLastRecommendation,
      applyRelaxSuggestion,
    ]
  );

  return (
    <ConciergeContext.Provider value={value}>{children}</ConciergeContext.Provider>
  );
}

export function useConcierge(): ConciergeContextValue {
  const ctx = useContext(ConciergeContext);
  if (!ctx) {
    throw new Error("useConcierge must be used within ConciergeProvider");
  }
  return ctx;
}
