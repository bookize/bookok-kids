// Kakao Maps JS SDK dynamic loader, geocoding cache, and region mapper

import { REGIONS, SUB_REGIONS } from "./regions";

export interface KakaoLatLng {
  getLat(): number;
  getLng(): number;
}

export interface KakaoLatLngBounds {
  extend(latlng: KakaoLatLng): void;
}

export interface KakaoMapInstance {
  setCenter(latlng: KakaoLatLng): void;
  panTo(latlng: KakaoLatLng): void;
  setBounds(bounds: KakaoLatLngBounds): void;
  setLevel(level: number): void;
  getCenter(): KakaoLatLng;
}

export interface KakaoCustomOverlay {
  setMap(map: KakaoMapInstance | null): void;
  setPosition(latlng: KakaoLatLng): void;
}

export interface KakaoGeocoderAddressResult {
  x: string;
  y: string;
  address_name: string;
  road_address?: {
    address_name: string;
  } | null;
}

export interface KakaoRegionCodeResult {
  region_type: "B" | "H";
  region_1depth_name: string;
  region_2depth_name: string;
  region_3depth_name: string;
  code: string;
}

export interface KakaoPlaceResult {
  id: string;
  place_name: string;
  address_name: string;
  road_address_name: string;
  phone: string;
  place_url: string;
  distance: string;
  x: string;
  y: string;
}

export interface KakaoMapsNamespace {
  load(callback: () => void): void;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  LatLngBounds: new () => KakaoLatLngBounds;
  Map: new (
    container: HTMLElement,
    options: { center: KakaoLatLng; level?: number }
  ) => KakaoMapInstance;
  CustomOverlay: new (options: {
    position: KakaoLatLng;
    content: HTMLElement | string;
    yAnchor?: number;
    xAnchor?: number;
    zIndex?: number;
  }) => KakaoCustomOverlay;
  services: {
    Status: {
      OK: string;
      ZERO_RESULT: string;
      ERROR: string;
    };
    SortBy: {
      DISTANCE: string;
      ACCURACY: string;
    };
    Geocoder: new () => {
      addressSearch(
        addr: string,
        callback: (result: KakaoGeocoderAddressResult[], status: string) => void
      ): void;
      coord2RegionCode(
        lng: number,
        lat: number,
        callback: (result: KakaoRegionCodeResult[], status: string) => void
      ): void;
    };
    Places: new () => {
      keywordSearch(
        keyword: string,
        callback: (result: KakaoPlaceResult[], status: string) => void,
        options?: {
          location?: KakaoLatLng;
          radius?: number;
          sort?: string;
          size?: number;
        }
      ): void;
    };
  };
}

declare global {
  interface Window {
    kakao?: {
      maps?: KakaoMapsNamespace;
    };
  }
}

export type KakaoSdkErrorCode = "KAKAO_KEY_MISSING" | "KAKAO_LOAD_FAILED";

export class KakaoSdkError extends Error {
  code: KakaoSdkErrorCode;
  constructor(code: KakaoSdkErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "KakaoSdkError";
  }
}

let sdkPromise: Promise<KakaoMapsNamespace> | null = null;
const addressCoordsCache = new Map<string, { lat: number; lng: number } | null>();

export function isKakaoMapKeyConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY?.trim());
}

/**
 * Loads Kakao Maps JS SDK (with services library) as a singleton.
 */
export function loadKakaoMapSdk(): Promise<KakaoMapsNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new KakaoSdkError("KAKAO_LOAD_FAILED", "브라우저 환경에서만 지도를 로드할 수 있어요."));
  }

  if (window.kakao?.maps?.services) {
    return Promise.resolve(window.kakao.maps);
  }

  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY?.trim();
  if (!appKey) {
    return Promise.reject(
      new KakaoSdkError(
        "KAKAO_KEY_MISSING",
        "카카오맵 JavaScript 키(NEXT_PUBLIC_KAKAO_MAP_APP_KEY)가 설정되지 않았어요."
      )
    );
  }

  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise<KakaoMapsNamespace>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-kakao-maps-sdk="true"]'
    );

    const fail = (scriptEl: HTMLScriptElement | null, message: string) => {
      sdkPromise = null;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.remove();
      }
      reject(new KakaoSdkError("KAKAO_LOAD_FAILED", message));
    };

    const onReady = (scriptEl: HTMLScriptElement | null) => {
      if (!window.kakao?.maps) {
        fail(scriptEl, "카카오맵 SDK 초기화에 실패했어요.");
        return;
      }
      window.kakao.maps.load(() => {
        if (window.kakao?.maps) {
          if (scriptEl) scriptEl.dataset.kakaoLoadState = "loaded";
          resolve(window.kakao.maps);
        } else {
          fail(scriptEl, "카카오맵 SDK가 정상 로드되지 않았어요.");
        }
      });
    };

    if (existingScript) {
      if (window.kakao?.maps) {
        onReady(existingScript);
        return;
      }
      if (existingScript.dataset.kakaoLoadState === "loading") {
        existingScript.addEventListener("load", () => onReady(existingScript), {
          once: true,
        });
        existingScript.addEventListener(
          "error",
          () =>
            fail(
              existingScript,
              "카카오맵 스크립트를 불러오지 못했어요. 현재 도메인(예: http://localhost:3000)이 카카오 개발자 콘솔에 등록되어 있고 카카오맵 활성화가 ON인지 확인해 주세요."
            ),
          { once: true }
        );
        return;
      }
      // Stale/failed script tag left in DOM: remove before re-inserting
      existingScript.remove();
    }

    const script = document.createElement("script");
    script.dataset.kakaoMapsSdk = "true";
    script.dataset.kakaoLoadState = "loading";
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
      appKey
    )}&autoload=false&libraries=services`;
    script.onload = () => onReady(script);
    script.onerror = () =>
      fail(
        script,
        "카카오맵 스크립트를 불러오지 못했어요. 현재 도메인(예: http://localhost:3000)이 카카오 개발자 콘솔에 등록되어 있고 카카오맵 활성화가 ON인지 확인해 주세요."
      );
    document.head.appendChild(script);
  });

  return sdkPromise;
}

export interface ResolvedRegion {
  regionCode: string;
  subRegionCode: string;
  label: string;
}

function normalizeSidoName(raw: string): string {
  const s = raw.trim();
  const alias: Record<string, string> = {
    서울: "서울특별시",
    부산: "부산광역시",
    대구: "대구광역시",
    인천: "인천광역시",
    광주: "광주광역시",
    대전: "대전광역시",
    울산: "울산광역시",
    세종: "세종특별자치시",
    경기: "경기도",
    강원: "강원특별자치도",
    강원도: "강원특별자치도",
    충북: "충청북도",
    충남: "충청남도",
    전북: "전북특별자치도",
    전라북도: "전북특별자치도",
    전남: "전라남도",
    경북: "경상북도",
    경남: "경상남도",
    제주: "제주특별자치도",
    제주도: "제주특별자치도",
  };
  return alias[s] || s;
}

/**
 * Matches a coordinate's administrative region against Data4Library region codes in regions.ts.
 */
export async function resolveRegionFromCoords(
  lat: number,
  lng: number
): Promise<ResolvedRegion | null> {
  const maps = await loadKakaoMapSdk();
  const geocoder = new maps.services.Geocoder();

  return new Promise((resolve) => {
    geocoder.coord2RegionCode(lng, lat, (results, status) => {
      if (status !== maps.services.Status.OK || !results?.length) {
        resolve(null);
        return;
      }

      const target = results.find((r) => r.region_type === "B") || results[0];
      const normalized1 = normalizeSidoName(target.region_1depth_name || "");
      const matchedRegion =
        REGIONS.find((r) => r.name === normalized1) ||
        REGIONS.find(
          (r) =>
            r.name.startsWith(target.region_1depth_name || "") ||
            (target.region_1depth_name || "").startsWith(r.name.slice(0, 2))
        );

      if (!matchedRegion) {
        resolve(null);
        return;
      }

      const subList = SUB_REGIONS[matchedRegion.code] || [];
      const depth2 = (target.region_2depth_name || "").trim();
      const firstToken = depth2.split(/\s+/)[0] || depth2;
      const matchedSub =
        subList.find((sr) => sr.name === depth2) ||
        subList.find((sr) => sr.name === firstToken) ||
        subList.find((sr) => depth2.includes(sr.name) || sr.name.includes(firstToken)) ||
        subList[0];

      if (!matchedSub) {
        resolve(null);
        return;
      }

      const shortSido = matchedRegion.name
        .replace("특별시", "")
        .replace("광역시", "")
        .replace("특별자치시", "")
        .replace("특별자치도", "")
        .replace("도", "");

      resolve({
        regionCode: matchedRegion.code,
        subRegionCode: matchedSub.code,
        label: `${shortSido} ${matchedSub.name}`.trim(),
      });
    });
  });
}

/**
 * Converts a Korean street/lot address into { lat, lng } using Kakao Geocoder with session memory caching.
 */
export async function geocodeAddressCached(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  const key = address.trim();
  if (!key) return null;
  if (addressCoordsCache.has(key)) {
    return addressCoordsCache.get(key) ?? null;
  }

  try {
    const maps = await loadKakaoMapSdk();
    const geocoder = new maps.services.Geocoder();

    const coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
      geocoder.addressSearch(key, (results, status) => {
        if (status === maps.services.Status.OK && results?.[0]) {
          const lat = Number(results[0].y);
          const lng = Number(results[0].x);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            resolve({ lat, lng });
            return;
          }
        }
        resolve(null);
      });
    });

    addressCoordsCache.set(key, coords);
    return coords;
  } catch {
    return null;
  }
}

/**
 * Calculates Haversine distance in meters between two WGS84 coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
