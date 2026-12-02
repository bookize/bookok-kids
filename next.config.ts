import type { NextConfig } from "next";

/**
 * 환경 변수 기반 웹/앱 빌드 분기.
 *
 * - `npm run build:web`  → BUILD_TARGET 미설정 → Vercel SSR/ISR 모드
 * - `npm run build:app`  → BUILD_TARGET=capacitor → Static Export 모드
 */
const isCapacitorBuild = process.env.BUILD_TARGET === 'capacitor';



// ──────────────────────────────────────────────
// 공통 설정 (웹/앱 모두 적용)
// ──────────────────────────────────────────────
const baseConfig: NextConfig = {
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_KAKAO_MAP_APP_KEY:
      process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ||
      process.env.KAKAO_MAP_APP_KEY ||
      "",
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      // 마이그레이션 이전에 저장된 도서 표지(알라딘) 호환용
      { protocol: "https", hostname: "image.aladin.co.kr" },
      { protocol: "https", hostname: "image.yes24.com" },
      { protocol: "https", hostname: "*.yes24.com" },
      { protocol: "https", hostname: "covers.openlibrary.org" },
      { protocol: "https", hostname: "books.google.com" },
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
};

const nextConfig: NextConfig = {
  ...baseConfig,
  ...(isCapacitorBuild ? { output: 'export' } : {}),
  ...(!isCapacitorBuild && process.env.API_PROXY_TARGET
    ? {
        async rewrites() {
          return [
            {
              source: '/api/:path*',
              destination: `${process.env.API_PROXY_TARGET}/api/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
