import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { LiteracyPrescribedBook } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";
import BookRating from "@shared/ui/BookRating";
import { trackEvent } from "@shared/lib/analytics";
import { CARD_SHADOW } from "./styles";

interface LiteracyReportPrescribedBooksProps {
  books: LiteracyPrescribedBook[];
  childName: string;
  isBalanced: boolean;
  weakestLabel: string;
  weakestShortLabel: string;
}

/** 보완 영역 맞춤 처방 도서 카드 섹션 */
export default function LiteracyReportPrescribedBooks({ books, childName, isBalanced, weakestLabel, weakestShortLabel }: LiteracyReportPrescribedBooksProps) {
  const router = useRouter();
  if (!books || books.length === 0) return null;

  return (
    <View className="bg-white rounded-[32px] border border-emerald-100 p-6" style={CARD_SHADOW}>
      <View className="gap-2 mb-5">
        <View>
          <Text className="text-xs font-black text-[#16A34A]">함께 읽어 볼 만한 책</Text>
          <Text className="text-lg font-black text-ink tracking-tight mt-0.5">
            {isBalanced ? (
              <>{childName}와 함께 읽어 볼 책</>
            ) : (
              <>
                {childName}의 <Text className="text-[#16A34A] underline">{weakestLabel}</Text>을 키워 줄 책
              </>
            )}
          </Text>
        </View>
        <Text className="text-xs font-bold text-gray-500">눌러서 상세 정보와 도서관 대출 현황 확인</Text>
      </View>

      <View className="gap-4">
        {books
          .filter((book) => book.id || book.bookid)
          .map((book, idx) => (
            <Pressable
              key={book.id || idx}
              accessibilityRole="link"
              accessibilityLabel={book.title}
              onPress={() => {
                trackEvent("book_card_click", {
                  source: "literacy_report",
                  book_id: String(book.id || book.bookid),
                  position: idx + 1,
                });
                router.push({ pathname: "/book", params: { id: String(book.id || book.bookid) } });
              }}
              className="bg-[#F9FAFB] active:bg-white rounded-[24px] p-4 border border-gray-100 flex-row gap-4"
            >
              <View className="w-24 h-32 rounded-xl overflow-hidden bg-white border border-gray-100">
                <OptimizedImage src={book.coverUrl || book.imgsrc} alt={book.title} sizePreset="thumbnail" style={{ width: "100%", height: "100%" }} />
                <View className="absolute top-2 left-2 bg-[#2E5A44] px-2.5 py-0.5 rounded-full">
                  <Text className="text-white text-[10px] font-extrabold">{book.prescriptionArea || weakestShortLabel} 관련</Text>
                </View>
              </View>

              <View className="flex-1 justify-between">
                <View>
                  <Text className="font-extrabold text-sm text-ink" numberOfLines={2}>
                    {book.title}
                  </Text>
                  <Text className="text-xs text-gray-500 font-bold mt-1" numberOfLines={1}>
                    {book.author} · {book.publisher}
                  </Text>
                  <Text className="text-xs text-gray-600 font-medium mt-2 leading-relaxed" numberOfLines={2}>
                    {book.prescriptionKeyword ? `'${book.prescriptionKeyword}' 검색 결과에서 골랐어요.` : book.prescriptionReason}
                  </Text>
                </View>

                <View className="mt-3 pt-2.5 border-t border-gray-100 flex-row items-center justify-between">
                  <BookRating rating={book.rating} iconSize={11} className="text-xs" />
                  <View className="flex-row items-center gap-0.5 ml-auto">
                    <Text className="text-xs font-extrabold text-[#16A34A]">상세·도서관 확인</Text>
                    <ArrowUpRight size={13} color="#16A34A" />
                  </View>
                </View>
              </View>
            </Pressable>
          ))}
      </View>
    </View>
  );
}
