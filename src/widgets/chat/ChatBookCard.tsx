import { Pressable, Text, View } from "react-native";
import type { Book } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";
import BookRating from "@shared/ui/BookRating";

interface Props {
  book: Book;
  onPress: () => void;
}

/** 채팅 답변 아래 가로 추천 도서 카드 */
export default function ChatBookCard({ book, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={book.title}
      className="w-[160px] rounded-[24px] border border-gray-100 bg-white p-3 active:border-[#16A34A]/30"
      style={{ shadowColor: "#000", shadowOpacity: 0.03, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 }}
    >
      <View className="mb-3.5 h-[190px] w-full overflow-hidden rounded-[16px] border border-gray-100">
        <OptimizedImage src={book.coverUrl || book.imgsrc} alt={book.title} sizePreset="thumbnail" style={{ width: "100%", height: "100%" }} />
      </View>
      <Text numberOfLines={1} className="mb-0.5 text-[13px] font-extrabold tracking-tight text-gray-900">
        {book.title}
      </Text>
      <Text numberOfLines={2} className="mb-1 text-[10px] font-bold tracking-tight text-gray-400">
        {book.author} / {book.publisher}
      </Text>
      <BookRating rating={book.rating} iconSize={11} className="text-[11px]" />
    </Pressable>
  );
}
