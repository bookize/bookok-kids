// FE ↔ bookok-api contract adapter (live mode only; mock mode keeps using FE models).
// Source of truth for the wire format: bookok-api `openapi.json` / docs/03-api-spec.md.

import type {
  AgeGroup,
  ClickEventPayload,
  FeedbackRequest,
  LibraryAvailabilityResponse,
  LibraryItem,
  RecommendationRequest,
  RecommendationResponse,
  RecommendedBookItem,
} from "./types";

/* ───────────────────────── Request ───────────────────────── */

/**
 * FE age option → Data4Library age code.
 * 어린이=초등(8, 유아 제외), 청소년=14 (BE support pending), 60대 이상=60.
 */
const AGE_CODE: Record<AgeGroup, string> = {
  child: "8",
  teen: "14",
  "20s": "20",
  "30s": "30",
  "40s": "40",
  "50s": "50",
  "60s_plus": "60",
};

/** FE category id → KDC main class (0~9). Several categories share one class. */
const CATEGORY_KDC: Record<string, string> = {
  novel: "8",
  essay: "8",
  humanities: "1",
  history: "9",
  society: "3",
  economy: "3",
  self_dev: "1",
  psychology: "1",
  science: "4",
  it: "5",
  art: "6",
  health: "5",
};

const MAX_KDC = 3;

export interface ApiRecommendationRequest {
  ageGroup: string;
  kdc: string[];
  pageRange: RecommendationRequest["pageRange"];
  concern: string;
}

export function toApiRecommendationRequest(req: RecommendationRequest): ApiRecommendationRequest {
  // BE rejects duplicate KDC codes, so de-duplicate while keeping the user's order.
  const kdc = Array.from(
    new Set(req.categories.map((id) => CATEGORY_KDC[id]).filter((c): c is string => Boolean(c)))
  ).slice(0, MAX_KDC);

  return {
    ageGroup: AGE_CODE[req.ageGroup],
    kdc,
    pageRange: req.pageRange,
    concern: req.concern.trim(),
    // `region` is intentionally not sent: BE only needs it for /libraries.
  };
}

/** BE field names → FE form field names (used for inline server-side errors). */
const FIELD_ALIAS: Record<string, string> = { kdc: "categories" };

export function toFormField(apiField?: string | null): string | undefined {
  if (!apiField) return undefined;
  return FIELD_ALIAS[apiField] ?? apiField;
}

/* ───────────────────────── Response ───────────────────────── */

interface ApiRecommendItem {
  isbn: string;
  title: string;
  author: string;
  coverUrl: string;
  pages: number | null;
  reason: string;
  reasonType: "llm" | "template";
  buyUrl: string;
}

interface ApiRecommendResponse {
  requestId: string;
  concernApplied: boolean;
  items: ApiRecommendItem[];
  // `relaxSuggestions` is ignored on purpose: fewer than 3 results are shown as-is.
}

export function fromApiRecommendationResponse(res: ApiRecommendResponse): RecommendationResponse {
  const recommendations: RecommendedBookItem[] = (res.items ?? []).slice(0, 3).map((it, i) => ({
    rank: (i + 1) as 1 | 2 | 3,
    isbn: it.isbn,
    title: it.title,
    author: it.author,
    coverUrl: it.coverUrl,
    pageCount: it.pages ?? undefined,
    reason: it.reason,
    reasonType: it.reasonType,
    buyUrl: it.buyUrl,
  }));

  return {
    requestId: res.requestId,
    concernApplied: res.concernApplied,
    recommendations,
  };
}

/* ───────────────────────── Engagement ───────────────────────── */

export function toApiFeedbackBody(payload: FeedbackRequest) {
  // `reasonChip` is not stored by BE, so it is not sent.
  return { requestId: payload.requestId, isbn: payload.isbn, vote: payload.feedback };
}

/**
 * Only the YES24 purchase link is collected (BE `target: "buy"`).
 * Library homepage / directions clicks and e-book clicks are not collected.
 */
export function toApiClickBody(payload: ClickEventPayload) {
  if (payload.target !== "yes24_addon" || !payload.requestId) return null;
  return { requestId: payload.requestId, isbn: payload.isbn, target: "buy" as const };
}

/* ───────────────────────── Libraries ───────────────────────── */

interface ApiLibraryItem {
  name: string;
  address: string;
  homepage: string | null;
  latitude: number | null;
  longitude: number | null;
  loanAvailable: boolean | null;
}

interface ApiLibrariesResponse {
  status: "ok" | "none" | "unavailable";
  baseDate: string;
  libraries: ApiLibraryItem[];
}

export function fromApiLibrariesResponse(
  res: ApiLibrariesResponse
): LibraryAvailabilityResponse {
  const libraries: LibraryItem[] = (res.libraries ?? []).map((it) => {
    const hasCoords =
      typeof it.latitude === "number" &&
      Number.isFinite(it.latitude) &&
      typeof it.longitude === "number" &&
      Number.isFinite(it.longitude);

    return {
      libName: it.name,
      address: it.address,
      homepage: it.homepage ?? undefined,
      // bookok-api excludes libraries where hasBook === false
      hasBook: true,
      loanAvailable: it.loanAvailable === true,
      unavailable: it.loanAvailable === null,
      fallbackCoords: hasCoords
        ? { lat: it.latitude as number, lng: it.longitude as number }
        : undefined,
    };
  });

  return {
    status: res.status,
    baseDate: res.baseDate,
    libraries,
  };
}
