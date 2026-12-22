import { useCallback, useEffect, useState } from "react";
import { storage } from "@shared/lib/storage";
import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import type { LibraryItem } from "@shared/api/schema";
import type { LibraryStatusDetail } from "./libraryStatus";

/**
 * 소장 도서관을 찾을 "우리 동네"(정보나루 세부지역 코드 5자리).
 *
 * bookok-api 소장 도서관 API(GET /api/v1/books/{isbn}/libraries?region=)는 지역 단위로 소장 도서관 0~5곳을 돌려준다.
 * 옛 앱의 "자주 가는 도서관(profiles.favorite_libraries)"은 서버에 저장할 곳이 아직 없어(bookok-api #50 미정)
 * 기기에 지역만 저장한다.
 */
const REGION_KEY = "library_region";

export interface LibraryRegion {
  /** 시/도 코드 2자리 */
  regionCode: string;
  /** 시/군/구 코드 5자리(dtl_region) */
  subRegionCode: string;
  /** "서울특별시 종로구" */
  label: string;
}

const listeners = new Set<(region: LibraryRegion | null) => void>();

export function readLibraryRegion(): LibraryRegion | null {
  try {
    const raw = storage.getItemSync(REGION_KEY);
    const parsed = raw ? (JSON.parse(raw) as LibraryRegion) : null;
    return parsed && /^\d{5}$/.test(parsed.subRegionCode) ? parsed : null;
  } catch {
    return null;
  }
}

export function makeLibraryRegion(regionCode: string, subRegionCode: string): LibraryRegion | null {
  const region = REGIONS.find((r) => r.code === regionCode);
  const sub = (SUB_REGIONS[regionCode] ?? []).find((s) => s.code === subRegionCode);
  if (!region || !sub) return null;
  return { regionCode, subRegionCode, label: `${region.name} ${sub.name}` };
}

export function saveLibraryRegion(region: LibraryRegion | null): void {
  if (region) storage.setItem(REGION_KEY, JSON.stringify(region));
  else storage.removeItem(REGION_KEY);
  listeners.forEach((fn) => fn(region));
}

/** 저장한 동네. 다른 화면에서 바꾸면 함께 바뀐다. */
export function useLibraryRegion() {
  const [region, setRegion] = useState<LibraryRegion | null>(() => readLibraryRegion());
  useEffect(() => {
    listeners.add(setRegion);
    return () => {
      listeners.delete(setRegion);
    };
  }, []);
  const update = useCallback((next: LibraryRegion | null) => saveLibraryRegion(next), []);
  return [region, update] as const;
}

/** 서버 소장 도서관 → 화면의 도서관 상태(소장한 도서관만 오므로 hasBook 은 항상 Y, 대출 확인 실패는 U) */
export function libraryStatusFromApi(lib: LibraryItem): LibraryStatusDetail {
  return {
    libCode: `${lib.name}|${lib.address}`,
    libName: lib.name,
    hasBook: "Y",
    loanAvailable: lib.loanAvailable === true ? "Y" : lib.loanAvailable === false ? "N" : "U",
    homepage: lib.homepage || undefined,
    address: lib.address || undefined,
  };
}
