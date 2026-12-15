import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BookOpen, CheckCircle2, ShieldCheck, Type } from "lucide-react-native";
import { LiteracyPassage } from "@shared/types";
import { GradeLevelConfig } from "@features/literacy/scoring";
import { storage } from "@shared/lib/storage";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

const LARGE_FONT_KEY = "bookok_literacy_large_font";

interface LiteracyPassageStepProps {
  passage: LiteracyPassage;
  gradeConfig: GradeLevelConfig;
  readingTimeLabel: string;
  onFinish: () => void;
}

export default function LiteracyPassageStep({ passage, gradeConfig, readingTimeLabel, onFinish }: LiteracyPassageStepProps) {
  // 큰 글자 설정 기억
  const [largeFont, setLargeFont] = useState<boolean>(() => storage.getItemSync(LARGE_FONT_KEY) === "1");

  const toggleLargeFont = () => {
    setLargeFont((prev) => {
      storage.setItem(LARGE_FONT_KEY, prev ? "0" : "1");
      return !prev;
    });
  };

  return (
    <View className="gap-5">
      <View className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-2.5 flex-1">
          <View className="w-9 h-9 rounded-xl bg-[#2E5A44] items-center justify-center">
            <BookOpen size={18} color="#fff" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-extrabold text-[#2E5A44]">
              {gradeConfig.isParentGuided ? "👨‍👩‍👧 부모님과 함께 소리 내어 읽으며 내용을 떠올려 보세요!" : "📖 내용을 생각하며 끝까지 차분하게 읽어 보세요!"}
            </Text>
            <Text className="text-xs text-emerald-800/80 font-medium">
              {gradeConfig.isParentGuided ? "다 읽은 뒤 [다 읽었어요] 버튼을 눌러 주세요." : "다 읽은 뒤 [다 읽었어요] 버튼을 누르면 읽은 시간이 참고용으로 기록돼요."}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={toggleLargeFont}
          accessibilityRole="switch"
          accessibilityState={{ checked: largeFont }}
          className="bg-white border border-emerald-200 px-3 py-1.5 min-h-11 rounded-xl flex-row items-center gap-1 active:bg-emerald-50"
        >
          <Type size={14} color="#2E5A44" />
          <Text className="text-[#2E5A44] text-xs font-extrabold">{largeFont ? "기본 글자" : "큰 글자"}</Text>
        </Pressable>
      </View>

      <View className="bg-white rounded-[32px] border border-gray-100 p-6" style={CARD_SHADOW}>
        <View className="flex-row flex-wrap items-center gap-2 mb-3">
          <View className="bg-[#2E5A44] px-3 py-1 rounded-full">
            <Text className="text-white text-xs font-extrabold">{passage.genre}</Text>
          </View>
          <View className="bg-gray-100 px-3 py-1 rounded-full">
            <Text className="text-gray-600 text-xs font-bold">총 {passage.word_count}어절</Text>
          </View>
        </View>

        <Text className="text-xl font-black text-ink tracking-tight mb-6 pb-4 border-b border-gray-100" accessibilityRole="header">
          {passage.title}
        </Text>

        <Text
          className={`font-medium text-ink tracking-tight ${largeFont ? "text-lg" : "text-base"}`}
          style={{ lineHeight: largeFont ? 36 : 30 }}
          selectable
        >
          {passage.content}
        </Text>

        {passage.key_vocabularies && passage.key_vocabularies.length > 0 && (
          <View className="mt-8 pt-6 border-t border-gray-100">
            <View className="flex-row items-center gap-1.5 mb-3">
              <ShieldCheck size={15} color="#16A34A" />
              <Text className="text-xs font-black text-[#2E5A44]">핵심 어휘 힌트</Text>
            </View>
            <View className="gap-2.5">
              {passage.key_vocabularies.map((v) => (
                <View key={v.word} className="bg-[#F9FAFB] rounded-2xl p-3 border border-gray-100">
                  <View className="flex-row items-center justify-between mb-1">
                    <Text className="text-xs font-black text-[#2E5A44]">{v.word}</Text>
                    <Text className="text-xs font-bold text-gray-500">{v.level}</Text>
                  </View>
                  <Text className="text-xs text-gray-600 font-medium leading-snug">{v.meaning}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Text className="mt-4 text-xs font-semibold text-gray-500 text-right">Book,ok 제작 지문</Text>
      </View>

      <Pressable
        onPress={onFinish}
        accessibilityRole="button"
        className="w-full bg-[#16A34A] active:bg-green-700 py-5 rounded-2xl flex-row items-center justify-center gap-2"
        style={BUTTON_SHADOW}
      >
        <CheckCircle2 size={20} color="#fff" />
        <Text className="text-white font-black text-base">다 읽었어요! 문제 풀러 가기 ({readingTimeLabel})</Text>
      </Pressable>
    </View>
  );
}
