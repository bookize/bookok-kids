export const SITE = {
  name: "북콕 키즈",
  nameEn: "Book,ok",
  tagline: "우리 아이 맞춤 독서 플랫폼",
} as const;

/** 앱 공통 색상(tailwind.config.js 와 같음). className 을 못 쓰는 곳(아이콘 color 등)에서 쓴다. */
export const COLORS = {
  brand: "#2E5A44",
  cta: "#16A34A",
  aiGreen: "#01C54F",
  highlight: "#FACC15",
  ink: "#1A1A1A",
  inactive: "#999999",
  gray200: "#E5E7EB",
  gray300: "#D1D5DB",
  gray400: "#9CA3AF",
  gray500: "#6B7280",
} as const;
