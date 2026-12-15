/** 북콕 디자인 토큰 (docs/Design.md, 키즈 앱과 동일 팔레트). Tailwind v3 + NativeWind v4 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#2E5A44", light: "#E8F0EC" },
        cta: "#16A34A",
        highlight: "#FACC15",
        surface: "#FDFDFD",
        ink: "#1A1A1A",
        gray: { 55: "#F6F7F8", 150: "#EDEDED" },
      },
    },
  },
  plugins: [],
};
