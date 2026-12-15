import type { ViewStyle } from "react-native";

/** 웹 shadow-[0_4px_12px_rgba(0,0,0,0.02)] 계열 카드 그림자 */
export const CARD_SHADOW: ViewStyle = {
  shadowColor: "#000",
  shadowOpacity: 0.03,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 1,
};

/** 웹 shadow-md/lg 계열 버튼 그림자 */
export const BUTTON_SHADOW: ViewStyle = {
  shadowColor: "#000",
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/** 영역 배지 색 (scoring.ts AREA_METADATA.badgeColor 를 RN 용 상자/글자로 나눈 것) */
export const AREA_BADGE: Record<string, { box: string; text: string }> = {
  vocabulary: { box: "bg-emerald-50 border-emerald-200", text: "text-emerald-700" },
  factual: { box: "bg-blue-50 border-blue-200", text: "text-blue-700" },
  inferential: { box: "bg-purple-50 border-purple-200", text: "text-purple-700" },
  critical: { box: "bg-amber-50 border-amber-200", text: "text-amber-700" },
  balanced: { box: "bg-gray-50 border-gray-200", text: "text-gray-700" },
  fluency: { box: "bg-teal-50 border-teal-200", text: "text-teal-700" },
};
