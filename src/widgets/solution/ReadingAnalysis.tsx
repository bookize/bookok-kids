import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BookOpen, ChevronDown, ChevronUp, Share2, ShieldCheck, Sparkles } from "lucide-react-native";
import { Book, Child } from "@shared/types";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { getShareBaseUrl } from "@features/literacy/shareCard";
import { haptic, shareContent } from "@shared/lib/native";
import LoadingState from "@shared/ui/LoadingState";
import EmptyState from "@shared/ui/EmptyState";
import MarkdownText from "@shared/ui/MarkdownText";
import ReadingCategoryChart from "./ReadingCategoryChart";
import AIRecommendationList from "./AIRecommendationList";
import ReadingPlanRoadmap from "./ReadingPlanRoadmap";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface ReadingAnalysisProps {
  activeChild: Child | null;
  userReadBooks: Book[];
  getReadingAnalysis: (observations?: Record<string, string>) => void;
  loading: boolean;
  result: string;
  keywords?: string[];
}

const getAgeGroupQuestions = (age: number) => {
  if (age < 5) {
    return [
      { id: "interest", label: "아이가 그림이나 소리에 반응하나요?", placeholder: "예: 그림을 짚으며 옹알이를 합니다." },
      { id: "interaction", label: "책을 읽어줄 때 상호작용은 어떤가요?", placeholder: "예: 페이지를 직접 넘기려고 합니다." },
    ];
  } else if (age >= 5 && age < 7) {
    return [
      { id: "decoding", label: "글자를 소리내어 읽을 수 있나요?", placeholder: "예: 받침 없는 글자는 읽습니다." },
      { id: "phonics", label: "발음이 명확한가요?", placeholder: "예: ㄹ 발음을 어려워합니다." },
    ];
  } else if (age >= 7 && age < 9) {
    // 전환기 (핵심)
    return [
      { id: "fluency", label: "책을 끊김 없이 술술 읽나요? (유창성)", placeholder: "예: 아직 떠듬떠듬 읽는 편입니다." },
      { id: "independence", label: "혼자서 책 한 권을 끝까지 읽나요?", placeholder: "예: 20페이지 정도는 혼자 읽습니다." },
    ];
  } else if (age >= 9 && age < 12) {
    return [
      { id: "critical", label: "책 내용을 비판적으로 질문하나요?", placeholder: "예: 주인공의 행동이 이해 안 간다고 말했습니다." },
      { id: "vocabulary", label: "모르는 단어를 자주 물어보나요?", placeholder: "예: 추상적인 어휘를 자주 물어봅니다." },
    ];
  } else {
    return [
      { id: "advanced", label: "책을 읽고 자신의 생각을 글로 표현하나요?", placeholder: "예: 독후감을 짧게 씁니다." },
      { id: "preference", label: "선호하는 장르가 뚜렷한가요?", placeholder: "예: 판타지 소설만 읽으려 합니다." },
    ];
  }
};

export default function ReadingAnalysis({ activeChild, userReadBooks, getReadingAnalysis, loading, result, keywords = [] }: ReadingAnalysisProps) {
  const { user } = useAuth();
  const { openLoginModal } = useLoginModal();
  const [isObservationOpen, setIsObservationOpen] = useState(false);
  const [observations, setObservations] = useState<{ [key: string]: string }>({});

  const handleShare = () => {
    shareContent({
      title: `[Book,ok] ${activeChild?.name} 아이 독서 성향 분석 리포트`,
      text: `${activeChild?.name} 아이의 맞춤형 독서 분석 결과가 도착했습니다! 지금 확인해보세요.`,
      url: `${getShareBaseUrl()}/solution`,
    });
  };

  const handleObservationChange = (key: string, value: string) => {
    setObservations((prev) => ({ ...prev, [key]: value }));
  };

  const questions = activeChild ? getAgeGroupQuestions(activeChild.age) : [];
  const analyzeDisabled = loading || (user ? userReadBooks.length === 0 : false);

  return (
    <View className="pb-20">
      <Text className="text-4xl font-black tracking-tight mb-4 text-ink">우리 아이 독서 성향 AI 분석</Text>
      <Text className="text-gray-500 mb-10">AI가 아이의 독서 기록과 부모님의 관찰을 결합하여, 발달 단계에 맞는 초개인화된 분석을 제공합니다.</Text>

      <View className="gap-8">
        {/* 입력 & 분석 버튼 */}
        <View className="bg-white rounded-[40px] border border-gray-100 p-8" style={CARD_SHADOW}>
          <Text className="text-2xl font-black mb-6 text-ink">&apos;{activeChild?.name}&apos; 아이가 읽은 책 목록</Text>
          <ScrollView className="mb-6 border border-gray-200 rounded-2xl bg-gray-50/50" style={{ maxHeight: 240 }} contentContainerClassName="p-4 gap-3" nestedScrollEnabled>
            {userReadBooks.length > 0 ? (
              userReadBooks.map((book) => (
                <View key={book.id} className="p-3 bg-white rounded-lg" style={CARD_SHADOW}>
                  <Text className="text-sm font-medium text-ink">{book.title}</Text>
                </View>
              ))
            ) : (
              <View className="py-8">
                <EmptyState icon={BookOpen} title="읽은 책이 없어요" description="책을 읽고 기록을 남겨보세요." />
              </View>
            )}
          </ScrollView>

          {/* 관찰 내용 입력 (선택) */}
          {activeChild && (
            <View className="mb-6">
              <Pressable
                onPress={() => setIsObservationOpen(!isObservationOpen)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isObservationOpen }}
                className="flex-row items-center justify-between w-full p-4 bg-blue-50 active:bg-blue-100 rounded-2xl"
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <ShieldCheck size={18} color="#1D4ED8" />
                  <Text className="text-blue-700 font-bold flex-1">더 정확한 분석을 위해 관찰 내용 입력하기</Text>
                </View>
                {isObservationOpen ? <ChevronUp size={20} color="#1D4ED8" /> : <ChevronDown size={20} color="#1D4ED8" />}
              </Pressable>

              {isObservationOpen && (
                <View className="mt-4 gap-4 p-4 border border-blue-100 rounded-2xl">
                  <Text className="text-sm text-gray-500 mb-2">아이의 현재 나이(만 {activeChild.age}세)에 맞는 질문입니다. 편하게 적어주세요.</Text>
                  {questions.map((q) => (
                    <View key={q.id}>
                      <Text className="text-sm font-bold text-gray-700 mb-1">{q.label}</Text>
                      <TextInput
                        value={observations[q.id] || ""}
                        onChangeText={(text) => handleObservationChange(q.id, text)}
                        placeholder={q.placeholder}
                        placeholderTextColor="#9CA3AF"
                        accessibilityLabel={q.label}
                        className="w-full p-3 rounded-xl border border-gray-200 text-sm text-ink bg-white"
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          <Pressable
            onPress={() => {
              haptic("light");
              if (!user) return openLoginModal();
              getReadingAnalysis(observations);
            }}
            disabled={analyzeDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: analyzeDisabled, busy: loading }}
            className={`w-full py-5 rounded-2xl flex-row items-center justify-center gap-2 ${analyzeDisabled ? "bg-gray-400" : "bg-green-600 active:bg-green-700"}`}
            style={BUTTON_SHADOW}
          >
            {loading ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text className="text-white font-black">발달 단계 정밀 분석 중...</Text>
              </>
            ) : (
              <>
                <Sparkles size={20} color="#fff" />
                <Text className="text-white font-black">독서 성향 분석하기</Text>
              </>
            )}
          </Pressable>
          {isObservationOpen && <Text className="text-xs text-gray-400 text-center mt-2">* 입력한 정보는 AI 분석에만 활용됩니다.</Text>}
        </View>

        {/* 차트 또는 분석 중 안내 */}
        {loading ? (
          <View className="bg-white rounded-[40px] border border-gray-100 p-8 justify-center items-center min-h-[400px]" style={CARD_SHADOW}>
            <LoadingState
              messages={[`만 ${activeChild?.age || ""}세 발달 단계(SAV)를 확인하고 있어요...`, "부모님의 관찰 기록을 분석에 반영 중이에요...", "최적의 독서 솔루션을 생성하고 있어요..."]}
            />
          </View>
        ) : (
          <View className="bg-white rounded-[40px] border border-gray-100 p-8 justify-center min-h-[400px]" style={CARD_SHADOW}>
            <Text className="text-xl font-black mb-4 text-center text-gray-800">선호 독서 주제 통계</Text>
            {userReadBooks.length > 0 ? (
              <>
                <ReadingCategoryChart books={userReadBooks} />
                <Text className="text-center text-xs text-gray-400 mt-4 font-medium">* 최근 읽은 {userReadBooks.length}권의 데이터를 분석했습니다.</Text>
              </>
            ) : (
              <View className="items-center py-10">
                <Text className="mb-2 text-gray-400 font-bold">아직 데이터가 부족해요.</Text>
                <Text className="text-sm text-gray-400 text-center">책을 읽고 기록을 남기면 그래프가 나타납니다.</Text>
              </View>
            )}

            {/* 데이터 부족 안내 */}
            {userReadBooks.length < 3 && userReadBooks.length > 0 && (
              <View className="mt-6 p-4 bg-yellow-50 rounded-2xl flex-row items-start gap-3">
                <ShieldCheck size={18} color="#CA8A04" style={{ marginTop: 2 }} />
                <Text className="text-xs text-yellow-800 font-bold flex-1">데이터가 충분하지 않아 AI 분석이 제한적일 수 있습니다. (권장: 3권 이상)</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* 분석 결과 & 추천 */}
      {!!result && (
        <View className="gap-8 mt-8">
          <View className="bg-white rounded-[40px] border border-gray-100 p-8" style={CARD_SHADOW}>
            <View className="flex-row justify-between items-center gap-2 mb-6">
              <View className="flex-row items-center gap-2 flex-1">
                <Sparkles size={24} color="#22C55E" />
                <Text className="text-2xl font-black text-ink flex-shrink">AI 솔루션 레포트</Text>
              </View>
              <Pressable onPress={handleShare} accessibilityRole="button" className="flex-row items-center gap-2 px-4 py-2 min-h-11 bg-gray-50 active:bg-gray-100 rounded-xl">
                <Share2 size={18} color="#4B5563" />
                <Text className="text-gray-600 font-bold text-sm">앱 공유</Text>
              </Pressable>
            </View>
            <MarkdownText className="text-base leading-7 text-gray-700">{result}</MarkdownText>
          </View>

          {/* AI 추천 도서 */}
          {keywords.length > 0 && <AIRecommendationList keywords={keywords} readBooks={userReadBooks} />}

          {/* 개인화 독서 로드맵 */}
          <ReadingPlanRoadmap child={activeChild} readBooks={userReadBooks} keywords={keywords} analysisResult={result} />
        </View>
      )}
    </View>
  );
}
