import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, XCircle } from "lucide-react-native";
import { LiteracyGradedAnswer } from "@shared/types";
import { AREA_METADATA } from "@features/literacy/scoring";
import { AREA_BADGE, CARD_SHADOW } from "./styles";

interface LiteracyReportQuestionListProps {
  answers: LiteracyGradedAnswer[];
  passageContent?: string;
  renderHighlightedPassage: (content: string | undefined, evidence: string) => ReactNode;
}

/** 영역별 문항 해설 및 지문 근거 아코디언 목록 */
export default function LiteracyReportQuestionList({ answers, passageContent, renderHighlightedPassage }: LiteracyReportQuestionListProps) {
  const [expandedQIdx, setExpandedQIdx] = useState<number | null>(null);

  if (!answers || answers.length === 0) return null;

  return (
    <View className="bg-white rounded-[32px] border border-gray-100 p-6" style={CARD_SHADOW}>
      <View className="flex-row items-center gap-2 mb-4">
        <BookOpen size={18} color="#2E5A44" />
        <Text className="font-extrabold text-base text-ink tracking-tight flex-1">영역별 문항 해설 및 지문 근거 확인</Text>
      </View>

      <View className="gap-3">
        {answers.map((ans, idx) => {
          const isOpen = expandedQIdx === idx;
          const areaInfo = AREA_METADATA[ans.area] || AREA_METADATA.vocabulary;
          const badge = (AREA_METADATA[ans.area] && AREA_BADGE[ans.area]) || AREA_BADGE.vocabulary;
          return (
            <View key={ans.question_id || idx} className="rounded-2xl border border-gray-100 overflow-hidden bg-[#F9FAFB]">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => setExpandedQIdx(isOpen ? null : idx)}
                className="w-full p-4 flex-row items-center justify-between active:bg-gray-100"
              >
                <View className="flex-row items-center gap-2.5 pr-2 flex-1">
                  {ans.is_correct ? <CheckCircle2 size={18} color="#16A34A" /> : <XCircle size={18} color="#EF4444" />}
                  <View className={`px-2 py-0.5 rounded-full border ${badge.box}`}>
                    <Text className={`text-xs font-extrabold ${badge.text}`}>{areaInfo.label}</Text>
                  </View>
                  <Text className="text-xs font-bold text-gray-900 flex-1" numberOfLines={1}>
                    Q{idx + 1}. {ans.question}
                  </Text>
                </View>
                {isOpen ? <ChevronUp size={18} color="#6B7280" /> : <ChevronDown size={18} color="#6B7280" />}
              </Pressable>

              {isOpen && (
                <View className="px-4 pb-4 pt-2 bg-white border-t border-gray-100 gap-3">
                  {ans.unsure && <Text className="text-xs font-bold text-gray-600">🤔 이 문항은 ‘잘 모르겠어요’를 골랐어요.</Text>}
                  <View className="gap-2">
                    {ans.options.map((opt, oIdx) => {
                      const isCorrectOpt = oIdx === ans.correct_answer;
                      const isSelectedOpt = oIdx === ans.selected;
                      const box = isCorrectOpt ? "bg-emerald-50 border-emerald-200" : isSelectedOpt ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-100";
                      const color = isCorrectOpt ? "text-emerald-900" : isSelectedOpt ? "text-red-700" : "text-gray-500";
                      return (
                        <View key={oIdx} className={`p-2.5 rounded-xl border flex-row items-start gap-2 ${box}`}>
                          <Text className={`text-xs font-black ${color}`}>{oIdx + 1}.</Text>
                          <Text className={`flex-1 text-xs font-bold ${color}`}>{opt}</Text>
                          {isCorrectOpt && <Text className="text-xs font-black text-[#16A34A]">정답</Text>}
                          {!isCorrectOpt && isSelectedOpt && <Text className="text-xs font-black text-red-500">내 선택</Text>}
                        </View>
                      );
                    })}
                  </View>

                  {/* Evidence Highlight Box (낱말 퀴즈 문항은 지문 근거가 없다) */}
                  {ans.evidence ? (
                    <View className="bg-emerald-50/40 rounded-xl p-3.5 border border-emerald-100/80 gap-1.5">
                      <Text className="text-xs font-black text-[#2E5A44]">🔍 지문 속 정답 근거 문장</Text>
                      {passageContent ? (
                        renderHighlightedPassage(passageContent, ans.evidence)
                      ) : (
                        <Text className="text-xs font-bold text-[#2E5A44]">“{ans.evidence}”</Text>
                      )}
                    </View>
                  ) : null}

                  <View className="bg-gray-50 rounded-xl p-3">
                    <Text className="text-xs text-gray-700 leading-relaxed">
                      <Text className="font-black text-gray-900">💡 해설: </Text>
                      {ans.explanation}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
