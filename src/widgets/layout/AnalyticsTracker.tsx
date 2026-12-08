"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@features/auth/AuthContext";
import {
    getServiceInfo,
    touchSession,
    recordServiceStay,
    ServiceMeta,
    ViewMode,
    mapChildAgeGroup,
    setAnalyticsUserContext,
    trackVirtualPageView,
    trackEvent,
    consumePendingLoginMethod,
} from "@shared/lib/analytics";
import { isDesktopAppPath } from "@widgets/landing/DesktopLandingGate";
import { App } from "@capacitor/app";
import { Capacitor, PluginListenerHandle } from "@capacitor/core";

function resolveViewMode(pathname: string): ViewMode {
    const clean = (pathname || "/").replace(/\/+$/, "") || "/";
    if (clean === "/landing" || clean.startsWith("/landing/") || clean === "/intro" || clean.startsWith("/intro/")) {
        return "landing";
    }
    if (
        clean === "/auth" ||
        clean.startsWith("/auth/") ||
        clean === "/admin" ||
        clean.startsWith("/admin/") ||
        clean === "/recommend" ||
        clean.startsWith("/recommend/")
    ) {
        return "app";
    }
    if (typeof window !== "undefined") {
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        if (isDesktop && !Capacitor.isNativePlatform() && !isDesktopAppPath(pathname)) {
            return "landing";
        }
    }
    return "app";
}

export default function AnalyticsTracker() {
    const pathname = usePathname();
    const { user, userProfile, children, activeChild, isInitialized } = useAuth();

    const currentPathRef = useRef<string>(pathname);
    const currentServiceRef = useRef<ServiceMeta | null>(getServiceInfo(pathname));
    const enterTimestampRef = useRef<number>(0);
    const isVisibleRef = useRef<boolean>(true);
    const userIdRef = useRef<string | null>(user?.id || null);
    const lastTrackedUrlRef = useRef<string | null>(null);

    // Initialize enter timestamp outside render for React purity
    useEffect(() => {
        enterTimestampRef.current = Date.now();
    }, []);

    // Sync user id ref
    useEffect(() => {
        userIdRef.current = user?.id || null;
        touchSession(userIdRef.current);
    }, [user?.id]);

    // Sync GTM user context & handle pending OAuth login/sign_up completion
    useEffect(() => {
        if (!isInitialized) return;

        const favLibsCount = Array.isArray(userProfile?.favorite_libraries)
            ? userProfile.favorite_libraries.length
            : 0;

        void setAnalyticsUserContext({
            userId: user?.id || null,
            hasChildProfile: children.length > 0,
            childAgeGroup: mapChildAgeGroup(activeChild ?? children[0] ?? null),
            favoriteLibraryCount: favLibsCount,
        });

        if (user?.id) {
            const pendingMethod = consumePendingLoginMethod();
            if (pendingMethod) {
                const createdAtMs = user.created_at ? Date.parse(user.created_at) : NaN;
                const isNewUser = Number.isFinite(createdAtMs) && Date.now() - createdAtMs <= 120_000;
                trackEvent(isNewUser ? "sign_up" : "login", { method: pendingMethod });
            }
        }
    }, [isInitialized, user?.id, user?.created_at, userProfile?.favorite_libraries, children, activeChild]);

    // SPA 가상 페이지뷰 전송 (Static Export 호환을 위해 window.location.search 직접 참조)
    useEffect(() => {
        if (typeof window === "undefined") return;
        const search = window.location.search.replace(/^\?/, "");
        const fullKey = `${pathname}?${search}`;
        if (lastTrackedUrlRef.current === fullKey) return;
        lastTrackedUrlRef.current = fullKey;

        trackVirtualPageView({
            pathname,
            search,
            viewMode: resolveViewMode(pathname),
        });
    }, [pathname]);

    // Flush current service stay time
    const flushStayTime = useCallback(() => {
        const now = Date.now();
        const service = currentServiceRef.current;
        const path = currentPathRef.current;
        const enterTime = enterTimestampRef.current;

        if (!service || !isVisibleRef.current || enterTime === 0) {
            enterTimestampRef.current = now;
            return;
        }

        const elapsedSeconds = Math.round((now - enterTime) / 1000);
        // 1초 이상 머물렀을 때만 기록
        if (elapsedSeconds >= 1) {
            recordServiceStay(service, path, elapsedSeconds, userIdRef.current);
        }

        enterTimestampRef.current = now;
    }, []);

    // 1. 라우트 이동 감지
    useEffect(() => {
        if (currentPathRef.current !== pathname) {
            // 이전 페이지 체류 시간 flush
            flushStayTime();

            // 새 페이지 설정
            currentPathRef.current = pathname;
            currentServiceRef.current = getServiceInfo(pathname);
            enterTimestampRef.current = Date.now();

            // 세션 갱신
            touchSession(userIdRef.current);
        }
    }, [pathname, flushStayTime]);

    // 2. 주기적 Heartbeat (25초마다 진행 중인 체류시간 누적 기록)
    useEffect(() => {
        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                flushStayTime();
            }
        }, 25000);

        return () => clearInterval(interval);
    }, [flushStayTime]);

    // 3. 탭 전환/화면 숨김(visibilitychange) & 브라우저 종료 감지
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                isVisibleRef.current = false;
                flushStayTime();
            } else if (document.visibilityState === 'visible') {
                isVisibleRef.current = true;
                enterTimestampRef.current = Date.now();
                touchSession(userIdRef.current);
            }
        };

        const handleBeforeUnload = () => {
            flushStayTime();
        };

        window.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handleBeforeUnload);

        // 4. Capacitor 모바일 앱 백그라운드 전환 감지
        let appStateSub: PluginListenerHandle | null = null;
        if (Capacitor.isNativePlatform()) {
            App.addListener('appStateChange', ({ isActive }) => {
                if (!isActive) {
                    isVisibleRef.current = false;
                    flushStayTime();
                } else {
                    isVisibleRef.current = true;
                    enterTimestampRef.current = Date.now();
                    touchSession(userIdRef.current);
                }
            }).then(handle => {
                appStateSub = handle;
            }).catch(() => {});
        }

        return () => {
            window.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handleBeforeUnload);
            if (appStateSub) {
                appStateSub.remove();
            }
            flushStayTime();
        };
    }, [flushStayTime]);

    return null;
}

