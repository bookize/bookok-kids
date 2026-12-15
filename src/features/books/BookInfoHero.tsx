import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Bookmark, BookOpen, Check, ChevronDown } from "lucide-react-native";
import type { Book } from "@shared/types";
import { getOptimizedImageUrl } from "@shared/lib/image-utils";
import { LOAN_STATE_META, type LoanState } from "./libraryStatus";
import Yes24PurchaseButton from "./Yes24PurchaseButton";

interface BookInfoHeroProps {
  book: Book;
  /** 등록한 도서관 기준 대표 대출 상태. null 이면 배지를 숨깁니다. */
  loanState: LoanState | null;
  isScrapped: boolean;
  isRead: boolean;
  onScrap: () => void;
  onMarkRead: () => void;
}

/** 모바일 도서 정보 상단: 대출 상태 배지 & 작은 구매하기 버튼, 하단에 돋보이는 저장/읽었어요 액션 */
export default function BookInfoHero({ book, loanState, isScrapped, isRead, onScrap, onMarkRead }: BookInfoHeroProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const cover = getOptimizedImageUrl(book.imgsrc, "detail");
  const hasDetail = !!(book.description || book.toc);

  return (
    <View className="relative overflow-hidden px-5 pb-6 pt-8">
      {/* 표지를 흐리게 깔고 아래로 갈수록 흰색으로 */}
      {cover ? (
        <Image
          source={{ uri: cover }}
          blurRadius={40}
          contentFit="cover"
          accessible={false}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.3, transform: [{ scale: 1.25 }] }}
        />
      ) : null}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.4)", "#FFFFFF"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View className="flex-row gap-5">
        <Image
          source={cover ? { uri: cover } : undefined}
          accessibilityLabel={book.title}
          contentFit="cover"
          cachePolicy="memory-disk"
          style={{ height: 193, width: 148, borderRadius: 9, borderWidth: 1, borderColor: "#E7E7E7", backgroundColor: "#F3F4F6" }}
        />

        <View className="min-w-0 flex-1 gap-3.5 pt-1">
          <View className="flex-row items-center justify-between gap-2">
            {loanState ? (
              <View className={`h-[27px] justify-center rounded-full px-2.5 ${LOAN_STATE_META[loanState].badge}`}>
                <Text className="text-[14px] font-bold text-white">{LOAN_STATE_META[loanState].label}</Text>
              </View>
            ) : (
              <View />
            )}

            {/* 소형 구매하기 버튼 */}
            {book.purchaseUrl ? <Yes24PurchaseButton url={book.purchaseUrl} variant="compact" bookId={String(book.bookid || book.id)} /> : null}
          </View>

          <View>
            <Text className="text-[20px] font-bold leading-snug text-[#0F172A]">{book.title}</Text>
            <View className="mt-2 flex-row items-center gap-1.5">
              <Text numberOfLines={1} className="shrink text-[12px] font-medium text-[#2A2A2A]">
                {book.author}
              </Text>
              {book.publisher ? (
                <>
                  <View className="h-2 w-px bg-[#A8A8A8]" />
                  <Text numberOfLines={1} className="shrink text-[12px] font-medium text-[#2A2A2A]">
                    {book.publisher}
                  </Text>
                </>
              ) : null}
            </View>
          </View>

          <View className="border-t border-[#E3E3E3] pt-2">
            <Pressable
              onPress={() => hasDetail && setDetailOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityState={{ expanded: detailOpen }}
              className="flex-row w-full items-center justify-between min-h-11"
            >
              <View>
                <Text className="text-[14px] font-semibold text-black">책 정보 · 줄거리</Text>
                <Text className="mt-1 text-[12px] font-medium text-[#969696]">
                  장르 <Text className="text-[#454545]">{"  "}{book.category}</Text>
                </Text>
              </View>
              {hasDetail ? (
                <View style={{ transform: [{ rotate: detailOpen ? "180deg" : "0deg" }] }}>
                  <ChevronDown size={16} color="#6D6D6D" />
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>
      </View>

      {detailOpen ? (
        <View className="mt-5 gap-4 rounded-[8px] bg-white/80 p-4">
          {book.description ? <Text className="text-[13px] leading-relaxed text-[#2A2A2A]">{book.description}</Text> : null}
          {book.toc ? (
            <View>
              <Text className="mb-1.5 text-[12px] font-bold text-gray-400">목차</Text>
              <ScrollView style={{ maxHeight: 192 }} nestedScrollEnabled>
                <Text className="text-[12px] leading-relaxed text-gray-600">{book.toc.replace(/<[^>]*>?/gm, "")}</Text>
              </ScrollView>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 돋보이는 저장 & 읽었어요 주요 액션 버튼 */}
      <View className="mt-5 flex-row items-center gap-2.5">
        <Pressable
          onPress={onScrap}
          accessibilityRole="button"
          accessibilityLabel={isScrapped ? "저장 취소" : "저장하기"}
          accessibilityState={{ selected: isScrapped }}
          className={`flex-row h-12 flex-1 items-center justify-center gap-2 rounded-2xl border active:scale-[0.98] ${
            isScrapped ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white/95"
          }`}
        >
          <Bookmark size={18} color={isScrapped ? "#F59E0B" : "#9CA3AF"} fill={isScrapped ? "#F59E0B" : "none"} />
          <Text className={`text-[14px] font-bold ${isScrapped ? "text-amber-700" : "text-gray-700"}`}>{isScrapped ? "저장됨" : "저장"}</Text>
        </Pressable>

        <Pressable
          onPress={onMarkRead}
          accessibilityRole="button"
          accessibilityLabel={isRead ? "읽은 책" : "읽었어요"}
          accessibilityState={{ selected: isRead }}
          className={`flex-row h-12 items-center justify-center gap-2 rounded-2xl active:scale-[0.98] ${isRead ? "border border-green-500 bg-green-50" : "bg-cta"}`}
          style={{ flex: 1.4 }}
        >
          {isRead ? <Check size={18} strokeWidth={2.5} color="#15803D" /> : <BookOpen size={18} color="#FFFFFF" />}
          <Text className={`text-[14px] font-bold ${isRead ? "text-green-700" : "text-white"}`}>{isRead ? "읽은 책" : "읽었어요"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
