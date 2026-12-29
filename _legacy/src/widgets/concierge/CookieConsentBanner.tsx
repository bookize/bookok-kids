"use client";

import { useEffect, useState } from "react";

const CONSENT_STORAGE_KEY = "bookok_concierge_cookie_consent";

interface CookieConsentBannerProps {
  variant: "bar" | "card";
}

export default function CookieConsentBanner({ variant }: CookieConsentBannerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let shouldShow = false;
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        shouldShow = true;
      }
    } catch {
      shouldShow = true;
    }
    if (!shouldShow) return;
    const timer = setTimeout(() => setVisible(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const handleDecision = (decision: "accepted" | "declined") => {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, decision);
    } catch {
      // Ignore storage failures
    }
    setVisible(false);
  };

  if (!visible) return null;

  if (variant === "bar") {
    return (
      <div className="hidden lg:block w-full bg-[#111827] text-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-3 flex items-center justify-between gap-4">
          <p className="text-[13px] text-gray-100">
            익명 토큰(쿠키)을 사용해요. 거부해도 서비스를 이용할 수 있어요.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDecision("accepted")}
              className="px-3.5 py-1 rounded-full bg-[#DCFCE7] border border-[#16A34A] text-[#15803D] text-[12px] font-bold cursor-pointer hover:bg-[#BBF7D0] transition-colors"
            >
              확인
            </button>
            <button
              type="button"
              onClick={() => handleDecision("declined")}
              className="px-3.5 py-1 rounded-full bg-white border border-[#E5E7EB] text-[#111827] text-[12px] font-medium cursor-pointer hover:bg-gray-100 transition-colors"
            >
              거부
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lg:hidden rounded-2xl bg-[#111827] text-white p-4 space-y-2.5">
      <p className="text-[12px] text-gray-100 leading-relaxed">
        익명 토큰(쿠키)을 사용해요. 거부해도 서비스를 이용할 수 있어요.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleDecision("accepted")}
          className="min-h-[30px] px-3.5 py-1 rounded-full bg-[#DCFCE7] border border-[#16A34A] text-[#15803D] text-[12px] font-bold cursor-pointer"
        >
          확인
        </button>
        <button
          type="button"
          onClick={() => handleDecision("declined")}
          className="min-h-[30px] px-3.5 py-1 rounded-full bg-white border border-[#E5E7EB] text-[#111827] text-[12px] font-medium cursor-pointer"
        >
          거부
        </button>
      </div>
    </div>
  );
}
