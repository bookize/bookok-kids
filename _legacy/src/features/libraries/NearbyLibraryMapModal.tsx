"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  ChevronDown,
  Clock,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import {
  isKakaoMapKeyConfigured,
  resolveRegionFromCoords,
} from "@shared/lib/kakaoMapLoader";
import type { RecommendedBookItem, RegionSelection } from "@shared/api/types";
import KakaoMapCanvas, { type BookstorePlaceItem } from "./KakaoMapCanvas";
import {
  useNearbyLibraries,
  type EnrichedLibraryItem,
  type LibraryLoanBadgeState,
} from "./useNearbyLibraries";

interface NearbyLibraryMapModalProps {
  open: boolean;
  book: RecommendedBookItem | null;
  region: RegionSelection | null;
  initialTab?: "library" | "bookstore";
  onChangeRegion: (next: RegionSelection) => void;
  onClose: () => void;
  onOutboundClick?: (
    target: "library_homepage" | "library_directions",
    libName: string
  ) => void;
}

const DEFAULT_CENTER = { lat: 37.5045, lng: 127.049 }; // Gangnam fallback center

const FALLBACK_BOOKSTORES: BookstorePlaceItem[] = [
  {
    id: "mock_bs_1",
    name: "교보문고 강남점",
    address: "서울특별시 서초구 강남대로 465",
    phone: "1544-1900",
    placeUrl: "https://map.kakao.com/link/search/교보문고%20강남점",
    distanceMeters: 620,
    coords: { lat: 37.5038, lng: 127.0241 },
  },
  {
    id: "mock_bs_2",
    name: "영풍문고 코엑스몰점",
    address: "서울특별시 강남구 영동대로 513",
    phone: "02-6002-7200",
    placeUrl: "https://map.kakao.com/link/search/영풍문고%20코엑스몰점",
    distanceMeters: 1450,
    coords: { lat: 37.5117, lng: 127.0593 },
  },
  {
    id: "mock_bs_3",
    name: "알라딘 중고서점 강남점",
    address: "서울특별시 강남구 강남대로 396",
    phone: "1544-2514",
    placeUrl: "https://map.kakao.com/link/search/알라딘%20중고서점%20강남점",
    distanceMeters: 980,
    coords: { lat: 37.4981, lng: 127.0282 },
  },
];

const BADGE_META: Record<
  LibraryLoanBadgeState,
  { label: string; badgeClass: string; dotClass: string }
> = {
  available: {
    label: "대출 가능",
    badgeClass: "bg-[#D1FAE5] text-[#059669] border border-[#059669]/20",
    dotClass: "bg-[#059669]",
  },
  unavailable: {
    label: "대출 중",
    badgeClass: "bg-[#FFEDD5] text-[#EA580C] border border-[#EA580C]/20",
    dotClass: "bg-[#EA580C]",
  },
  none: {
    label: "미소장",
    badgeClass: "bg-[#F3F4F6] text-[#6B7280] border border-gray-200",
    dotClass: "bg-[#9CA3AF]",
  },
  unknown: {
    label: "확인 불가 · 홈페이지 확인",
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
    dotClass: "bg-amber-500",
  },
};

function formatDistance(meters: number | null | undefined): string | null {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return null;
  if (meters < 1000) return `${meters}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export default function NearbyLibraryMapModal({
  open,
  book,
  region,
  initialTab = "library",
  onChangeRegion,
  onClose,
  onOutboundClick,
}: NearbyLibraryMapModalProps) {
  const [activeTab, setActiveTab] = useState<"library" | "bookstore">(initialTab);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [draftSido, setDraftSido] = useState(region?.regionCode || "11");
  const [bookstores, setBookstores] = useState<BookstorePlaceItem[]>([]);
  const [bookstoreLoading, setBookstoreLoading] = useState(false);
  const [mapSdkError, setMapSdkError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (region?.regionCode) {
      setDraftSido(region.regionCode);
    }
  }, [region?.regionCode]);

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

  const { status, baseDate, libraries, loading, reload } = useNearbyLibraries(
    open && book ? book.isbn : null,
    region
  );

  const visibleLibraries = useMemo(() => {
    if (!onlyOwned) return libraries;
    return libraries.filter((l) => l.loanBadgeState !== "none");
  }, [libraries, onlyOwned]);

  const displayedBookstores = useMemo(() => {
    if ((!isKakaoMapKeyConfigured() || Boolean(mapSdkError)) && bookstores.length === 0) {
      return FALLBACK_BOOKSTORES;
    }
    return bookstores;
  }, [bookstores, mapSdkError]);

  const centerCoords = useMemo(() => {
    if (region?.coords) return region.coords;
    const firstWithCoords = libraries.find((l) => l.coords)?.coords;
    return firstWithCoords || DEFAULT_CENTER;
  }, [region?.coords, libraries]);

  const handleBookstoresLoaded = useCallback((items: BookstorePlaceItem[]) => {
    setBookstores(items);
  }, []);

  const handleLocateMe = () => {
    if (isLocating) return;
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast.info("현재 브라우저에서 위치 기능을 지원하지 않아요. 시·도/시·군·구를 선택해 주세요.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        if (!isKakaoMapKeyConfigured()) {
          onChangeRegion({
            regionCode: "11",
            subRegionCode: "11230",
            label: "서울 강남구 (현위치)",
            coords,
          });
          setIsLocating(false);
          return;
        }
        try {
          const resolved = await resolveRegionFromCoords(coords.lat, coords.lng);
          if (resolved) {
            onChangeRegion({ ...resolved, coords });
            toast.success(`${resolved.label} 기준으로 조회해요.`);
          } else {
            toast.info("지역을 자동 판별하지 못했어요. 드롭다운에서 동네를 선택해 주세요.");
          }
        } catch {
          toast.info("동네 자동 변환에 실패했어요. 드롭다운에서 선택해 주세요.");
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        toast.info("위치 권한이 거부되었어요. 시·도/시·군·구를 선택해 주세요.");
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const handleSelectSido = (code: string) => {
    setDraftSido(code);
    const firstSub = SUB_REGIONS[code]?.[0];
    const sido = REGIONS.find((r) => r.code === code);
    if (!firstSub || !sido) return;
    const shortSido = sido.name
      .replace("특별시", "")
      .replace("광역시", "")
      .replace("특별자치시", "")
      .replace("특별자치도", "")
      .replace("도", "");
    onChangeRegion({
      regionCode: code,
      subRegionCode: firstSub.code,
      label: `${shortSido} ${firstSub.name}`.trim(),
    });
  };

  const handleSelectSubRegion = (subCode: string) => {
    const sido = REGIONS.find((r) => r.code === draftSido);
    const sub = SUB_REGIONS[draftSido]?.find((s) => s.code === subCode);
    if (!sido || !sub) return;
    const shortSido = sido.name
      .replace("특별시", "")
      .replace("광역시", "")
      .replace("특별자치시", "")
      .replace("특별자치도", "")
      .replace("도", "");
    onChangeRegion({
      regionCode: draftSido,
      subRegionCode: sub.code,
      label: `${shortSido} ${sub.name}`.trim(),
    });
  };

  if (!open || !book) return null;

  const subList = SUB_REGIONS[draftSido] || [];

  const getDirectionsUrl = (lib: EnrichedLibraryItem) => {
    if (lib.coords) {
      return `https://map.kakao.com/link/to/${encodeURIComponent(lib.libName)},${lib.coords.lat},${lib.coords.lng}`;
    }
    return `https://map.kakao.com/link/search/${encodeURIComponent(lib.libName)}`;
  };

  return (
    <div className="fixed inset-0 z-100 flex items-end lg:items-center justify-center lg:p-6">
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${book.title} 주변 도서관 및 서점 확인`}
        className="relative w-full h-[92dvh] lg:h-[690px] lg:max-w-5xl bg-white rounded-t-[32px] lg:rounded-[32px] border border-gray-100 shadow-2xl overflow-hidden flex flex-col lg:flex-row animate-in slide-in-from-bottom lg:zoom-in-95 duration-200"
      >
        {/* Mobile Header & Drag Handle */}
        <div className="lg:hidden px-5 pt-2.5 pb-3 border-b border-gray-100 shrink-0 space-y-2.5">
          <div className="mx-auto h-1 w-10 rounded-full bg-gray-200" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#2E5A44]">내 주변 도서관·서점</p>
              <h2 className="text-[15px] font-bold text-[#1A1A1A] truncate">
                {book.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-9 h-9 rounded-full bg-[#F9FAFB] text-[#6B7280] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Left / Top: Kakao Map Canvas */}
        <div className="h-[220px] lg:h-full lg:w-[54%] shrink-0 border-b lg:border-b-0 lg:border-r border-gray-100 relative">
          <KakaoMapCanvas
            activeTab={activeTab}
            centerCoords={centerCoords}
            libraries={visibleLibraries}
            bookstores={displayedBookstores}
            selectedId={selectedId}
            onSelectMarker={setSelectedId}
            onBookstoresLoaded={handleBookstoresLoaded}
            onBookstoreLoadingChange={setBookstoreLoading}
            onSdkError={setMapSdkError}
          />
          {region && (
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              className="hidden lg:inline-flex absolute top-4 right-4 z-10 items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 backdrop-blur-sm border border-gray-200 shadow-md text-[12px] font-bold text-[#1A1A1A] hover:bg-white cursor-pointer"
            >
              {isLocating ? (
                <Loader2 size={14} className="animate-spin text-[#16A34A]" />
              ) : (
                <LocateFixed size={14} className="text-[#16A34A]" />
              )}
              <span>내 위치 재탐색</span>
            </button>
          )}
        </div>

        {/* Right / Bottom: Controls & Scrollable List */}
        <div className="flex-1 flex flex-col min-h-0 bg-white">
          {/* Desktop Book Header */}
          <div className="hidden lg:flex items-center justify-between gap-3 px-6 py-4 border-b border-gray-100 shrink-0">
            <div className="min-w-0">
              <span className="inline-block px-2 py-0.5 rounded bg-[#ECFDF5] text-[#2E5A44] text-[10px] font-bold mb-1">
                실시간 소장·위치 확인
              </span>
              <h2 className="text-[16px] font-bold text-[#1A1A1A] truncate">
                {book.title}
              </h2>
              <p className="text-[12px] text-[#6B7280] truncate">{book.author}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-9 h-9 rounded-full bg-[#F9FAFB] hover:bg-gray-100 text-[#6B7280] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Segment Tabs + Location Bar */}
          <div className="px-4 sm:px-6 pt-3 pb-3 border-b border-gray-100 space-y-3 shrink-0 bg-[#FDFDFD]">
            {/* Segment Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F3F4F6]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("library");
                  setSelectedId(null);
                }}
                className={`min-h-[38px] rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === "library"
                    ? "bg-white text-[#2E5A44] shadow-sm"
                    : "text-[#6B7280] hover:text-[#1A1A1A]"
                }`}
              >
                <Building2 size={15} />
                <span>
                  공공도서관 {region ? `(${visibleLibraries.length})` : ""}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("bookstore");
                  setSelectedId(null);
                }}
                className={`min-h-[38px] rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === "bookstore"
                    ? "bg-white text-[#2E5A44] shadow-sm"
                    : "text-[#6B7280] hover:text-[#1A1A1A]"
                }`}
              >
                <Store size={15} />
                <span>주변 서점 ({displayedBookstores.length})</span>
              </button>
            </div>

            {/* Region Selector Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={isLocating}
                className="min-h-[36px] px-3 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[12px] font-bold text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {isLocating ? (
                  <Loader2 size={13} className="animate-spin text-[#16A34A]" />
                ) : (
                  <LocateFixed size={13} className="text-[#16A34A]" />
                )}
                <span>현위치</span>
              </button>

              <div className="relative flex-1 min-w-[100px]">
                <select
                  aria-label="시·도"
                  value={region?.regionCode ?? draftSido}
                  onChange={(e) => handleSelectSido(e.target.value)}
                  className="w-full min-h-[36px] appearance-none rounded-xl border border-[#E5E7EB] bg-white px-2.5 pr-7 text-[12px] font-medium text-[#1A1A1A] cursor-pointer"
                >
                  {REGIONS.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280]"
                />
              </div>

              <div className="relative flex-1 min-w-[100px]">
                <select
                  aria-label="시·군·구"
                  value={region?.subRegionCode ?? ""}
                  onChange={(e) => handleSelectSubRegion(e.target.value)}
                  className="w-full min-h-[36px] appearance-none rounded-xl border border-[#E5E7EB] bg-white px-2.5 pr-7 text-[12px] font-medium text-[#1A1A1A] cursor-pointer"
                >
                  <option value="">시·군·구 선택</option>
                  {subList.map((sr) => (
                    <option key={sr.code} value={sr.code}>
                      {sr.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280]"
                />
              </div>
            </div>

            {/* Filter & Reference Timestamp Row */}
            {activeTab === "library" && region && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#6B7280]">
                  {baseDate ? `${baseDate} (어제 기준) · 실제와 다를 수 있음` : "도서관 시스템 기준"}
                </span>
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#2E5A44] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyOwned}
                    onChange={(e) => setOnlyOwned(e.target.checked)}
                    className="accent-[#16A34A] rounded cursor-pointer"
                  />
                  <span>소장 도서관만 보기</span>
                </label>
              </div>
            )}
          </div>

          {/* Scrollable List Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] space-y-3">
            {activeTab === "library" ? (
              !region ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-[#F9FAFB] p-6 text-center space-y-3">
                  <MapPin size={24} className="mx-auto text-[#2E5A44]" />
                  <div className="space-y-1">
                    <p className="text-[14px] font-bold text-[#1A1A1A]">
                      내 주변 도서관 확인을 위해 동네를 선택해 주세요
                    </p>
                    <p className="text-[12px] text-[#6B7280] leading-relaxed">
                      입력한 동네 정보는 기기나 서버에 저장되지 않고 이번 추천 화면에서만 사용돼요.
                    </p>
                  </div>
                  <div className="flex justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleLocateMe}
                      className="min-h-[40px] px-4 rounded-xl bg-[#16A34A] text-white text-[13px] font-bold cursor-pointer"
                    >
                      현재 위치로 찾기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftSido("11");
                        onChangeRegion({
                          regionCode: "11",
                          subRegionCode: "11230",
                          label: "서울 강남구",
                        });
                      }}
                      className="min-h-[40px] px-4 rounded-xl border border-gray-200 bg-white text-[13px] font-bold text-[#1A1A1A] cursor-pointer"
                    >
                      강남구로 먼저 보기
                    </button>
                  </div>
                </div>
              ) : loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-24 rounded-2xl bg-[#F9FAFB] border border-gray-100 animate-pulse"
                    />
                  ))}
                </div>
              ) : status === "unavailable" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-center space-y-2.5">
                  <p className="text-[14px] font-bold text-amber-900">
                    도서관 소장 정보를 일시적으로 확인할 수 없어요
                  </p>
                  <p className="text-[12px] text-amber-800/90 leading-relaxed">
                    도서관정보나루 응답이 지연되고 있습니다. 잠시 후 다시 시도하거나 각 도서관 홈페이지에서 직접 확인해 주세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => void reload()}
                    className="min-h-[38px] px-4 rounded-xl bg-white border border-amber-300 text-[12px] font-bold text-amber-900 cursor-pointer"
                  >
                    다시 조회하기
                  </button>
                </div>
              ) : status === "none" || visibleLibraries.length === 0 ? (
                <div className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-6 text-center space-y-2">
                  <p className="text-[14px] font-bold text-[#1A1A1A]">
                    {onlyOwned
                      ? "이 지역 공공도서관 중 소장 중인 곳이 없어요"
                      : "조회된 공공도서관이 없어요"}
                  </p>
                  <p className="text-[12px] text-[#6B7280]">
                    {onlyOwned
                      ? "소장 도서관 필터를 해제하거나 [주변 서점] 탭을 확인해 보세요."
                      : "다른 시·군·구를 선택하거나 [주변 서점] 탭을 이용해 보세요."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {visibleLibraries.map((lib) => {
                    const key = lib.libCode || lib.libName;
                    const isSelected = selectedId === key;
                    const meta = BADGE_META[lib.loanBadgeState];
                    const distText = formatDistance(lib.distanceMeters);

                    return (
                      <li key={key}>
                        <div
                          onClick={() => setSelectedId(key)}
                          className={`rounded-2xl border p-3.5 transition-all cursor-pointer space-y-2.5 ${
                            isSelected
                              ? "border-[#16A34A] bg-[#ECFDF5]/40 shadow-sm"
                              : "border-gray-100 bg-white hover:border-gray-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-[14px] font-bold text-[#1A1A1A] truncate">
                                  {lib.libName}
                                </h3>
                                {distText && (
                                  <span className="shrink-0 text-[11px] font-semibold text-[#2E5A44]">
                                    {distText}
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-[#6B7280] mt-0.5 line-clamp-1">
                                {lib.address}
                              </p>
                            </div>

                            <span
                              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                              {meta.label}
                            </span>
                          </div>

                          {(lib.operatingTime || lib.tel) && (
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#6B7280]">
                              {lib.operatingTime && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={11} />
                                  {lib.operatingTime}
                                </span>
                              )}
                              {lib.tel && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone size={11} />
                                  {lib.tel}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex gap-2 pt-0.5">
                            {lib.safeHomepageUrl && (
                              <a
                                href={lib.safeHomepageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOutboundClick?.("library_homepage", lib.libName);
                                }}
                                className="flex-1 min-h-[34px] px-3 rounded-xl border border-gray-200 bg-white hover:bg-[#F9FAFB] text-[12px] font-bold text-[#1A1A1A] inline-flex items-center justify-center gap-1 no-underline"
                              >
                                <span>홈페이지</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                            <a
                              href={getDirectionsUrl(lib)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOutboundClick?.("library_directions", lib.libName);
                              }}
                              className="flex-1 min-h-[34px] px-3 rounded-xl bg-[#ECFDF5] hover:bg-[#DCFCE7] text-[12px] font-bold text-[#2E5A44] inline-flex items-center justify-center gap-1 no-underline"
                            >
                              <Navigation size={11} />
                              <span>길찾기</span>
                            </a>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              /* Bookstore Tab */
              <div className="space-y-3">
                <div className="rounded-xl bg-[#F9FAFB] border border-gray-100 px-3 py-2.5 text-[11px] text-[#6B7280] leading-relaxed">
                  반경 5km 내 오프라인 서점 위치·길찾기 정보입니다. 매장별 실시간 재고는 각 서점 온라인몰에서 확인해 주세요.
                </div>

                {bookstoreLoading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-20 rounded-2xl bg-[#F9FAFB] border border-gray-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : displayedBookstores.length === 0 ? (
                  <div className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-6 text-center text-[13px] text-[#6B7280]">
                    반경 5km 내에서 찾은 오프라인 서점이 없어요.
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {displayedBookstores.map((store) => {
                      const isSelected = selectedId === store.id;
                      const distText = formatDistance(store.distanceMeters ?? null);

                      return (
                        <li key={store.id}>
                          <div
                            onClick={() => setSelectedId(store.id)}
                            className={`rounded-2xl border p-3.5 transition-all cursor-pointer space-y-2 ${
                              isSelected
                                ? "border-blue-500 bg-blue-50/30 shadow-sm"
                                : "border-gray-100 bg-white hover:border-gray-200"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-[14px] font-bold text-[#1A1A1A] truncate">
                                  {store.name}
                                </h3>
                                <p className="text-[12px] text-[#6B7280] mt-0.5 line-clamp-1">
                                  {store.address}
                                </p>
                              </div>
                              {distText && (
                                <span className="shrink-0 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">
                                  {distText}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] text-[#6B7280]">
                                {store.phone || "전화번호 정보 없음"}
                              </span>
                              <a
                                href={store.placeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="min-h-[32px] px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[12px] font-bold inline-flex items-center gap-1 no-underline"
                              >
                                <span>카카오맵 보기</span>
                                <ExternalLink size={11} />
                              </a>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
