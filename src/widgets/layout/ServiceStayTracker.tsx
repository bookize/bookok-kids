import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { usePathname } from "expo-router";
import { useAuth } from "@features/auth/AuthContext";
import { getServiceInfo, recordServiceStay, touchSession } from "@shared/lib/analytics";

/** 화면(서비스)별 체류 시간을 관리자 통계로 남긴다(기존 AnalyticsTracker 의 앱 부분). */
export default function ServiceStayTracker() {
  const pathname = usePathname();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const current = useRef<{ path: string; since: number } | null>(null);

  useEffect(() => {
    void touchSession(userId);
  }, [userId]);

  useEffect(() => {
    const prev = current.current;
    if (prev && prev.path !== pathname) {
      const info = getServiceInfo(prev.path);
      if (info) void recordServiceStay(info, prev.path, (Date.now() - prev.since) / 1000, userId);
    }
    current.current = { path: pathname, since: Date.now() };
  }, [pathname, userId]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      const cur = current.current;
      if (!cur) return;
      if (state === "active") {
        current.current = { path: cur.path, since: Date.now() };
        void touchSession(userId);
      } else {
        const info = getServiceInfo(cur.path);
        if (info) void recordServiceStay(info, cur.path, (Date.now() - cur.since) / 1000, userId);
        current.current = { path: cur.path, since: Date.now() };
      }
    });
    return () => sub.remove();
  }, [userId]);

  return null;
}
