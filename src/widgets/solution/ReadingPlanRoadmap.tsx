import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Activity, BookOpen, Calendar, CheckCircle2, ChevronDown, ChevronUp, Lightbulb, Sparkles, Target } from "lucide-react-native";
import { Book, Child } from "@shared/types";
import { supabase } from "@shared/lib/supabase";
import { CARD_SHADOW } from "./styles";

interface WeeklyPlan {
  week: number;
  theme: string;
  goals: string[];
  recommendedBooks: {
    genre: string;
    suggestion: string;
    reason: string;
  }[];
  activities: string[];
}

interface ReadingPlan {
  summary: string;
  monthlyGoal: number;
  weeklyPlans: WeeklyPlan[];
  tips: string[];
  strengthAreas: string[];
  improvementAreas: string[];
}

interface ExtendedBook extends Book {
  rating?: number;
  difficulty_rating?: string;
  read_date?: string;
}

interface ReadingPlanRoadmapProps {
  child: Child | null;
  readBooks: ExtendedBook[];
  keywords?: string[];
  missingGenres?: string[];
  analysisResult?: string;
}

const WEEK_BADGE: Record<number, { box: string; text: string }> = {
  1: { box: "bg-blue-100", text: "text-blue-600" },
  2: { box: "bg-green-100", text: "text-green-600" },
  3: { box: "bg-orange-100", text: "text-orange-600" },
};
const WEEK_BADGE_DEFAULT = { box: "bg-purple-100", text: "text-purple-600" };

export default function ReadingPlanRoadmap({ child, readBooks, keywords = [], missingGenres = [], analysisResult }: ReadingPlanRoadmapProps) {
  const [plan, setPlan] = useState<ReadingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedWeek, setExpandedWeek] = useState<number | null>(1);
  const [showTips, setShowTips] = useState(false);

  const generatePlan = async () => {
    if (!child) return;

    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.functions.invoke("reading-plan", {
        body: {
          childName: child.name,
          childAge: child.birthdate ? Math.floor((Date.now() - new Date(child.birthdate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : 7,
          readBooks: readBooks.map((book) => ({
            title: book.title,
            category: book.category,
            rating: book.rating,
            difficulty: book.difficulty_rating,
            readDate: book.read_date || new Date().toISOString(),
          })),
          analysisResult,
          keywords,
          missingGenres,
        },
      });

      if (error) {
        throw error;
      }

      if (data.success && data.plan) {
        setPlan(data.plan);
      } else {
        setError(data.error || "계획 생성에 실패했습니다.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (!child) return null;

  return (
    <LinearGradient
      colors={["rgba(46,90,68,0.05)", "rgba(240,253,244,0.6)"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ marginTop: 48, borderRadius: 40, borderWidth: 1, borderColor: "#DCFCE7", padding: 24 }}
    >
      <View className="flex-row items-center justify-between gap-3 mb-6">
        <View className="flex-row items-center gap-3 flex-1">
          <View className="bg-white p-2.5 rounded-xl" style={CARD_SHADOW}>
            <Calendar size={24} color="#2E5A44" />
          </View>
          <View className="flex-1">
            <Text className="text-2xl font-black text-gray-900">개인화 독서 로드맵</Text>
            <Text className="text-sm font-bold text-[#16A34A]">{child.name}님을 위한 4주 계획</Text>
          </View>
        </View>

        {!plan && (
          <Pressable
            onPress={generatePlan}
            disabled={loading}
            accessibilityRole="button"
            accessibilityState={{ disabled: loading, busy: loading }}
            className={`px-4 py-3 min-h-11 bg-[#2E5A44] active:bg-[#234534] rounded-xl flex-row items-center gap-2 ${loading ? "opacity-50" : ""}`}
          >
            {loading ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text className="text-white font-bold">생성 중...</Text>
              </>
            ) : (
              <>
                <Sparkles size={18} color="#fff" />
                <Text className="text-white font-bold">계획 생성하기</Text>
              </>
            )}
          </Pressable>
        )}
      </View>

      {error && (
        <View className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
          <Text className="text-red-700 text-sm">{error}</Text>
        </View>
      )}

      {plan && (
        <View className="gap-6">
          {/* 요약 카드 */}
          <View className="bg-white rounded-2xl p-6 border border-green-100" style={CARD_SHADOW}>
            <View className="flex-row items-start gap-4">
              <View className="p-3 bg-green-100 rounded-xl">
                <Target size={24} color="#2E5A44" />
              </View>
              <View className="flex-1">
                <Text className="font-bold text-gray-900 mb-2">이번 달 목표</Text>
                <Text className="text-gray-600 text-sm mb-4">{plan.summary}</Text>
                <View className="flex-row flex-wrap items-center gap-4">
                  <View className="px-4 py-2 bg-green-50 rounded-xl flex-row items-baseline">
                    <Text className="text-2xl font-black text-[#2E5A44]">{plan.monthlyGoal}</Text>
                    <Text className="text-sm text-gray-500 ml-1">권 목표</Text>
                  </View>
                  {plan.strengthAreas.length > 0 && (
                    <View className="flex-row flex-wrap gap-1">
                      {plan.strengthAreas.slice(0, 2).map((area, idx) => (
                        <View key={idx} className="px-2 py-1 bg-green-100 rounded-lg">
                          <Text className="text-green-700 text-xs font-bold">✓ {area}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </View>
          </View>

          {/* 주간 계획 */}
          <View className="gap-3">
            {plan.weeklyPlans.map((week) => {
              const badge = WEEK_BADGE[week.week] || WEEK_BADGE_DEFAULT;
              const open = expandedWeek === week.week;
              return (
                <View key={week.week} className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                  <Pressable
                    onPress={() => setExpandedWeek(open ? null : week.week)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    className="w-full p-5 flex-row items-center justify-between active:bg-gray-50"
                  >
                    <View className="flex-row items-center gap-4 flex-1">
                      <View className={`w-10 h-10 rounded-full items-center justify-center ${badge.box}`}>
                        <Text className={`font-black text-lg ${badge.text}`}>{week.week}</Text>
                      </View>
                      <View className="flex-1">
                        <Text className="font-bold text-gray-900">{week.week}주차</Text>
                        <Text className="text-sm text-gray-500">{week.theme}</Text>
                      </View>
                    </View>
                    {open ? <ChevronUp size={20} color="#9CA3AF" /> : <ChevronDown size={20} color="#9CA3AF" />}
                  </Pressable>

                  {open && (
                    <View className="px-5 pb-5 gap-4">
                      {/* 목표 */}
                      <View>
                        <View className="flex-row items-center gap-1 mb-2">
                          <CheckCircle2 size={14} color="#6B7280" />
                          <Text className="text-xs font-bold text-gray-500 uppercase">주간 목표</Text>
                        </View>
                        <View className="gap-1">
                          {week.goals.map((goal, idx) => (
                            <View key={idx} className="flex-row items-start gap-2">
                              <Text className="text-sm text-indigo-500">•</Text>
                              <Text className="text-sm text-gray-700 flex-1">{goal}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      {/* 추천 도서 유형 */}
                      <View>
                        <View className="flex-row items-center gap-1 mb-2">
                          <BookOpen size={14} color="#6B7280" />
                          <Text className="text-xs font-bold text-gray-500 uppercase">추천 도서</Text>
                        </View>
                        <View className="gap-2">
                          {week.recommendedBooks.map((book, idx) => (
                            <View key={idx} className="p-3 bg-gray-50 rounded-xl">
                              <View className="flex-row flex-wrap items-center gap-2 mb-1">
                                <View className="px-2 py-0.5 bg-indigo-100 rounded-md">
                                  <Text className="text-indigo-700 text-xs font-bold">{book.genre}</Text>
                                </View>
                                <Text className="text-sm font-bold text-gray-800 flex-shrink">{book.suggestion}</Text>
                              </View>
                              <Text className="text-xs text-gray-500">{book.reason}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      {/* 독후 활동 */}
                      <View>
                        <View className="flex-row items-center gap-1 mb-2">
                          <Activity size={14} color="#6B7280" />
                          <Text className="text-xs font-bold text-gray-500 uppercase">독후 활동</Text>
                        </View>
                        <View className="flex-row flex-wrap gap-2">
                          {week.activities.map((activity, idx) => (
                            <View key={idx} className="px-3 py-1.5 bg-purple-50 rounded-lg">
                              <Text className="text-purple-700 text-xs font-bold">{activity}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* 부모님 팁 */}
          {plan.tips.length > 0 && (
            <View>
              <Pressable
                onPress={() => setShowTips(!showTips)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showTips }}
                className="w-full flex-row items-center justify-between p-4 bg-yellow-50 rounded-xl border border-yellow-100 active:bg-yellow-100/50"
              >
                <View className="flex-row items-center gap-2">
                  <Lightbulb size={18} color="#854D0E" />
                  <Text className="font-bold text-yellow-800">부모님을 위한 팁</Text>
                </View>
                {showTips ? <ChevronUp size={18} color="#CA8A04" /> : <ChevronDown size={18} color="#CA8A04" />}
              </Pressable>
              {showTips && (
                <View className="mt-2 p-4 bg-yellow-50/50 rounded-xl gap-2">
                  {plan.tips.map((tip, idx) => (
                    <View key={idx} className="flex-row items-start gap-2">
                      <Text className="text-sm">💡</Text>
                      <Text className="text-sm text-yellow-800 flex-1">{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* 새 계획 생성 버튼 */}
          <Pressable
            onPress={generatePlan}
            disabled={loading}
            accessibilityRole="button"
            className="w-full py-3 min-h-11 active:bg-indigo-50 rounded-xl flex-row items-center justify-center gap-2"
          >
            <Sparkles size={16} color="#4F46E5" />
            <Text className="text-indigo-600 font-bold text-sm">새 계획 생성하기</Text>
          </Pressable>
        </View>
      )}
    </LinearGradient>
  );
}
