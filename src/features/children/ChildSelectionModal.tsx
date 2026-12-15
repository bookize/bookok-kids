import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ArrowRight, BookOpen, Check, ChevronLeft, Clock, Star, User, X } from "lucide-react-native";
import type { Child } from "@shared/types";
import { getAgeGroupQuestions } from "@shared/utils/reading";

interface ReadingRecordData {
  rating?: number;
  difficulty_rating?: "쉬움" | "적당" | "어려움";
  reading_time_minutes?: number;
  observations?: { [key: string]: string };
}

interface ChildSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  childrenList: Child[];
  onSelect: (childId: string, recordData?: ReadingRecordData) => void;
}

const RATING_TEXT: Record<number, string> = { 5: "정말 좋아했어요! 🎉", 4: "재미있게 읽었어요!", 3: "보통이었어요", 2: "별로였어요", 1: "안 맞았어요" };

const difficultyOptions: { value: "쉬움" | "적당" | "어려움"; label: string; emoji: string }[] = [
  { value: "쉬움", label: "쉬웠어요", emoji: "😊" },
  { value: "적당", label: "적당했어요", emoji: "🙂" },
  { value: "어려움", label: "어려웠어요", emoji: "🤔" },
];

/** 독서 기록: 누가 읽었는지 고르고 별점·난이도·시간·관찰 기록 입력 */
export default function ChildSelectionModal({ isOpen, onClose, childrenList, onSelect }: ChildSelectionModalProps) {
  const [step, setStep] = useState<"select" | "record">("select");
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const [rating, setRating] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<"쉬움" | "적당" | "어려움" | null>(null);
  const [readingTime, setReadingTime] = useState<string>("");
  const [observations, setObservations] = useState<{ [key: string]: string }>({});
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleChildClick = (childId: string) => {
    setSelectedChildId(childId);
    setStep("record");
    // 입력값 초기화
    setRating(0);
    setDifficulty(null);
    setReadingTime("");
    setObservations({});
    setShowAdvanced(false);
  };

  const handleBack = () => {
    setStep("select");
    setSelectedChildId(null);
  };

  const handleSubmit = () => {
    if (!selectedChildId) return;
    const recordData: ReadingRecordData = {};
    if (rating > 0) recordData.rating = rating;
    if (difficulty) recordData.difficulty_rating = difficulty;
    if (readingTime && parseInt(readingTime) > 0) recordData.reading_time_minutes = parseInt(readingTime);
    if (Object.keys(observations).length > 0) recordData.observations = observations;

    onSelect(selectedChildId, recordData);

    setStep("select");
    setSelectedChildId(null);
    setRating(0);
    setDifficulty(null);
    setReadingTime("");
    setObservations({});
  };

  const selectedChild = childrenList.find((c) => c.id === selectedChildId);
  const questions = selectedChild ? getAgeGroupQuestions(selectedChild.age) : [];

  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center p-4">
        <Pressable className="absolute inset-0 bg-black/50" onPress={onClose} accessibilityLabel="닫기" />
        <View className="w-full max-w-md rounded-3xl bg-white" style={{ maxHeight: "90%" }}>
          <ScrollView contentContainerClassName="p-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View className="mb-6 flex-row items-center justify-between">
              {step === "record" ? (
                <Pressable onPress={handleBack} accessibilityRole="button" accessibilityLabel="뒤로" className="-ml-2 h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
                  <ChevronLeft size={24} color="#6B7280" />
                </Pressable>
              ) : (
                <Text className="text-xl font-bold text-gray-900">누가 읽었나요?</Text>
              )}

              {step === "record" ? <Text className="text-xl font-bold text-gray-900">독서 기록</Text> : null}

              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
                <X size={24} color="#6B7280" />
              </Pressable>
            </View>

            {step === "select" ? (
              <View className="gap-3">
                {childrenList.map((child) => (
                  <Pressable
                    key={child.id}
                    onPress={() => handleChildClick(child.id)}
                    accessibilityRole="button"
                    className="w-full flex-row items-center gap-4 rounded-xl border border-gray-100 p-4 active:border-green-200 active:bg-green-50"
                  >
                    <View className="h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                      <User size={24} color="#9CA3AF" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-bold text-gray-900">{child.name}</Text>
                      <Text className="text-sm text-gray-500">{child.age}세</Text>
                    </View>
                    <ArrowRight size={20} color="#16A34A" />
                  </Pressable>
                ))}

                {childrenList.length === 0 ? (
                  <View className="items-center py-8">
                    <Text className="text-gray-500">등록된 자녀 프로필이 없습니다.</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View className="gap-6">
                {/* 별점 */}
                <View>
                  <View className="mb-3 flex-row items-center">
                    <Star size={16} color="#EAB308" />
                    <Text className="ml-1 text-sm font-bold text-gray-700">아이가 이 책을 얼마나 좋아했나요?</Text>
                  </View>
                  <View className="flex-row justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable key={star} onPress={() => setRating(star)} accessibilityRole="button" accessibilityLabel={`${star}점`} className="p-2 active:scale-110">
                        <Star size={32} color={rating >= star ? "#FACC15" : "#D1D5DB"} fill={rating >= star ? "#FACC15" : "none"} />
                      </Pressable>
                    ))}
                  </View>
                  {rating > 0 ? <Text className="mt-2 text-center text-sm text-gray-500">{RATING_TEXT[rating]}</Text> : null}
                </View>

                {/* 난이도 */}
                <View>
                  <View className="mb-3 flex-row items-center">
                    <BookOpen size={16} color="#3B82F6" />
                    <Text className="ml-1 text-sm font-bold text-gray-700">책의 난이도는 어땠나요?</Text>
                  </View>
                  <View className="flex-row gap-2">
                    {difficultyOptions.map((option) => {
                      const active = difficulty === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          onPress={() => setDifficulty(option.value)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          className={`flex-1 items-center rounded-xl border-2 p-3 ${active ? "border-green-500 bg-green-50" : "border-gray-200"}`}
                        >
                          <Text className="mb-1 text-2xl">{option.emoji}</Text>
                          <Text className={`text-xs font-bold ${active ? "text-green-700" : "text-gray-600"}`}>{option.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* 독서 시간 */}
                <View>
                  <View className="mb-2 flex-row items-center">
                    <Clock size={16} color="#A855F7" />
                    <Text className="ml-1 text-sm font-bold text-gray-700">읽는 데 얼마나 걸렸나요? (선택)</Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <TextInput
                      value={readingTime}
                      onChangeText={(t) => setReadingTime(t.replace(/[^0-9]/g, ""))}
                      placeholder="0"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      className="w-24 rounded-xl border border-gray-200 p-3 text-center font-bold text-gray-900"
                    />
                    <Text className="font-medium text-gray-500">분</Text>
                    <View className="ml-auto flex-row gap-1">
                      {[10, 20, 30].map((min) => (
                        <Pressable key={min} onPress={() => setReadingTime(String(min))} accessibilityRole="button" className="min-h-11 justify-center rounded-lg bg-gray-100 px-3 active:bg-gray-200">
                          <Text className="text-xs font-bold text-gray-600">{min}분</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>

                {/* 상세 관찰 기록(접기) */}
                <View>
                  <Pressable onPress={() => setShowAdvanced(!showAdvanced)} accessibilityRole="button" className="w-full items-center border-t border-gray-100 py-3">
                    <Text className="text-sm font-bold text-gray-500">{showAdvanced ? "▲ 상세 관찰 기록 숨기기" : "▼ 상세 관찰 기록 추가하기 (AI 분석 정확도 향상)"}</Text>
                  </Pressable>

                  {showAdvanced ? (
                    <View className="mt-4 gap-4 rounded-2xl bg-blue-50/50 p-4">
                      <Text className="text-xs font-medium text-blue-700">
                        {selectedChild?.name}(만 {selectedChild?.age}세)에게 맞는 관찰 질문입니다.
                      </Text>
                      {questions.map((q) => (
                        <View key={q.id}>
                          <Text className="mb-2 text-sm font-bold text-gray-700">{q.label}</Text>
                          <TextInput
                            value={observations[q.id] || ""}
                            onChangeText={(t) => setObservations((prev) => ({ ...prev, [q.id]: t }))}
                            placeholder={q.placeholder}
                            placeholderTextColor="#9CA3AF"
                            className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900"
                          />
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>

                <Pressable
                  onPress={handleSubmit}
                  accessibilityRole="button"
                  className="w-full flex-row items-center justify-center gap-2 rounded-xl bg-green-600 py-4 active:bg-green-700"
                  style={{ shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
                >
                  <Check size={20} color="#FFFFFF" />
                  <Text className="font-bold text-white">기록 저장하기</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
