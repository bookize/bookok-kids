import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BookOpenCheck, BrainCircuit, CheckCircle2, History, Play } from "lucide-react-native";
import { Child, LiteracyAssessment } from "@shared/types";
import { GRADE_LEVEL_OPTIONS, getGradeConfig, recommendGrade } from "@features/literacy/scoring";
import { fetchChildLiteracyHistory } from "@features/literacy/api";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import Skeleton from "@shared/ui/Skeleton";
import LiteracyReportView from "./LiteracyReportView";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface LiteracyDashboardWidgetProps {
  activeChild: Child | null;
  onConsultWithAssessment?: (assessment: LiteracyAssessment) => void;
}

export default function LiteracyDashboardWidget({ activeChild, onConsultWithAssessment }: LiteracyDashboardWidgetProps) {
  const router = useRouter();
  const { user, openOnboardingModal } = useAuth();
  const { openLoginModal } = useLoginModal();
  const recommendation = recommendGrade(activeChild);
  const [selectedGrade, setSelectedGrade] = useState<number>(recommendation.grade);
  const [history, setHistory] = useState<LiteracyAssessment[]>([]);
  const [selectedAssessmentIdx, setSelectedAssessmentIdx] = useState(0);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setSelectedGrade(recommendGrade(activeChild).grade);
    // activeChild 전체가 아닌 학년 계산에 쓰이는 값이 바뀔 때만 추천 단계를 갱신한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChild?.id, activeChild?.age, activeChild?.birthdate, activeChild?.type]);

  useEffect(() => {
    let mounted = true;
    const loadHistory = async () => {
      if (!activeChild?.id) {
        setHistory([]);
        return;
      }
      setLoadingHistory(true);
      try {
        const items = await fetchChildLiteracyHistory(activeChild.id);
        if (mounted) {
          setHistory(items);
          setSelectedAssessmentIdx(0);
        }
      } finally {
        if (mounted) setLoadingHistory(false);
      }
    };
    loadHistory();
    return () => {
      mounted = false;
    };
  }, [activeChild?.id]);

  const currentGradeConfig = getGradeConfig(selectedGrade);
  const currentAssessment = history[selectedAssessmentIdx] || null;
  const childName = activeChild ? activeChild.name : "우리 아이";

  // 진단은 서버가 로그인과 자녀 프로필을 요구한다(결과를 자녀 기록으로 저장). 없으면 먼저 안내한다
  const needsLogin = !user;
  const needsChild = !!user && !activeChild?.id;

  const handleStartTest = () => {
    if (needsLogin) return openLoginModal();
    if (needsChild) return openOnboardingModal();
    const params: Record<string, string> = { grade: String(selectedGrade) };
    if (activeChild?.id) params.childId = String(activeChild.id);
    router.push({ pathname: "/solution/literacy", params });
  };

  return (
    <View className="gap-6 pb-16">
      {/* 1. Start Test Launcher Card */}
      <View className="bg-white rounded-[32px] border border-gray-100 p-6" style={CARD_SHADOW}>
        <View className="flex-row flex-wrap items-center justify-between gap-2 mb-3">
          <View className="flex-row items-center gap-1.5 bg-[#E8F5E9] px-3 py-1 rounded-full">
            <BrainCircuit size={14} color="#16A34A" />
            <Text className="text-[#2E5A44] text-xs font-extrabold">문해력 점검</Text>
          </View>
          <Text className="text-xs font-bold text-gray-500">소요 시간 약 3~5분</Text>
        </View>

        <Text className="text-xl font-black text-ink tracking-tight mb-2">
          {childName} 맞춤 <Text className="text-[#16A34A]">문해력 점검</Text>과 추천 도서
        </Text>
        <Text className="text-xs text-gray-500 font-medium leading-relaxed mb-6">
          학년 수준에 맞춘 지문을 읽고 <Text className="font-bold">어휘력 · 사실적 이해 · 추론적 이해 · 비판적 이해</Text> 4가지 영역의 문항을 풀어 보세요. 읽은 시간은
          참고 지표로 함께 보여 드리고, 더 살펴볼 영역과 어울리는 책을 추천해 드려요. 지문 1편 기준의 참고용 결과예요.
        </Text>

        {/* Grade Selector (Grade 0 ~ Grade 6) */}
        <View className="mb-6">
          <Text className="text-xs font-extrabold text-gray-700 mb-2.5">
            진단 단계 선택{" "}
            {activeChild && recommendation.recommended && <Text className="text-[#16A34A]">({activeChild.name}의 학년에 맞춰 추천했어요)</Text>}
            {activeChild && !recommendation.recommended && <Text className="text-amber-700">(나이 정보가 없어 임시로 선택했어요. 직접 골라 주세요)</Text>}
          </Text>
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
            {GRADE_LEVEL_OPTIONS.map((opt) => {
              const isSelected = selectedGrade === opt.grade;
              return (
                <View key={opt.grade} style={{ width: "50%", padding: 4 }}>
                  <Pressable
                    onPress={() => setSelectedGrade(opt.grade)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    className={`p-3 rounded-2xl border ${isSelected ? "bg-[#2E5A44] border-[#2E5A44]" : "bg-[#F9FAFB] border-gray-100 active:bg-gray-100"}`}
                    style={isSelected ? BUTTON_SHADOW : undefined}
                  >
                    <Text className={`text-xs font-black ${isSelected ? "text-white" : "text-gray-700"}`}>{opt.shortLabel}</Text>
                    <Text className={`text-xs font-bold mt-0.5 ${isSelected ? "text-emerald-200" : "text-gray-500"}`}>{opt.ageRange}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* Selected Grade Info Strip */}
          <View className="mt-3 bg-[#F9FAFB] border border-gray-100 rounded-2xl p-3.5 gap-2">
            <View className="flex-row items-start gap-2">
              <CheckCircle2 size={16} color="#16A34A" />
              <Text className="text-xs font-bold text-gray-700 flex-1">
                <Text className="font-black">{currentGradeConfig.label}</Text>: {currentGradeConfig.description}
              </Text>
            </View>
            {currentGradeConfig.isParentGuided && (
              <View className="self-start bg-amber-100 px-2.5 py-0.5 rounded-full">
                <Text className="text-[11px] font-extrabold text-amber-800">👨‍👩‍👧 부모님과 함께 읽기 권장</Text>
              </View>
            )}
          </View>
        </View>

        <Pressable
          onPress={handleStartTest}
          accessibilityRole="button"
          className="w-full bg-[#16A34A] active:bg-green-700 py-4 rounded-2xl flex-row items-center justify-center gap-2"
          style={BUTTON_SHADOW}
        >
          <Play size={18} color="#fff" fill="#fff" />
          <Text className="text-white font-black text-base">
            {needsLogin ? "로그인하고 문해력 진단하기" : needsChild ? "자녀 등록하고 문해력 진단하기" : `${currentGradeConfig.shortLabel} 문해력 진단 시작하기`}
          </Text>
        </Pressable>
        {(needsLogin || needsChild) && (
          <Text className="text-xs text-gray-500 font-medium text-center mt-2">
            {needsLogin ? "로그인하면 진단 결과가 자녀 기록으로 저장돼요." : "자녀 프로필을 등록하면 진단을 시작할 수 있어요."}
          </Text>
        )}
      </View>

      {/* 2. Past Assessment History & Latest 5-Axis Report */}
      {loadingHistory ? (
        <View className="bg-white rounded-[32px] border border-gray-100 p-8 items-center gap-3">
          <Skeleton className="h-6 bg-gray-200 rounded w-1/3" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </View>
      ) : currentAssessment ? (
        <View className="gap-4">
          {history.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="items-center gap-2 py-1">
              <View className="flex-row items-center gap-1 mr-1">
                <History size={14} color="#6B7280" />
                <Text className="text-xs font-extrabold text-gray-500">진단 이력:</Text>
              </View>
              {history.map((item, idx) => (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedAssessmentIdx(idx)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedAssessmentIdx === idx }}
                  className={`px-3.5 py-1.5 min-h-9 justify-center rounded-full ${selectedAssessmentIdx === idx ? "bg-ink" : "bg-white border border-gray-200 active:bg-gray-50"}`}
                >
                  <Text className={`text-xs font-extrabold ${selectedAssessmentIdx === idx ? "text-white" : "text-gray-500"}`}>
                    {new Date(item.created_at).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })} · {item.total_bli_score}점
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <LiteracyReportView assessment={currentAssessment} child={activeChild} onRetake={handleStartTest} onConsultAI={onConsultWithAssessment} />
        </View>
      ) : (
        <View className="bg-white rounded-[32px] border border-dashed border-gray-200 p-8 items-center gap-2">
          <View className="w-12 h-12 rounded-2xl bg-emerald-50 items-center justify-center mb-2">
            <BookOpenCheck size={24} color="#16A34A" />
          </View>
          <Text className="font-extrabold text-base text-gray-800 text-center">아직 {childName}의 문해력 진단 기록이 없어요</Text>
          <Text className="text-xs text-gray-500 font-medium text-center leading-relaxed max-w-md">
            위에서 학년 단계를 선택하고 3분 문해력 점검을 마치면, 영역별 결과와 추천 도서가 이곳에 저장돼요.
          </Text>
        </View>
      )}
    </View>
  );
}
