import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Pretendard: self-hosted for Vercel build reliability
const pretendard = localFont({
  src: [
    { path: "../public/fonts/Pretendard-Regular.subset.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/Pretendard-Medium.subset.woff2", weight: "500", style: "normal" },
    { path: "../public/fonts/Pretendard-SemiBold.subset.woff2", weight: "600", style: "normal" },
    { path: "../public/fonts/Pretendard-Bold.subset.woff2", weight: "700", style: "normal" },
    { path: "../public/fonts/Pretendard-ExtraBold.subset.woff2", weight: "800", style: "normal" },
    { path: "../public/fonts/Pretendard-Black.subset.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-pretendard",
  display: "swap",
  fallback: ["-apple-system", "BlinkMacSystemFont", "system-ui", "sans-serif"],
});

import { Toaster } from "sonner";
import Script from "next/script";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-NFF46XTP";
const isCapacitorBuild = process.env.BUILD_TARGET === "capacitor";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "북콕 키즈 | 우리 아이 맞춤 독서 플랫폼",
  description:
    "AI 기반 독서 성향 분석과 연령별 맞춤 도서 추천으로 우리 아이 독서 습관을 길러주세요.",
  openGraph: {
    title: "북콕 키즈 - 우리 아이 맞춤 독서 플랫폼",
    description: "AI 독서 성향 분석 & 맞춤 도서 추천",
    type: "website",
    locale: "ko_KR",
    siteName: "북콕 키즈",
  },
};

import { AuthProvider } from "@features/auth/AuthContext";
import { ChatbotProvider } from "@widgets/chatbot/ChatbotContext";
import { LoginModalProvider } from "@features/auth/LoginModalContext";
import SplashScreen from "@shared/ui/SplashScreen";
import MobileUXProvider from "@shared/lib/MobileUXProvider";
import AnalyticsTracker from "@widgets/layout/AnalyticsTracker";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        {/* Pretendard CDN fallback */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        {/* Google Tag Manager (웹 빌드 전용 — 네이티브 앱 및 /admin 제외) */}
        {!isCapacitorBuild && GTM_ID && (
          <Script
            id="gtm-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){if(w.Capacitor&&w.Capacitor.isNativePlatform&&w.Capacitor.isNativePlatform())return;if(w.location&&w.location.pathname&&w.location.pathname.indexOf('/admin')===0)return;w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;if(f&&f.parentNode){f.parentNode.insertBefore(j,f);}else{d.head.appendChild(j);}})(window,document,'script','dataLayer','${GTM_ID}');`,
            }}
          />
        )}
        {/* Inject Supabase Anon Key safely before other scripts load */}
        <Script
          id="supabase-env"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `window._SUPABASE_ANON_KEY = "${process.env.NEXT_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''}";`,
          }}
        />
      </head>
      <body
        className={`${pretendard.variable} antialiased pb-16 lg:pb-0`}
        style={{
          fontFamily:
            "var(--font-pretendard), 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
        }}
      >
        {!isCapacitorBuild && GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        <AuthProvider>
          <AnalyticsTracker />
          <MobileUXProvider>
            <LoginModalProvider>
              <ChatbotProvider>
                <Toaster position="bottom-center" offset="76px" richColors closeButton />
                <SplashScreen />
                {children}
              </ChatbotProvider>
            </LoginModalProvider>
          </MobileUXProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
