import { Pressable, Text, View } from "react-native";
import type { Book } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";
import BookRating from "@shared/ui/BookRating";

interface BookGridProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
  size?: "default" | "small";
}

/** 표지 그리드. small 은 3열, default 는 2열 (모바일 기준) */
export default function BookGrid({ books, onSelectBook, size = "default" }: BookGridProps) {
  if (books.length === 0) {
    return <Text className="text-center py-20 text-gray-400 font-bold">해당 추천 도서가 아직 없습니다.</Text>;
  }

  if (size === "small") {
    return (
      <View className="flex-row flex-wrap -mx-1.5">
        {books.map((book) => (
          <View key={book.id} className="w-1/3 px-1.5 pb-3">
            <Pressable
              onPress={() => onSelectBook(book)}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              className="flex-1 bg-white rounded-[20px] p-2 border border-gray-100 justify-between active:scale-[0.98]"
              style={{ shadowColor: "#000", shadowOpacity: 0.02, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}
            >
              <View>
                <View className="w-full rounded-[14px] overflow-hidden mb-2 border border-gray-50" style={{ aspectRatio: 3 / 4.2 }}>
                  <OptimizedImage src={book.imgsrc} alt={book.title} sizePreset="thumbnail" style={{ width: "100%", height: "100%" }} />
                </View>
                <Text numberOfLines={1} className="font-extrabold text-[11px] text-gray-900 tracking-tight mb-0.5">
                  {book.title}
                </Text>
                <Text numberOfLines={1} className="text-[8.5px] text-gray-400 font-bold tracking-tight mb-1">
                  {book.author}
                </Text>
              </View>
              <View className="mt-1.5">
                <BookRating rating={book.rating} iconSize={9} />
              </View>
            </Pressable>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View className="flex-row flex-wrap -mx-3">
      {books.map((book) => (
        <Pressable key={book.id} onPress={() => onSelectBook(book)} accessibilityRole="button" accessibilityLabel={book.title} className="w-1/2 px-3 pb-8 active:opacity-80">
          <View className="rounded-[32px] overflow-hidden bg-white border border-gray-100 mb-5" style={{ aspectRatio: 3 / 4.2 }}>
            <OptimizedImage src={book.imgsrc} alt={book.title} sizePreset="card" style={{ width: "100%", height: "100%" }} />
          </View>
          <Text numberOfLines={1} className="font-black text-gray-800 text-base">
            {book.title}
          </Text>
          <Text className="text-gray-400 mt-1 text-sm">{book.author}</Text>
        </Pressable>
      ))}
    </View>
  );
}
