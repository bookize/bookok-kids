import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { useRouter } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { haptic } from "@shared/lib/native";

const INK = "#1A1A1A";
const INACTIVE = "#999999";
const AI_GREEN = "#01C54F";

interface IconProps {
  active: boolean;
  color: string;
}
const svgProps = (active: boolean, color: string) => ({
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: active ? color : "none",
  stroke: color,
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

const HomeIcon = ({ active, color }: IconProps) => (
  <Svg {...svgProps(active, color)}>
    <Path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <Polyline points="9 22 9 12 15 12 15 22" stroke={active ? "white" : color} />
  </Svg>
);
const ReaderIcon = ({ active, color }: IconProps) => (
  <Svg {...svgProps(active, color)}>
    <Path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
    <Path d="M6 6h10" stroke={active ? "white" : color} />
    <Path d="M6 10h10" stroke={active ? "white" : color} />
  </Svg>
);
const CommunityIcon = ({ active, color }: IconProps) => (
  <Svg {...svgProps(active, color)}>
    <Path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 1 0 0-8c-2 0-4 1.33-6 4Z" />
  </Svg>
);
const ProfileIcon = ({ active, color }: IconProps) => (
  <Svg {...svgProps(active, color)}>
    <Path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <Circle cx="12" cy="7" r="4" />
  </Svg>
);
const LibrarianIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    <Path d="M8 10h.01" />
    <Path d="M12 10h.01" />
    <Path d="M16 10h.01" />
  </Svg>
);

const TABS = [
  { route: "index", label: "홈", Icon: HomeIcon },
  { route: "solution", label: "독서 분석", Icon: ReaderIcon },
  { route: "chat", label: "AI 사서", Icon: LibrarianIcon, special: true },
  { route: "community", label: "커뮤니티", Icon: CommunityIcon },
  { route: "mypage", label: "MY", Icon: ProfileIcon },
] as const;

/** 기존 웹 MobileBottomNav 이식. 채팅·문해력 검사는 (tabs) 밖의 스택 화면이라 탭바가 자연스럽게 가려진다. */
export default function BottomTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, loading } = useAuth();
  const { openLoginModal } = useLoginModal();
  const activeRoute = state.routes[state.index]?.name;

  const go = (route: string) => {
    haptic(route === "chat" ? "medium" : "light");
    if (route === "chat") {
      if (user || loading) router.push("/chat");
      else openLoginModal();
    } else if (route === "mypage" && !user) {
      if (!loading) openLoginModal();
    } else {
      const key = state.routes.find((r) => r.name === route)?.key;
      if (key) navigateToTab(key);
    }
  };

  return (
    <View
      className="bg-white px-3 pt-1.5"
      style={{
        paddingBottom: 4 + insets.bottom,
        borderTopWidth: 1,
        borderTopColor: "rgba(243,244,246,0.8)",
        shadowColor: "#000",
        shadowOpacity: 0.03,
        shadowRadius: 30,
        shadowOffset: { width: 0, height: -8 },
        elevation: 8,
      }}
    >
      <View className="w-full max-w-sm self-center flex-row justify-between items-center">
        {TABS.map((tab) => {
          if ("special" in tab) {
            return (
              <Pressable key={tab.route} onPress={() => go(tab.route)} accessibilityRole="button" accessibilityLabel="AI 사서" className="items-center justify-center -mt-7 min-w-16 active:opacity-80">
                <View className="rounded-full" style={{ borderWidth: 2, borderColor: AI_GREEN, shadowColor: AI_GREEN, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
                  <View className="p-3 rounded-full" style={{ backgroundColor: AI_GREEN, borderWidth: 3, borderColor: "#fff" }}>
                    <LibrarianIcon />
                  </View>
                </View>
                <Text className="text-[10px] font-black mt-1 tracking-tighter" style={{ color: AI_GREEN }}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          }
          const active = activeRoute === tab.route;
          const color = active ? INK : INACTIVE;
          return (
            <Pressable
              key={tab.route}
              onPress={() => go(tab.route)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              className="flex-1 items-center justify-center py-0.5 gap-0.5 min-h-11"
            >
              <View className="p-0.5">
                <tab.Icon active={active} color={color} />
              </View>
              <Text className={`text-[10px] tracking-tight ${active ? "font-black" : "font-semibold opacity-90"}`} style={{ color }}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
