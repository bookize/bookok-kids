import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Award, Check, X } from "lucide-react-native";
import type { AuthUser } from "@shared/lib/firebase";
import type { Child, Profile } from "@shared/types";
import { READING_KING_DAYS, type ReadingChallenge } from "./useReadingChallenge";

const PRESET_REVIEWS = ["재미있게 완독했어요 ⭐", "아이가 또 읽어달래요 👍", "그림이 따뜻하고 예뻐요 🎨", "호기심과 질문이 많아졌어요 💡", "스스로 집중해서 읽었어요 📖"];

interface Props {
  challenge: ReadingChallenge;
  activeChild: Child | null;
  user: AuthUser | null;
  userProfile: Profile | null;
}

/** 독서 챌린지 모달: 연속 독서일, 뱃지, 랭킹, 오늘 기록 입력 */
export default function ReadingChallengeModal({ challenge, activeChild, user, userProfile }: Props) {
  const insets = useSafeAreaInsets();
  const {
    isChallengeModalOpen,
    closeChallengeModal,
    consecutiveDays,
    hasReadToday,
    showCongrats,
    challengeBookTitle,
    setChallengeBookTitle,
    challengeReview,
    setChallengeReview,
    quickPickBooks,
    submitChallenge,
  } = challenge;

  const parentName = userProfile?.nickname || (user?.user_metadata?.name as string | undefined) || "학부모";
  const activeUserLabel = activeChild ? `${activeChild.name} (나)` : user ? `${parentName} 부모님 (나)` : "게스트 (나)";
  const rankings = [
    { name: "독서왕 민준이 👑", days: 12 },
    { name: "책벌레 은서 🌱", days: 9 },
    { name: activeUserLabel, days: consecutiveDays, isMe: true },
    { name: "책사랑 민지 📚", days: 6 },
    { name: "성실한 지율이 🔥", days: 4 },
  ].sort((a, b) => b.days - a.days);

  const sproutOn = consecutiveDays >= 3;
  const kingOn = consecutiveDays >= READING_KING_DAYS;

  return (
    <Modal visible={isChallengeModalOpen} transparent animationType="fade" onRequestClose={closeChallengeModal} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 items-center justify-center px-4"
        style={{ paddingTop: 16 + insets.top, paddingBottom: 16 + insets.bottom }}
      >
        <Pressable className="absolute inset-0 bg-black/60" onPress={closeChallengeModal} accessibilityLabel="닫기" accessibilityRole="button" />
        <View accessibilityViewIsModal className="bg-white rounded-[32px] w-full max-w-sm max-h-full overflow-hidden" style={{ shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 24, elevation: 12 }}>
          <ScrollView contentContainerClassName="p-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View className="items-center mt-2 mb-4">
              <View className="bg-green-50 border border-green-100 px-3 py-1 rounded-full">
                <Text className="text-[10px] font-black text-cta uppercase tracking-wider">독서 챌린지</Text>
              </View>
              <Text className="text-lg font-black text-gray-900 mt-3">{activeChild ? `${activeChild.name}의 독서 여정` : "자녀 독서 여정"}</Text>
              <Text className="text-xs text-gray-400 font-bold mt-1">매일 독서하고 멋진 타이틀 뱃지를 수집해보세요!</Text>
            </View>

            {/* 진행 현황 */}
            <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100 items-center mb-4 overflow-hidden">
              <Text className="text-3xl mb-1">🔥</Text>
              <Text className="text-2xl font-black text-gray-900">{consecutiveDays}일 연속</Text>
              <Text className="text-xs font-bold text-gray-400 mt-1">{kingOn ? "주간 목표를 달성했습니다!" : "꾸준히 책을 읽고 있어요!"}</Text>

              <View className="w-full bg-gray-200 h-2 rounded-full mt-3 overflow-hidden">
                <LinearGradient
                  colors={["#22C55E", "#34D399"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ height: "100%", width: `${Math.min((consecutiveDays / 7) * 100, 100)}%` }}
                />
              </View>
              <View className="flex-row justify-between w-full mt-1">
                <Text className="text-[10px] text-gray-400 font-bold">0일</Text>
                <Text className="text-[10px] text-gray-400 font-bold">{READING_KING_DAYS}일 목표 (독서왕)</Text>
              </View>
            </View>

            {/* 뱃지 */}
            <View className="flex-row gap-3 mb-4">
              <View className={`flex-1 p-3 rounded-2xl border items-center ${sproutOn ? "bg-emerald-50/50 border-emerald-100" : "bg-gray-50/50 border-gray-100"}`}>
                <Text className={`text-2xl mb-1.5 ${sproutOn ? "" : "opacity-30"}`}>🌱</Text>
                <Text className={`text-[11px] font-black ${sproutOn ? "text-emerald-800" : "text-gray-300"}`}>새싹 독서가</Text>
                <Text className="text-[9px] font-bold text-gray-400 mt-0.5">3일 연속 달성</Text>
              </View>
              <View className={`flex-1 p-3 rounded-2xl border items-center overflow-hidden ${kingOn ? "bg-amber-50/50 border-amber-200" : "bg-gray-50/50 border-gray-100"}`}>
                {kingOn ? <View className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber-500" /> : null}
                <Text className={`text-2xl mb-1.5 ${kingOn ? "" : "opacity-30"}`}>👑</Text>
                <Text className={`text-[11px] font-black ${kingOn ? "text-amber-800" : "text-gray-300"}`}>독서왕</Text>
                <Text className="text-[9px] font-bold text-gray-400 mt-0.5">{READING_KING_DAYS}일 연속 달성</Text>
              </View>
            </View>

            {/* 랭킹 */}
            <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-4">
              <View className="flex-row items-center gap-1 mb-3">
                <Award size={14} color="#F59E0B" />
                <Text className="text-xs font-black text-gray-800">실시간 챌린지 랭킹 (참여일수 기준)</Text>
              </View>
              <View className="gap-1.5">
                {rankings.map((rank, index) => (
                  <View
                    key={index}
                    className={`flex-row items-center justify-between p-1.5 rounded-xl ${rank.isMe ? "border" : ""}`}
                    style={rank.isMe ? { backgroundColor: "rgba(22,163,74,0.1)", borderColor: "rgba(22,163,74,0.2)" } : undefined}
                  >
                    <View className="flex-row items-center gap-2">
                      <Text
                        className={`w-4 text-center text-xs ${
                          index === 0 ? "text-amber-500 font-black" : index === 1 ? "text-slate-400 font-bold" : index === 2 ? "text-amber-700 font-bold" : "text-gray-400 font-bold"
                        }`}
                      >
                        {index + 1}
                      </Text>
                      <Text numberOfLines={1} className={`max-w-[120px] text-xs ${rank.isMe ? "font-black text-green-700" : "text-gray-500"}`}>
                        {rank.name}
                      </Text>
                    </View>
                    <Text className={`text-xs font-bold ${rank.isMe ? "text-green-700" : "text-gray-500"}`}>{rank.days}일째</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 기록 입력 */}
            {!hasReadToday ? (
              <View className="gap-3.5 mb-4">
                <View>
                  <Text className="text-[10px] font-black text-gray-400 mb-1">읽은 책 제목</Text>
                  <TextInput
                    value={challengeBookTitle}
                    onChangeText={setChallengeBookTitle}
                    placeholder="어떤 책을 함께 읽으셨나요?"
                    placeholderTextColor="#9CA3AF"
                    accessibilityLabel="읽은 책 제목"
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-xs font-bold text-gray-900"
                  />
                  {/* 찜/최근 읽은 책 빠른 선택 */}
                  {quickPickBooks.length > 0 ? (
                    <View className="mt-1.5">
                      <Text className="text-[9.5px] font-black text-gray-400 mb-1">📌 내 서재/찜한 책에서 빠른 선택</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 py-0.5">
                        {quickPickBooks.map((title, i) => (
                          <Pressable
                            key={i}
                            onPress={() => setChallengeBookTitle(title)}
                            accessibilityRole="button"
                            className="px-2.5 py-1 rounded-full bg-green-50/80 border border-green-200/60 active:scale-95"
                          >
                            <Text className="text-[10px] font-bold text-green-800">{title}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                </View>

                <View>
                  <Text className="text-[10px] font-black text-gray-400 mb-1">짧은 독서 소감</Text>
                  <TextInput
                    value={challengeReview}
                    onChangeText={setChallengeReview}
                    placeholder="아이가 책을 읽고 어떤 반응이나 소감을 보였나요?"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                    accessibilityLabel="짧은 독서 소감"
                    className="w-full min-h-[52px] bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-xs font-medium text-gray-900"
                  />
                  {/* 자주 쓰는 소감 */}
                  <View className="mt-1.5">
                    <Text className="text-[9.5px] font-black text-gray-400 mb-1">💬 자주 쓰는 소감</Text>
                    <View className="flex-row flex-wrap gap-1">
                      {PRESET_REVIEWS.map((preset) => (
                        <Pressable key={preset} onPress={() => setChallengeReview(preset)} accessibilityRole="button" className="px-2 py-0.5 rounded-lg bg-gray-100 active:bg-gray-200">
                          <Text className="text-[9.5px] font-bold text-gray-600">{preset}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              <View className="bg-green-50 border border-green-100 rounded-2xl p-3.5 mb-4 gap-1">
                <View className="flex-row items-center gap-1.5">
                  <Check size={14} strokeWidth={3} color="#166534" />
                  <Text className="text-xs font-black text-green-800">오늘 읽은 책 기록 완료!</Text>
                </View>
                <Text className="text-[11px] text-green-700 font-bold leading-relaxed">
                  📖 <Text className="font-black">{challengeBookTitle}</Text>
                  {"\n"}💬 &quot;{challengeReview}&quot;
                </Text>
              </View>
            )}

            {showCongrats ? (
              <View className="bg-amber-50 border border-amber-100 rounded-2xl p-3 items-center mb-4">
                <Text className="text-xl">🎉</Text>
                <Text className="text-xs font-black text-amber-900 mt-1">축하합니다!</Text>
                <Text className="text-[10px] text-amber-700 font-bold mt-0.5 text-center">
                  {READING_KING_DAYS}일 연속 독서 달성으로 <Text className="font-black">&apos;독서왕&apos;</Text> 뱃지를 잠금 해제했습니다!
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={submitChallenge}
              disabled={hasReadToday}
              accessibilityRole="button"
              accessibilityState={{ disabled: hasReadToday }}
              className={`w-full py-3.5 rounded-2xl flex-row items-center justify-center gap-1.5 ${hasReadToday ? "bg-gray-150" : "bg-cta active:scale-[0.98]"}`}
            >
              {hasReadToday ? (
                <>
                  <Check size={16} color="#9CA3AF" />
                  <Text className="font-black text-sm text-gray-400">오늘의 독서 기록 완료</Text>
                </>
              ) : (
                <Text className="font-black text-sm text-white">오늘의 독서 완료하고 뱃지 채우기 📖</Text>
              )}
            </Pressable>
          </ScrollView>

          {/* 닫기 */}
          <Pressable onPress={closeChallengeModal} accessibilityRole="button" accessibilityLabel="닫기" className="absolute top-2 right-2 h-11 w-11 items-center justify-center">
            <View className="p-1.5 bg-gray-100 rounded-full">
              <X size={18} color="#6B7280" />
            </View>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
