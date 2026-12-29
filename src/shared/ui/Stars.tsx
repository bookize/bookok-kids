import { View } from "react-native";
import { Star } from "lucide-react-native";
import { COLORS } from "../lib/site";

export interface StarsProps {
  /** 0~5, 0.5 단위 */
  rating: number;
  size?: number;
}

/** 읽기 전용 별점 (반쪽 채움 지원) */
export default function Stars({ rating, size = 14 }: StarsProps) {
  return (
    <View className="flex-row items-center gap-0.5" accessibilityRole="image" accessibilityLabel={`별점 ${rating}점`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <View key={i} style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
            <View className="absolute inset-0">
              <Star size={size} color={COLORS.gray200} fill={COLORS.gray200} strokeWidth={0} />
            </View>
            <View className="absolute left-0 top-0 bottom-0 overflow-hidden" style={{ width: size * fill }}>
              <Star size={size} color={COLORS.highlight} fill={COLORS.highlight} strokeWidth={0} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
