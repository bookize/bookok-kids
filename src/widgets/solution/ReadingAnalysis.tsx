import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { BookOpen, Share2, ShieldCheck, Sparkles } from "lucide-react-native";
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
  /** 서버가 최근 기록 5권과 그 기록의 관찰 내용으로 분석한다(앱이 따로 보내는 입력은 없다) */
  getReadingAnalysis: () => void;
  loading: boolean;
  result: string;
  keywords?: string[];
}

export default function ReadingAnalysis({ activeChild, userReadBooks, getReadingAnalysis, loading, result, keywords = [] }: ReadingAnalysisProps) {
  const { user } = useAuth();
  const { openLoginModal } = useLoginModal();

  const handleShare = () => {
    shareContent({
      title: `[Book,ok] ${activeChild?.name} 아이 독서 성향 분석 리포트`,
      text: `${activeChild?.name} 아이의 맞춤형 독서 분석 결과가 도착했습니다! 지금 확인해보세요.`,
      url: `${getShareBaseUrl()}/solution`,
    });
  };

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

          {/* 관찰 기록 안내: 관찰 내용은 책을 '읽었어요'로 기록할 때 남기고, 분석은 그 기록을 쓴다 */}
          {activeChild && (
            <View className="mb-6 flex-row items-start gap-2 p-4 bg-blue-50 rounded-2xl">
              <ShieldCheck size={18} color="#1D4ED8" style={{ marginTop: 2 }} />
              <Text className="text-blue-700 text-sm font-bold flex-1">책을 &apos;읽었어요&apos;로 기록할 때 남긴 관찰 내용이 분석에 반영돼요. 최근 기록 5권을 분석합니다.</Text>
            </View>
          )}

          <Pressable
            onPress={() => {
              haptic("light");
              if (!user) return openLoginModal();
              getReadingAnalysis();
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
          <ReadingPlanRoadmap child={activeChild} keywords={keywords} />
        </View>
      )}
    </View>
  );
}
