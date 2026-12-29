import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { BookOpen, Bookmark, Trash2, X } from "lucide-react-native";
import Skeleton from "@shared/ui/Skeleton";
import OptimizedImage from "@shared/ui/OptimizedImage";
import type { ScrapItem } from "@shared/api/schema";
import { categoryName } from "@shared/api/books";

interface ScrapBooksModalProps {
  isOpen: boolean;
  onClose: () => void;
  loading: boolean;
  books: ScrapItem[];
  onOpenBook: (isbn: string) => void;
  onDelete: (isbn: string) => void;
}

/** 스크랩한 책 목록 모달 */
export default function ScrapBooksModal({ isOpen, onClose, loading, books, onOpenBook, onDelete }: ScrapBooksModalProps) {
  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 items-center justify-center p-4">
        <Pressable className="absolute inset-0 bg-black/60" onPress={onClose} accessibilityLabel="닫기" />
        <View className="w-full max-w-lg rounded-[40px] bg-white p-6" style={{ maxHeight: "85%", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 30, elevation: 16 }}>
          <View className="flex-row items-center justify-between border-b border-gray-100 pb-4">
            <View className="flex-1 flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-2xl bg-yellow-50">
                <Bookmark size={20} strokeWidth={2.5} color="#EAB308" />
              </View>
              <View>
                <Text className="text-lg font-black text-gray-900">스크랩한 책</Text>
                <Text className="text-xs font-medium text-gray-400">총 {books.length}권의 책이 저장되어 있습니다.</Text>
              </View>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
              <X size={20} color="#9CA3AF" />
            </Pressable>
          </View>

          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerClassName="gap-3 py-4" showsVerticalScrollIndicator={false}>
            {loading ? (
              [1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl bg-gray-50" />)
            ) : books.length === 0 ? (
              <View className="items-center py-12">
                <Bookmark size={36} color="#D1D5DB" />
                <Text className="mt-3 text-sm font-bold text-gray-500">아직 스크랩한 책이 없습니다.</Text>
                <Text className="mt-1 text-xs text-gray-400">도서 상세 페이지에서 마음에 드는 책을 찜해보세요!</Text>
              </View>
            ) : (
              books.map(({ book }) => (
                <Pressable
                  key={book.isbn13 || book.id}
                  onPress={() => onOpenBook(book.isbn13 || book.id)}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between rounded-2xl border border-gray-100 bg-gray-50 p-3.5 active:bg-gray-100"
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3.5">
                    <View className="h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-200">
                      {book.coverUrl ? (
                        <OptimizedImage src={book.coverUrl} sizePreset="thumbnail" alt={book.title || ""} style={{ width: "100%", height: "100%" }} />
                      ) : (
                        <BookOpen size={16} color="#9CA3AF" />
                      )}
                    </View>
                    <View className="min-w-0 flex-1 items-start">
                      {categoryName(book.category) ? (
                        <View className="mb-1 rounded-md bg-green-50 px-1.5 py-0.5">
                          <Text className="text-[10px] font-bold text-green-700">{categoryName(book.category)}</Text>
                        </View>
                      ) : null}
                      <Text numberOfLines={1} className="text-sm font-bold text-gray-900">
                        {book.title || "제목 정보 없음"}
                      </Text>
                      <Text numberOfLines={1} className="mt-0.5 text-xs text-gray-400">
                        {book.author || "저자 미상"}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => onDelete(book.isbn13 || book.id)}
                    accessibilityRole="button"
                    accessibilityLabel="스크랩 취소"
                    className="ml-2 h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-red-100"
                  >
                    <Trash2 size={16} color="#9CA3AF" />
                  </Pressable>
                </Pressable>
              ))
            )}
          </ScrollView>

          <View className="border-t border-gray-100 pt-3">
            <Pressable onPress={onClose} accessibilityRole="button" className="w-full items-center rounded-xl bg-gray-100 py-3 active:bg-gray-200">
              <Text className="text-sm font-bold text-gray-700">닫기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
