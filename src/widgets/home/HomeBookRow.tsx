import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { Book } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";
import BookRating from "@shared/ui/BookRating";
import Skeleton from "@shared/ui/Skeleton";
import { trackEvent } from "@shared/lib/analytics";

const CARD_SHADOW = { shadowColor: "#000", shadowOpacity: 0.02, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } } as const;

interface HomeBookRowProps {
  books: Book[];
  loading: boolean;
  /** 불러오기에 실패했는지(빈 결과와 구분) */
  failed: boolean;
  onRetry: () => void;
  /** 분석 이벤트 source (home_custom / home_librarian / home_award) */
  source: string;
  /** 카드 테두리 className */
  borderClassName?: string;
}

/** 홈 가로 스크롤 도서 카드 줄(136px 카드, 로딩 시 4개 스켈레톤) */
export default function HomeBookRow({ books, loading, failed, onRetry, source, borderClassName = "border-gray-100" }: HomeBookRowProps) {
  const router = useRouter();

  if (!loading && books.length === 0) {
    return (
      <View className="mx-5 min-h-[120px] items-center justify-center gap-3 rounded-[24px] border border-gray-100 bg-white p-5">
        <Text className="text-center text-xs font-bold text-gray-500">{failed ? "추천 도서를 불러오지 못했어요." : "지금은 보여드릴 추천 도서가 없어요."}</Text>
        {failed ? (
          <Pressable onPress={onRetry} accessibilityRole="button" className="min-h-11 justify-center rounded-full border border-gray-200 bg-white px-5 active:bg-gray-50">
            <Text className="text-xs font-black text-cta">다시 시도</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-4 py-1 px-5">
      {loading
        ? Array.from({ length: 4 }).map((_, i) => (
            <View key={i} className="bg-white rounded-[24px] p-3 border border-gray-100 w-[136px]">
              <Skeleton className="w-full h-[150px] bg-gray-150 rounded-[16px] mb-2" />
              <Skeleton className="h-3 bg-gray-150 rounded w-4/5 mb-1" />
              <Skeleton className="h-2.5 bg-gray-150 rounded w-3/5" />
            </View>
          ))
        : books.map((book, idx) => (
            <Pressable
              key={idx}
              onPress={() => {
                trackEvent("book_card_click", {
                  source,
                  book_id: String(book.id),
                  position: idx + 1,
                });
                router.push({ pathname: "/book", params: { id: String(book.id) } });
              }}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              className={`bg-white rounded-[24px] p-3 border w-[136px] active:scale-[0.97] ${borderClassName}`}
              style={CARD_SHADOW}
            >
              <View className="w-full h-[150px] rounded-[16px] overflow-hidden mb-2.5 border border-gray-50">
                <OptimizedImage src={book.coverUrl} alt={book.title} sizePreset="thumbnail" style={{ width: "100%", height: "100%" }} />
              </View>
              <Text numberOfLines={1} className="font-extrabold text-xs text-gray-900 tracking-tight mb-0.5">
                {book.title}
              </Text>
              <Text numberOfLines={1} className="text-[10px] text-gray-400 font-bold tracking-tight mb-1">
                {book.author} / {book.publisher}
              </Text>
              <BookRating rating={book.rating} iconSize={10} className="text-[11px]" />
            </Pressable>
          ))}
    </ScrollView>
  );
}

interface SortPillsProps {
  value: "latest" | "popular";
  onChange: (v: "latest" | "popular") => void;
}

/** 인기순/최신순 필터 칩 */
export function SortPills({ value, onChange }: SortPillsProps) {
  return (
    <View className="flex-row gap-2 px-5">
      {(["popular", "latest"] as const).map((type) => {
        const active = value === type;
        return (
          <Pressable
            key={type}
            onPress={() => onChange(type)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 8, bottom: 8 }}
            className={`px-3 py-1.5 rounded-full border ${active ? "bg-ink border-ink" : "bg-white border-gray-150"}`}
          >
            <Text className={`text-xs ${active ? "text-white font-black" : "text-gray-400 font-bold"}`}>{type === "popular" ? "인기순" : "최신순"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
