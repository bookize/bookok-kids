import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { storage } from "../lib/storage";

const STORAGE_KEY = "bookok_librarian_tooltip_seen";
const AUTO_HIDE_MS = 6000;

/**
 * 하단 탭바 중앙 AI 사서 버튼 위에 한 번만 보여주는 안내 말풍선.
 * 탭바 바로 위(화면 하단)에 absolute 로 뜨므로, 부모는 화면 전체를 덮는 View 여야 합니다.
 */
export default function LibrarianTooltip() {
  const [visible, setVisible] = useState(false);

  const dismiss = () => {
    setVisible(false);
    storage.setItem(STORAGE_KEY, "1");
  };

  useEffect(() => {
    if (storage.getItemSync(STORAGE_KEY) === "1") return;
    const showTimer = setTimeout(() => setVisible(true), 0);
    const hideTimer = setTimeout(() => dismiss(), AUTO_HIDE_MS);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <View className="absolute left-0 right-0 px-5" style={{ bottom: 22, zIndex: 50 }} pointerEvents="box-none">
      <Pressable
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel="AI 독서코치 안내 닫기"
        className="flex-row w-full items-center gap-[9px] rounded-[10px] p-4"
        style={{ backgroundColor: "rgba(26,26,26,0.86)" }}
      >
        <View className="h-[26px] w-[26px] items-center justify-center rounded-full bg-cta" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text className="text-[13px] font-bold text-white">✦</Text>
        </View>
        <View className="flex-1 gap-1">
          <Text className="text-[10px] font-bold text-[#9CFF88]">AI 독서코치</Text>
          <Text className="text-[14px] text-white">구체적인 질문과 고민은 AI 사서에게 물어보세요!</Text>
        </View>
        <View className="absolute left-1/2 -ml-2" style={{ top: "100%" }} pointerEvents="none">
          <Svg width={16} height={8} viewBox="0 0 16 8">
            <Path d="M0 0 L16 0 L8 8 Z" fill="rgba(26,26,26,0.86)" />
          </Svg>
        </View>
      </Pressable>
    </View>
  );
}
