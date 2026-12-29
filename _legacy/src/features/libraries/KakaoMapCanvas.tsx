"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, MapPin } from "lucide-react";
import {
  isKakaoMapKeyConfigured,
  KakaoSdkError,
  loadKakaoMapSdk,
  type KakaoCustomOverlay,
  type KakaoMapInstance,
  type KakaoMapsNamespace,
  type KakaoPlaceResult,
} from "@shared/lib/kakaoMapLoader";
import type { EnrichedLibraryItem } from "./useNearbyLibraries";

export interface BookstorePlaceItem {
  id: string;
  name: string;
  address: string;
  phone?: string;
  placeUrl: string;
  distanceMeters?: number;
  coords: { lat: number; lng: number };
}

interface KakaoMapCanvasProps {
  activeTab: "library" | "bookstore";
  centerCoords: { lat: number; lng: number };
  libraries: EnrichedLibraryItem[];
  bookstores: BookstorePlaceItem[];
  selectedId: string | null;
  onSelectMarker: (id: string) => void;
  onBookstoresLoaded: (items: BookstorePlaceItem[]) => void;
  onBookstoreLoadingChange: (loading: boolean) => void;
  onSdkError?: (error: string | null) => void;
}

const MARKER_COLORS = {
  available: { bg: "#16A34A", ring: "#DCFCE7" },
  unavailable: { bg: "#EA580C", ring: "#FFEDD5" },
  none: { bg: "#9CA3AF", ring: "#F3F4F6" },
  unknown: { bg: "#D97706", ring: "#FEF3C7" },
  bookstore: { bg: "#2563EB", ring: "#DBEAFE" },
} as const;

export default function KakaoMapCanvas({
  activeTab,
  centerCoords,
  libraries,
  bookstores,
  selectedId,
  onSelectMarker,
  onBookstoresLoaded,
  onBookstoreLoadingChange,
  onSdkError,
}: KakaoMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMapInstance | null>(null);
  const sdkRef = useRef<KakaoMapsNamespace | null>(null);
  const overlaysRef = useRef<KakaoCustomOverlay[]>([]);

  const [sdkError, setSdkError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize Kakao Map once
  useEffect(() => {
    let mounted = true;
    const reportError = (msg: string | null) => {
      setSdkError(msg);
      onSdkError?.(msg);
    };

    if (!isKakaoMapKeyConfigured()) {
      reportError("NEXT_PUBLIC_KAKAO_MAP_APP_KEY가 설정되지 않아 리스트 모드로 표시 중이에요.");
      return;
    }

    loadKakaoMapSdk()
      .then((maps) => {
        if (!mounted || !containerRef.current) return;
        sdkRef.current = maps;
        const center = new maps.LatLng(centerCoords.lat, centerCoords.lng);
        const map = new maps.Map(containerRef.current, {
          center,
          level: 5,
        });
        mapRef.current = map;
        setMapReady(true);
        reportError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        if (err instanceof KakaoSdkError) {
          reportError(err.message);
        } else {
          reportError("카카오맵을 불러오지 못했어요. 우측 목록에서 도서관을 확인해 주세요.");
        }
      });

    return () => {
      mounted = false;
      overlaysRef.current.forEach((o) => o.setMap(null));
      overlaysRef.current = [];
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center map when centerCoords change
  useEffect(() => {
    const maps = sdkRef.current;
    const map = mapRef.current;
    if (!mapReady || !maps || !map) return;
    map.panTo(new maps.LatLng(centerCoords.lat, centerCoords.lng));
  }, [mapReady, centerCoords.lat, centerCoords.lng]);

  // Search nearby bookstores via Kakao Places (5km radius per PRD v4)
  useEffect(() => {
    const maps = sdkRef.current;
    if (!mapReady || !maps || activeTab !== "bookstore") return;

    onBookstoreLoadingChange(true);
    const places = new maps.services.Places();
    const location = new maps.LatLng(centerCoords.lat, centerCoords.lng);

    places.keywordSearch(
      "서점",
      (results: KakaoPlaceResult[], status: string) => {
        onBookstoreLoadingChange(false);
        if (status !== maps.services.Status.OK || !results) {
          onBookstoresLoaded([]);
          return;
        }
        const mapped: BookstorePlaceItem[] = results.slice(0, 15).map((item) => ({
          id: item.id,
          name: item.place_name,
          address: item.road_address_name || item.address_name,
          phone: item.phone || undefined,
          placeUrl: item.place_url,
          distanceMeters: item.distance ? Number(item.distance) : undefined,
          coords: { lat: Number(item.y), lng: Number(item.x) },
        }));
        onBookstoresLoaded(mapped);
      },
      {
        location,
        radius: 5000,
        sort: maps.services.SortBy.DISTANCE,
        size: 15,
      }
    );
  }, [
    mapReady,
    activeTab,
    centerCoords.lat,
    centerCoords.lng,
    onBookstoresLoaded,
    onBookstoreLoadingChange,
  ]);

  // Render custom overlays for active tab items
  useEffect(() => {
    const maps = sdkRef.current;
    const map = mapRef.current;
    if (!mapReady || !maps || !map) return;

    overlaysRef.current.forEach((o) => o.setMap(null));
    overlaysRef.current = [];

    const bounds = new maps.LatLngBounds();
    let count = 0;

    const createPinElement = (
      label: string,
      colorCfg: { bg: string; ring: string },
      isSelected: boolean,
      onClick: () => void
    ) => {
      const wrapper = document.createElement("button");
      wrapper.type = "button";
      wrapper.style.cssText = `
        display: flex;
        align-items: center;
        gap: 5px;
        padding: ${isSelected ? "6px 10px" : "4px 8px"};
        border-radius: 9999px;
        background: ${isSelected ? colorCfg.bg : "#FFFFFF"};
        color: ${isSelected ? "#FFFFFF" : "#1A1A1A"};
        border: 2px solid ${colorCfg.bg};
        box-shadow: 0 4px 12px rgba(0,0,0,0.16);
        font-size: 11px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        transform: translateY(-4px);
      `;

      const dot = document.createElement("span");
      dot.style.cssText = `
        width: 8px;
        height: 8px;
        border-radius: 9999px;
        background: ${isSelected ? "#FFFFFF" : colorCfg.bg};
        flex-shrink: 0;
      `;

      const text = document.createElement("span");
      text.textContent = label;

      wrapper.appendChild(dot);
      wrapper.appendChild(text);
      wrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onClick();
      });
      return wrapper;
    };

    if (activeTab === "library") {
      libraries.forEach((lib) => {
        if (!lib.coords) return;
        const key = lib.libCode || lib.libName;
        const isSelected = selectedId === key;
        const pos = new maps.LatLng(lib.coords.lat, lib.coords.lng);
        bounds.extend(pos);
        count++;

        const overlay = new maps.CustomOverlay({
          position: pos,
          content: createPinElement(
            lib.libName.replace(/^(강남구립|서울특별시교육청)\s*/, ""),
            MARKER_COLORS[lib.loanBadgeState],
            isSelected,
            () => onSelectMarker(key)
          ),
          yAnchor: 1,
          zIndex: isSelected ? 10 : 3,
        });
        overlay.setMap(map);
        overlaysRef.current.push(overlay);
      });
    } else {
      bookstores.forEach((store) => {
        const isSelected = selectedId === store.id;
        const pos = new maps.LatLng(store.coords.lat, store.coords.lng);
        bounds.extend(pos);
        count++;

        const overlay = new maps.CustomOverlay({
          position: pos,
          content: createPinElement(
            store.name,
            MARKER_COLORS.bookstore,
            isSelected,
            () => onSelectMarker(store.id)
          ),
          yAnchor: 1,
          zIndex: isSelected ? 10 : 3,
        });
        overlay.setMap(map);
        overlaysRef.current.push(overlay);
      });
    }

    if (count > 0 && !selectedId) {
      map.setBounds(bounds);
    }
  }, [mapReady, activeTab, libraries, bookstores, selectedId, onSelectMarker]);

  // Pan smoothly to selected item
  useEffect(() => {
    const maps = sdkRef.current;
    const map = mapRef.current;
    if (!mapReady || !maps || !map || !selectedId) return;

    if (activeTab === "library") {
      const target = libraries.find((l) => (l.libCode || l.libName) === selectedId);
      if (target?.coords) {
        map.panTo(new maps.LatLng(target.coords.lat, target.coords.lng));
      }
    } else {
      const target = bookstores.find((b) => b.id === selectedId);
      if (target) {
        map.panTo(new maps.LatLng(target.coords.lat, target.coords.lng));
      }
    }
  }, [mapReady, activeTab, selectedId, libraries, bookstores]);

  if (sdkError) {
    return (
      <div className="relative h-full w-full bg-gradient-to-br from-[#F3F7F4] via-[#F9FAFB] to-[#ECFDF5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-white border border-emerald-100 shadow-sm flex items-center justify-center text-[#2E5A44] mb-3">
          <MapPin size={22} />
        </div>
        <p className="text-[14px] font-bold text-[#1A1A1A]">카카오맵 연결 안내</p>
        <p className="mt-1.5 text-[12px] text-[#6B7280] max-w-xs leading-relaxed">
          {sdkError}
        </p>
        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-[#4B5563]">
          <AlertCircle size={12} className="text-amber-500" />
          <span>목록에서 도서관 소장·대출 상태를 바로 확인할 수 있어요</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#F3F4F6]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Map Legend */}
      {activeTab === "library" && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2.5 rounded-full bg-white/95 backdrop-blur-sm border border-gray-200 px-3 py-1.5 shadow-sm text-[11px] font-semibold text-[#374151]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            대출 가능
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
            대출 중
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#9CA3AF]" />
            미소장
          </span>
        </div>
      )}
    </div>
  );
}
