import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Star } from "lucide-react-native";
import type { ReviewListResponse } from "@shared/api/schema";

const INITIAL_VISIBLE = 2;
const DISTRIBUTION_ROWS = [5, 4, 3] as const;
const DOT_COUNT = 10;

const stars = (rating: number) => "★".repeat(rating) + "☆".repeat(5 - rating);
const formatDate = (iso: string) => iso.slice(0, 10).replace(/-/g, ".");

interface ReviewSectionProps {
  /** 서평 목록과 책 전체 기준 평균·건수·별점 분포(서버 계산) */
  data: ReviewListResponse | null;
  isLoggedIn: boolean;
  onLogin: () => void;
  /** 성공하면 true */
  onSubmit: (rating: number, text: string) => Promise<boolean>;
}

/** 독자 리뷰: 평균/분포, 리뷰 목록(2개 + 더보기), 작성 폼 */
export default function ReviewSection({ data, isLoggedIn, onLogin, onSubmit }: ReviewSectionProps) {
  const reviews = useMemo(() => data?.items ?? [], [data]);
  const [expanded, setExpanded] = useState(false);
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const countByScore = new Map<number, number>((data?.ratingCounts ?? []).map((r) => [r.rating, r.count]));
    return { count: data?.totalCount ?? 0, average: data?.averageRating ?? 0, countByScore };
  }, [data]);

  const visible = expanded ? reviews : reviews.slice(0, INITIAL_VISIBLE);
  const canSubmit = !!rating && !!text.trim() && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    const ok = await onSubmit(rating, text.trim());
    setSubmitting(false);
    if (ok) {
      setRating(0);
      setText("");
      setWriting(false);
    }
  };

  return (
    <View className="px-5 py-6">
      <Text className="text-[18px] font-bold text-black">독자 리뷰</Text>
      <Text className="mt-1 mb-4 text-[12px] font-medium text-black">이 책을 읽은 독자들의 생생한 후기</Text>

      {stats.count > 0 ? (
        <>
          <View className="flex-row items-center justify-between rounded-[8px] bg-[#F8F8F8] p-[17px]">
            <View className="gap-1">
              <Text className="text-[24px] font-bold text-[#00AD31]">{stats.average.toFixed(1)}</Text>
              <Text className="text-[13px] font-medium text-[#01C950]">{stars(Math.round(stats.average))}</Text>
              <Text className="text-[10px] font-medium text-black">총 {stats.count}개 리뷰</Text>
            </View>
            <View className="items-end gap-1">
              {DISTRIBUTION_ROWS.map((score) => {
                const filled = Math.round(((stats.countByScore.get(score) ?? 0) / stats.count) * DOT_COUNT);
                return (
                  <Text key={score} className="text-[10px] font-medium text-black">{`${score}점  ${"●".repeat(filled)}${"○".repeat(DOT_COUNT - filled)}`}</Text>
                );
              })}
            </View>
          </View>

          <View className="mt-4 gap-4">
            {visible.map((review) => {
              const nickname = review.nickname || "사용자";
              return (
                <View key={review.id} className="gap-2 rounded-[8px] bg-[#F8F8F8] p-[17px]">
                  <View className="flex-row items-center gap-2">
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-gray-200" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      <Text className="text-[13px] font-bold text-gray-500">{nickname.charAt(0)}</Text>
                    </View>
                    <View className="gap-0.5">
                      <Text className="text-[13px] font-bold text-black">{nickname}</Text>
                      <Text className="text-[10px] font-medium text-black">{formatDate(review.createdAt)}</Text>
                    </View>
                  </View>
                  <Text className="text-[12px] font-medium text-[#01C950]">{stars(review.rating ?? 0)}</Text>
                  <Text className="text-[13px] font-medium text-black">{review.reviewText}</Text>
                </View>
              );
            })}
          </View>

          {!expanded && reviews.length > INITIAL_VISIBLE ? (
            <Pressable onPress={() => setExpanded(true)} accessibilityRole="button" className="mt-4 w-full rounded-[5px] bg-[#00AD31] py-3 items-center active:opacity-90">
              <Text className="text-[13px] font-bold text-white">리뷰 더보기</Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <Text className="rounded-[8px] bg-[#F8F8F8] py-8 text-center text-[13px] font-medium text-gray-400 overflow-hidden">아직 작성된 리뷰가 없어요. 첫 리뷰를 남겨주세요!</Text>
      )}

      {/* 리뷰 작성 (디자인 외 기능: 기존 작성 기능 유지) */}
      <View className="mt-4">
        {!isLoggedIn ? (
          <Pressable onPress={onLogin} accessibilityRole="button" className="w-full rounded-[5px] border border-[#00AD31] py-3 items-center">
            <Text className="text-[13px] font-bold text-[#00AD31]">로그인하고 리뷰 작성하기</Text>
          </Pressable>
        ) : !writing ? (
          <Pressable onPress={() => setWriting(true)} accessibilityRole="button" className="w-full rounded-[5px] border border-[#00AD31] py-3 items-center">
            <Text className="text-[13px] font-bold text-[#00AD31]">리뷰 작성하기</Text>
          </Pressable>
        ) : (
          <View className="rounded-[8px] bg-[#F8F8F8] p-[17px]">
            <View className="mb-3 flex-row gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => setRating(star)} accessibilityRole="button" accessibilityLabel={`${star}점`} hitSlop={8}>
                  <Star size={24} color={rating >= star ? "#FACC15" : "#D1D5DB"} fill={rating >= star ? "#FACC15" : "none"} />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="이 책에 대한 평을 남겨주세요..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              accessibilityLabel="리뷰 내용"
              className="mb-3 w-full min-h-[72px] rounded-[8px] border border-gray-200 bg-white p-3 text-[13px] text-gray-900"
            />
            <View className="flex-row gap-2">
              <Pressable onPress={() => setWriting(false)} accessibilityRole="button" className="flex-1 rounded-[5px] border border-gray-300 py-2.5 items-center">
                <Text className="text-[13px] font-bold text-gray-500">취소</Text>
              </Pressable>
              <Pressable
                onPress={handleSubmit}
                disabled={!canSubmit}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
                className={`flex-1 rounded-[5px] py-2.5 items-center ${canSubmit ? "bg-[#00AD31]" : "bg-gray-200"}`}
              >
                <Text className={`text-[13px] font-bold ${canSubmit ? "text-white" : "text-gray-400"}`}>{submitting ? "등록 중..." : "등록"}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
