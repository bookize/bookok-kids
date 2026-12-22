import { Pressable, Text, View } from "react-native";
import { BookMarked, BookOpen, Star, X } from "lucide-react-native";
import BottomSheet from "@shared/ui/BottomSheet";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import EmptyState from "@shared/ui/EmptyState";
import OptimizedImage from "@shared/ui/OptimizedImage";
import type { ReadBookItem } from "@shared/api/schema";
import { readBookTitle } from "@shared/api/children";

interface ReadBooksSheetProps {
  open: boolean;
  onClose: () => void;
  childName?: string;
  count: number;
  loading: boolean;
  books: ReadBookItem[];
}

// "2025년 3월 2일" (웹 toLocaleDateString('ko-KR', long) 과 같은 모양)
const formatKoreanDate = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};

const DIFFICULTY_STYLE: Record<string, { bg: string; text: string }> = {
  쉬움: { bg: "bg-blue-50", text: "text-blue-600" },
  적당: { bg: "bg-green-50", text: "text-green-600" },
};

/** 읽은 책 기록(웹 MobileDrawer → 하단 시트) */
export default function ReadBooksSheet({ open, onClose, childName, count, loading, books }: ReadBooksSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} label={`${childName}의 서재`}>
      <View className="-mt-2 mb-4 flex-row items-center justify-between border-b border-gray-50 pb-4">
        <Text className="flex-1 text-xl font-black text-gray-900">{`${childName}의 서재 (${count}권)`}</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="h-11 w-11 items-center justify-center rounded-full bg-gray-50 active:bg-gray-100">
          <X size={20} color="#6B7280" />
        </Pressable>
      </View>

      <View className="gap-4 pb-6">
        {loading ? (
          <SkeletonLoader type="list" count={3} />
        ) : books.length > 0 ? (
          books.map((item, idx) => {
            const diff = item.difficultyRating ? DIFFICULTY_STYLE[item.difficultyRating] ?? { bg: "bg-orange-50", text: "text-orange-600" } : null;
            return (
              <View
                key={item.id ?? idx}
                className="flex-row gap-5 rounded-3xl border border-gray-100 bg-white p-5"
                style={{ borderLeftWidth: 4, borderLeftColor: "#22C55E", shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
              >
                <View className="h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100">
                  {item.book?.coverUrl ? (
                    <OptimizedImage src={item.book.coverUrl} sizePreset="thumbnail" alt="" style={{ width: "100%", height: "100%" }} />
                  ) : (
                    <BookOpen size={32} color="#D1D5DB" />
                  )}
                </View>
                <View className="min-w-0 flex-1 justify-between py-1">
                  <View>
                    <Text numberOfLines={1} className="text-lg font-bold leading-tight text-gray-900">
                      {readBookTitle(item) || "제목 없음"}
                    </Text>
                    <Text numberOfLines={1} className="mt-1 text-sm text-gray-400">
                      {item.isChallenge ? "오늘의 독서 챌린지" : item.book?.author || "저자 미상"}
                    </Text>
                  </View>
                  <View className="mt-3">
                    <View className="mb-3 flex-row flex-wrap items-center gap-3">
                      {item.rating ? (
                        <View className="flex-row items-center gap-1 rounded-lg border border-yellow-100 bg-yellow-50 px-2 py-0.5">
                          <Star size={14} color="#FACC15" fill="#FACC15" />
                          <Text className="text-xs font-black text-yellow-700">{item.rating}</Text>
                        </View>
                      ) : null}
                      {item.difficultyRating && diff ? (
                        <View className={`rounded-lg px-2.5 py-1 ${diff.bg}`}>
                          <Text className={`text-[10px] font-black uppercase tracking-wider ${diff.text}`}>{item.difficultyRating}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-[11px] font-bold text-gray-400">{formatKoreanDate(item.readDate)} 읽음</Text>
                  </View>
                </View>
              </View>
            );
          })
        ) : (
          <EmptyState icon={BookMarked} title="아직 읽은 책이 없어요" description="아이와 함께 책을 읽고 기록을 남겨보세요!" />
        )}
      </View>
    </BottomSheet>
  );
}
