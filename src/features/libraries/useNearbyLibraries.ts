"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchBookLibraries } from "@shared/api/recommendClient";
import type { LibraryItem, RegionSelection } from "@shared/api/types";
import {
  calculateDistanceMeters,
  geocodeAddressCached,
  isKakaoMapKeyConfigured,
  loadKakaoMapSdk,
} from "@shared/lib/kakaoMapLoader";
import { findSeoulLibrary, toSafeHttpUrl } from "@shared/lib/seoulLibraries";

export type LibraryLoanBadgeState = "available" | "unavailable" | "none" | "unknown";

export interface EnrichedLibraryItem extends LibraryItem {
  loanBadgeState: LibraryLoanBadgeState;
  coords: { lat: number; lng: number } | null;
  distanceMeters: number | null;
  safeHomepageUrl: string | null;
}

function getLoanBadgeState(item: LibraryItem): LibraryLoanBadgeState {
  if (item.unavailable) return "unknown";
  if (!item.hasBook) return "none";
  return item.loanAvailable ? "available" : "unavailable";
}

function getSortPriority(state: LibraryLoanBadgeState): number {
  switch (state) {
    case "available":
      return 0;
    case "unavailable":
      return 1;
    case "unknown":
      return 2;
    case "none":
      return 3;
  }
}

export function useNearbyLibraries(isbn: string | null, region: RegionSelection | null) {
  const [status, setStatus] = useState<"idle" | "ok" | "none" | "unavailable">("idle");
  const [baseDate, setBaseDate] = useState<string>("");
  const [libraries, setLibraries] = useState<EnrichedLibraryItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadLibraries = useCallback(async () => {
    if (!isbn || !region?.subRegionCode) {
      setStatus("idle");
      setLibraries([]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetchBookLibraries(isbn, region.subRegionCode);
      setStatus(res.status);
      setBaseDate(res.baseDate);

      if (res.status !== "ok" || res.libraries.length === 0) {
        setLibraries([]);
        setLoading(false);
        return;
      }

      let canGeocode = isKakaoMapKeyConfigured();
      if (canGeocode) {
        try {
          await loadKakaoMapSdk();
        } catch {
          canGeocode = false;
        }
      }
      const enriched: EnrichedLibraryItem[] = [];

      // Geocode sequentially in small steps with session cache to avoid Kakao API bursts
      for (const lib of res.libraries) {
        const seoulMatch = findSeoulLibrary(lib.libName);
        let coords: { lat: number; lng: number } | null = null;

        if (canGeocode && lib.address) {
          coords = await geocodeAddressCached(lib.address);
        }
        if (!coords && lib.fallbackCoords) {
          coords = lib.fallbackCoords;
        }

        const distanceMeters =
          coords && region.coords
            ? calculateDistanceMeters(
                region.coords.lat,
                region.coords.lng,
                coords.lat,
                coords.lng
              )
            : null;

        const safeHomepageUrl =
          toSafeHttpUrl(lib.homepage) ||
          toSafeHttpUrl(seoulMatch?.homepage) ||
          `https://search.naver.com/search.naver?query=${encodeURIComponent(
            `${lib.libName} 홈페이지`
          )}`;

        enriched.push({
          ...lib,
          tel: lib.tel || seoulMatch?.tel,
          operatingTime: lib.operatingTime || seoulMatch?.opTime,
          closed: lib.closed || seoulMatch?.closeDate,
          loanBadgeState: getLoanBadgeState(lib),
          coords,
          distanceMeters,
          safeHomepageUrl,
        });
      }

      enriched.sort((a, b) => {
        const pDiff =
          getSortPriority(a.loanBadgeState) - getSortPriority(b.loanBadgeState);
        if (pDiff !== 0) return pDiff;
        if (a.distanceMeters !== null && b.distanceMeters !== null) {
          return a.distanceMeters - b.distanceMeters;
        }
        return 0;
      });

      setLibraries(enriched);
    } catch {
      setStatus("unavailable");
      setLibraries([]);
    } finally {
      setLoading(false);
    }
  }, [isbn, region?.subRegionCode, region?.coords]);

  useEffect(() => {
    void loadLibraries();
  }, [loadLibraries]);

  return {
    status,
    baseDate,
    libraries,
    loading,
    reload: loadLibraries,
  };
}
