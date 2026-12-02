// Non-blocking outbound click tracking via navigator.sendBeacon (S6)

import type { ClickEventPayload } from "@shared/api/types";

export function trackOutboundClick(payload: ClickEventPayload): void {
  if (typeof window === "undefined") return;

  // In mock mode without a live backend, skip network beacon calls
  if (process.env.NEXT_PUBLIC_API_MOCK !== "false") {
    return;
  }

  try {
    const body = JSON.stringify({
      ...payload,
      createdAt: new Date().toISOString(),
    });

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      const sent = navigator.sendBeacon("/api/clicks", blob);
      if (sent) return;
    }

    void fetch("/api/clicks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never block outbound user navigation on telemetry failure
  }
}
