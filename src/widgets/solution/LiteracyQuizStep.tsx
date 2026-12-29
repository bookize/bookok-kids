import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Sparkles } from "lucide-react-native";
import { LiteracyPassage, LiteracyQuestion } from "@shared/types";
import { AREA_METADATA } from "@features/literacy/scoring";
import { UNSURE_OPTION } from "@features/literacy/useLiteracyTest";
import { AREA_BADGE, BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface LiteracyQuizStepProps {
  passage: LiteracyPassage;
  question: LiteracyQuestion;
  questionIndex: number;
  questionCount: number;
  selected: number | undefined;
  onSelect: (questionId: string, optionIdx: number) => void;
  onMove: (delta: number) => void;
  onSubmit: () => void;
}

export default function LiteracyQuizStep({ passage, question, questionIndex, questionCount, selected, onSelect, onMove, onSubmit }: LiteracyQuizStepProps) {
  const [showPassage, setShowPassage] = useState(false);
  const isLast = questionIndex === questionCount - 1;
  const answered = typeof selected === "number";
  const area = AREA_METADATA[question.area];
  const badge = AREA_BADGE[question.area] || AREA_BADGE.vocabulary;

  const optionClass = (isSelected: boolean) =>
    `w-full p-4 rounded-2xl flex-row items-start gap-3 ${isSelected ? "bg-[#E8F5E9] border-2 border-[#16A34A]" : "bg-[#F9FAFB] border border-gray-100 active:bg-gray-100"}`;

  return (
    <View className="gap-5">
      <View
        className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden"
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: questionCount, now: questionIndex + 1 }}
      >
        <View className="bg-[#16A34A] h-full rounded-full" style={{ width: `${((questionIndex + 1) / questionCount) * 100}%` }} />
      </View>

      <View className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <Pressable
          onPress={() => setShowPassage((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showPassage }}
          className="w-full px-4 py-3 min-h-11 flex-row items-center justify-between gap-2 bg-emerald-50/50 active:bg-emerald-50"
        >
          <View className="flex-row items-center gap-1.5 flex-1">
            {showPassage ? <EyeOff size={15} color="#2E5A44" /> : <Eye size={15} color="#2E5A44" />}
            <Text className="text-xs font-extrabold text-[#2E5A44] flex-1" numberOfLines={1}>
              📖 지문 다시 보기 ({passage.title})
            </Text>
          </View>
          <Text className="text-xs font-bold text-[#16A34A]">{showPassage ? "접기 ▲" : "펼쳐서 확인하기 ▼"}</Text>
        </Pressable>
        {showPassage && (
          <ScrollView className="bg-white border-t border-gray-100" style={{ maxHeight: 240 }} contentContainerClassName="p-5" nestedScrollEnabled>
            <Text className="text-sm text-gray-700 leading-relaxed">{passage.content}</Text>
          </ScrollView>
        )}
      </View>

      <View className="bg-white rounded-[32px] border border-gray-100 p-6 gap-6" style={CARD_SHADOW}>
        <View>
          <View className="flex-row flex-wrap items-center gap-2 mb-3">
            <View className={`px-3 py-1 rounded-full border ${area ? badge.box : "bg-emerald-50 border-emerald-200"}`}>
              <Text className={`text-xs font-extrabold ${area ? badge.text : "text-emerald-700"}`}>{area?.label || question.area}</Text>
            </View>
            {area?.description ? <Text className="text-xs font-bold text-gray-500 flex-shrink">{area.description}</Text> : null}
          </View>
          <Text className="text-lg font-black text-ink leading-snug" accessibilityRole="header">
            Q{questionIndex + 1}. {question.question}
          </Text>
        </View>

        <View className="gap-3" accessibilityRole="radiogroup" accessibilityLabel={`문항 ${questionIndex + 1} 보기`}>
          {question.options.map((opt, oIdx) => {
            const isSelected = selected === oIdx;
            return (
              <Pressable
                key={oIdx}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => onSelect(question.id, oIdx)}
                className={optionClass(isSelected)}
              >
                <View className={`w-7 h-7 rounded-full items-center justify-center mt-0.5 ${isSelected ? "bg-[#16A34A]" : "bg-white border border-gray-200"}`}>
                  <Text className={`text-xs font-black ${isSelected ? "text-white" : "text-gray-500"}`}>{oIdx + 1}</Text>
                </View>
                <Text className={`text-sm font-bold leading-relaxed flex-1 ${isSelected ? "text-ink" : "text-gray-800"}`}>{opt}</Text>
              </Pressable>
            );
          })}

          {/* 찍지 않고 솔직하게 모른다고 표시할 수 있게 한다 (오답으로 채점되지만 기록은 구분됨) */}
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected === UNSURE_OPTION }}
            onPress={() => onSelect(question.id, UNSURE_OPTION)}
            className={`w-full p-3 rounded-2xl items-center justify-center min-h-11 border-dashed ${
              selected === UNSURE_OPTION ? "bg-[#E8F5E9] border-2 border-[#16A34A]" : "bg-[#F9FAFB] border border-gray-200 active:bg-gray-100"
            }`}
          >
            <Text className="text-sm font-bold text-gray-600 text-center">🤔 잘 모르겠어요</Text>
          </Pressable>
        </View>

        <View className="flex-row items-center justify-between gap-3 pt-4 border-t border-gray-100">
          <Pressable
            disabled={questionIndex === 0}
            onPress={() => onMove(-1)}
            accessibilityRole="button"
            accessibilityState={{ disabled: questionIndex === 0 }}
            className={`px-5 py-3.5 rounded-2xl border border-gray-200 flex-row items-center gap-1 active:bg-gray-50 ${questionIndex === 0 ? "opacity-40" : ""}`}
          >
            <ChevronLeft size={16} color="#4B5563" />
            <Text className="text-xs font-extrabold text-gray-600">이전 문항</Text>
          </Pressable>

          {!isLast ? (
            <Pressable
              disabled={!answered}
              onPress={() => onMove(1)}
              accessibilityRole="button"
              accessibilityState={{ disabled: !answered }}
              className={`flex-1 px-7 py-3.5 rounded-2xl flex-row items-center justify-center gap-1 ${answered ? "bg-[#2E5A44] active:bg-[#1E3F2F]" : "bg-gray-200"}`}
            >
              <Text className={`text-xs font-black ${answered ? "text-white" : "text-gray-500"}`}>다음 문항</Text>
              <ChevronRight size={16} color={answered ? "#fff" : "#6B7280"} />
            </Pressable>
          ) : (
            <Pressable
              disabled={!answered}
              onPress={onSubmit}
              accessibilityRole="button"
              accessibilityState={{ disabled: !answered }}
              className={`flex-1 px-7 py-3.5 rounded-2xl flex-row items-center justify-center gap-1.5 ${answered ? "bg-[#16A34A] active:bg-green-700" : "bg-gray-200"}`}
              style={answered ? BUTTON_SHADOW : undefined}
            >
              <Sparkles size={16} color={answered ? "#fff" : "#6B7280"} />
              <Text className={`text-xs font-black ${answered ? "text-white" : "text-gray-500"}`}>결과 보기</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
