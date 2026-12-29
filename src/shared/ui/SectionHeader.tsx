import { Pressable, Text, View } from "react-native";

export interface SectionHeaderProps {
  title: string;
  /** 우측 보조 액션(예: "전체보기") */
  actionLabel?: string;
  onAction?: () => void;
  /** 가로 패딩 사용 여부. 기본 true(px-5) */
  padded?: boolean;
}

export default function SectionHeader({ title, actionLabel, onAction, padded = true }: SectionHeaderProps) {
  return (
    <View className={`mb-3 flex-row items-center justify-between ${padded ? "px-5" : ""}`}>
      <Text accessibilityRole="header" className="text-[18px] font-black tracking-tight text-ink">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={10} className="min-h-11 justify-center">
          <Text className="text-[13px] font-bold text-gray-400">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
