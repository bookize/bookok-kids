import { Pressable, Text, View } from "react-native";
import { ShoppingBag } from "lucide-react-native";
import type { Book } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";

interface BookListProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
}

/** 검색 결과 목록 카드 */
export default function BookList({ books, onSelectBook }: BookListProps) {
  if (books.length === 0) {
    return <Text className="text-center py-20 text-gray-400 font-bold">검색 결과가 없습니다.</Text>;
  }

  return (
    <View className="gap-4">
      {books.map((book, index) => (
        <View
          key={book.id}
          className="flex-row gap-4 p-4 bg-white border border-gray-100 rounded-xl"
          style={{ shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
        >
          {/* 표지 */}
          <Pressable
            onPress={() => onSelectBook(book)}
            accessibilityRole="button"
            accessibilityLabel={book.title}
            className="w-24 bg-gray-50 border border-gray-200 rounded-lg overflow-hidden"
            style={{ aspectRatio: 3 / 4.2 }}
          >
            <OptimizedImage src={book.imgsrc} alt={book.title} sizePreset="card" style={{ width: "100%", height: "100%" }} />
            {book.category !== "미분류" && (
              <View className="absolute top-0 left-2 w-8 h-10 bg-green-600 items-center justify-center rounded-b-lg z-10">
                <Text className="text-white text-[10px] font-bold">{book.category.substring(0, 2)}</Text>
              </View>
            )}
          </Pressable>

          {/* 내용 */}
          <View className="flex-1 min-w-0 py-1 justify-between">
            <View>
              <View className="flex-row items-start gap-2 mb-1">
                <View className="border border-gray-300 px-2 py-0.5 rounded mt-0.5">
                  <Text className="text-gray-500 text-[10px] uppercase tracking-tighter">도서</Text>
                </View>
                <Text onPress={() => onSelectBook(book)} numberOfLines={2} className="flex-1 font-black text-lg text-blue-900 leading-tight">
                  {index + 1}. {book.title}
                </Text>
              </View>

              <Text className="text-xs text-gray-600 font-medium mb-2 leading-relaxed">
                <Text className="text-gray-500">저자 : </Text>
                {book.author}
                <Text className="text-gray-300"> | </Text>
                <Text className="text-gray-500">발행년도 : </Text>
                {book.pubDate?.substring(0, 4) || "2025"}
              </Text>

              <View className="flex-row flex-wrap items-center gap-y-1 mb-3">
                <Text className="mr-3 text-xs text-gray-400">ISBN: {book.bookid}</Text>
                {book.pubDate ? <Text className="mr-3 text-xs text-gray-400">발급일: {book.pubDate}</Text> : null}
              </View>

              {book.description ? (
                <Text numberOfLines={2} className="text-sm text-gray-500 leading-relaxed mb-4">
                  {book.description}
                </Text>
              ) : null}
            </View>

            {/* 액션 */}
            <View className="flex-row items-center justify-end mt-2 pt-4 border-t border-gray-100">
              <Pressable
                onPress={() => onSelectBook(book)}
                accessibilityRole="button"
                className="flex-row items-center gap-1 px-5 min-h-11 rounded-full bg-blue-600 active:bg-blue-700"
                style={{ shadowColor: "#DBEAFE", shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 4 } }}
              >
                <ShoppingBag size={14} color="#FFFFFF" />
                <Text className="text-white text-xs font-bold">상세 정보 보기</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}
