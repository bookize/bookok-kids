import { Text, View } from "react-native";
import { Star } from "lucide-react-native";

interface Props {
  rating?: number;
  iconSize?: number;
  /** 숫자 글자 크기 className. 기본 text-[10px] */
  className?: string;
}

/** YES24 평점 표시. 평점이 없는 도서는 아무것도 그리지 않는다. */
export default function BookRating({ rating, iconSize = 10, className = "text-[10px]" }: Props) {
  if (!rating) return null;
  return (
    <View className="flex-row items-center gap-0.5">
      <Star size={iconSize} color="#FACC15" fill="#FACC15" />
      <Text className={`${className} font-black text-gray-700`}>{rating}</Text>
    </View>
  );
}
