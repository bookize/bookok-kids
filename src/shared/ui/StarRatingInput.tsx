import { Pressable, Text, View } from "react-native";
import { Minus, Plus, Star } from "lucide-react-native";
import { COLORS } from "../lib/site";

export interface StarRatingInputProps {
  /** 0 = 미선택, 0.5~5 */
  value: number;
  onChange: (v: number) => void;
}

/** 별을 좌/우 반쪽으로 나눠 0.5 단위로 고르고, 정밀 조정용 -/+ 버튼도 제공한다. */
export default function StarRatingInput({ value, onChange }: StarRatingInputProps) {
  const step = (d: number) => onChange(Math.min(5, Math.max(0.5, (value || 0) + d)));
  const SIZE = 34;

  return (
    <View className="flex-row items-center gap-2">
      <Pressable
        onPress={() => step(-0.5)}
        disabled={value <= 0.5}
        accessibilityRole="button"
        accessibilityLabel="별점 0.5점 내리기"
        className={`h-11 w-11 items-center justify-center rounded-full bg-gray-50 ${value <= 0.5 ? "opacity-30" : ""}`}
      >
        <Minus size={18} color={COLORS.gray500} />
      </Pressable>
      <View accessibilityRole="radiogroup" accessibilityLabel="별점" className="flex-row">
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, value - i));
          return (
            <View key={i} style={{ width: 36, height: 44 }}>
              <View className="absolute" style={{ left: 1, top: (44 - SIZE) / 2 }}>
                <Star size={SIZE} color={COLORS.gray200} fill={COLORS.gray200} strokeWidth={0} />
              </View>
              <View className="absolute overflow-hidden" style={{ left: 1, top: (44 - SIZE) / 2, width: SIZE * fill, height: SIZE }}>
                <Star size={SIZE} color={COLORS.highlight} fill={COLORS.highlight} strokeWidth={0} />
              </View>
              {[0.5, 1].map((half) => {
                const v = i + half;
                return (
                  <Pressable
                    key={half}
                    onPress={() => onChange(v)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: value === v }}
                    accessibilityLabel={`${v}점`}
                    className="absolute top-0 bottom-0 w-1/2"
                    style={half === 0.5 ? { left: 0 } : { right: 0 }}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
      <Pressable
        onPress={() => step(0.5)}
        disabled={value >= 5}
        accessibilityRole="button"
        accessibilityLabel="별점 0.5점 올리기"
        className={`h-11 w-11 items-center justify-center rounded-full bg-gray-50 ${value >= 5 ? "opacity-30" : ""}`}
      >
        <Plus size={18} color={COLORS.gray500} />
      </Pressable>
      <Text className="min-w-8 text-sm font-bold text-ink" accessibilityLiveRegion="polite" style={{ fontVariant: ["tabular-nums"] }}>
        {value ? value.toFixed(1) : "-"}
      </Text>
    </View>
  );
}
