// API client for Book,ok Adult Book Concierge (/recommend)
// Calls FastAPI backend via Next.js same-origin /api/* rewrites,
// or uses mock responses when NEXT_PUBLIC_API_MOCK !== 'false'.

import { apiUrl } from "@shared/lib/api";
import {
  fromApiLibrariesResponse,
  fromApiRecommendationResponse,
  toApiFeedbackBody,
  toApiRecommendationRequest,
  toFormField,
} from "./adapter";
import { getMockLibraries, getMockRecommendations } from "./mock";
import {
  ConciergeApiError,
  type FeedbackRequest,
  type LibraryAvailabilityResponse,
  type RecommendationRequest,
  type RecommendationResponse,
} from "./types";

// First request of the day can be slow (Data4Library up to ~13s uncached + YES24 + LLM).
const DEFAULT_TIMEOUT_MS = 45000;

export function isConciergeMockMode(): boolean {
  return process.env.NEXT_PUBLIC_API_MOCK !== "false";
}

async function parseErrorResponse(res: Response): Promise<ConciergeApiError> {
  let body: { code?: string; message?: string; field?: string; detail?: string } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    // Ignore non-JSON error body
  }

  const msg = body.message || body.detail;

  if (res.status === 400 || res.status === 422) {
    return new ConciergeApiError(
      res.status,
      "invalid_input",
      msg || "입력한 조건을 다시 확인해 주세요.",
      toFormField(body.field)
    );
  }
  if (res.status === 429) {
    return new ConciergeApiError(
      429,
      "rate_limited",
      msg || "요청이 많아 잠시 쉬고 있어요. 잠시 후 다시 시도해 주세요."
    );
  }
  if (res.status === 409) {
    return new ConciergeApiError(409, "already_submitted", msg || "이미 피드백을 남기셨어요.");
  }
  if (res.status === 404) {
    return new ConciergeApiError(404, "not_found", msg || "요청 대상을 찾을 수 없어요.");
  }
  return new ConciergeApiError(
    res.status || 503,
    "upstream_unavailable",
    msg || "도서 추천 서버와 연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요."
  );
}

/**
 * S2. Request book recommendations (POST /api/recommendations)
 */
export async function fetchRecommendations(
  payload: RecommendationRequest,
  externalSignal?: AbortSignal
): Promise<RecommendationResponse> {
  if (isConciergeMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 850));
    return getMockRecommendations(payload);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  const onAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onAbort, { once: true });

  try {
    const res = await fetch(apiUrl("/api/recommendations"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toApiRecommendationRequest(payload)),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    return fromApiRecommendationResponse(await res.json());
  } catch (err) {
    if (err instanceof ConciergeApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ConciergeApiError(
        408,
        "timeout",
        "추천 응답이 평소보다 오래 걸리고 있어요. 다시 시도해 주세요."
      );
    }
    throw new ConciergeApiError(
      503,
      "network",
      "네트워크 연결이 불안정해요. 잠시 후 다시 시도해 주세요."
    );
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

/**
 * S4. Fetch library holdings & loan availability (GET /api/books/{isbn}/libraries?region=)
 */
export async function fetchBookLibraries(
  isbn: string,
  regionCode: string
): Promise<LibraryAvailabilityResponse> {
  if (isConciergeMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return getMockLibraries(isbn, regionCode);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const params = new URLSearchParams({ region: regionCode });
    const res = await fetch(
      apiUrl(`/api/books/${encodeURIComponent(isbn)}/libraries?${params.toString()}`),
      { signal: controller.signal }
    );

    if (!res.ok) {
      return {
        status: "unavailable",
        baseDate: new Date().toISOString().slice(0, 10),
        libraries: [],
      };
    }

    return fromApiLibrariesResponse(await res.json());
  } catch {
    return {
      status: "unavailable",
      baseDate: new Date().toISOString().slice(0, 10),
      libraries: [],
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * S5. Submit per-book recommendation feedback (POST /api/feedback)
 * Returns 'submitted' on 200/204, 'already_submitted' on 409, or 'ignored' on 404.
 */
export async function submitFeedback(
  payload: FeedbackRequest
): Promise<"submitted" | "already_submitted" | "ignored"> {
  if (isConciergeMockMode()) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    return "submitted";
  }

  // BE stores one vote per book and no dislike reason, so the follow-up chip is not sent.
  if (payload.reasonChip) return "ignored";

  try {
    const res = await fetch(apiUrl("/api/feedback"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toApiFeedbackBody(payload)),
    });

    if (res.status === 204 || res.ok) return "submitted";
    if (res.status === 409) return "already_submitted";
    if (res.status === 404) return "ignored";
    throw await parseErrorResponse(res);
  } catch (err) {
    if (err instanceof ConciergeApiError && err.code === "already_submitted") {
      return "already_submitted";
    }
    throw err;
  }
}
