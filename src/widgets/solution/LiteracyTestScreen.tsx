import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Clock } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { Child, LiteracyAssessment } from "@shared/types";
import { getGradeConfig, recommendGrade } from "@features/literacy/scoring";
import { clearLiteracyProgress, useLiteracyTest } from "@features/literacy/useLiteracyTest";
import LoadingState from "@shared/ui/LoadingState";
import Screen from "@shared/ui/Screen";
import { storage } from "@shared/lib/storage";
import { trackEvent } from "@shared/lib/analytics";
import LiteracyReportView from "./LiteracyReportView";
import LiteracyPassageStep from "./LiteracyPassageStep";
import LiteracyQuizStep from "./LiteracyQuizStep";
import LiteracyWordQuizStep from "./LiteracyWordQuizStep";

const CONSULT_CONTEXT_KEY = "bookok_literacy_consult_context";
/** AuthContext 가 저장하는 선택 자녀 키 */
const ACTIVE_CHILD_KEY = "active_child_id";

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 문해력 진단 진행 화면 (/solution/literacy?grade=&childId=) */
export default function LiteracyTestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ grade?: string; childId?: string }>();
  const gradeParam = typeof params.grade === "string" ? params.grade : null;
  const childIdParam = typeof params.childId === "string" ? params.childId : null;

  const { user, children, isInitialized } = useAuth();
  const [confirmExit, setConfirmExit] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // 활성 자녀: 쿼리 → 저장된 선택 → 첫 번째 자녀 순
  const activeChild = useMemo<Child | null>(() => {
    if (!isInitialized || children.length === 0) return null;
    const targetId: string | null = childIdParam || storage.getItemSync(ACTIVE_CHILD_KEY);
    const matched = targetId ? children.find((c) => String(c.id) === String(targetId)) : null;
    return matched || children[0];
  }, [isInitialized, children, childIdParam]);

  const targetGrade = gradeParam !== null && !Number.isNaN(Number(gradeParam)) ? Math.min(Math.max(Number(gradeParam), 0), 6) : recommendGrade(activeChild).grade;

  // 진단은 로그인과 자녀 프로필이 있어야 시작한다(서버가 자녀 기록으로 저장). activeChild가 정해진 뒤에 한 번만 불러온다
  const childReady = !!user && activeChild !== null;
  // 링크로 바로 들어왔는데 로그인·자녀가 없으면 지문을 부르지 않고 목록(시작 안내)으로 돌려보낸다
  const blocked = isInitialized && !childReady;

  const goToList = () => router.navigate({ pathname: "/solution", params: { tab: "literacy" } });

  const test = useLiteracyTest({
    activeChild,
    targetGrade,
    ready: isInitialized && childReady,
    onLoadFailed: goToList,
  });

  useEffect(() => {
    if (blocked) router.navigate({ pathname: "/solution", params: { tab: "literacy" } });
  }, [blocked, router]);

  // 단계가 바뀌면 맨 위로
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [test.step]);

  const inProgress = test.step === "words" || test.step === "reading" || test.step === "quiz";

  const leave = () => {
    if (inProgress) {
      trackEvent("literacy_abandon", {
        abandoned_step: test.step,
        grade: test.passage?.grade_level ?? targetGrade,
      });
    }
    clearLiteracyProgress();
    setConfirmExit(false);
    goToList();
  };

  // 진행 중에는 확인 후 나가고, 결과 화면에서는 바로 나간다
  const handleExit = () => {
    if (inProgress) setConfirmExit(true);
    else leave();
  };

  // 안드로이드 뒤로 가기 버튼도 '진단 나가기'와 같게 처리한다 (iOS 스와이프 뒤로 가기는 레이아웃에서 막음)
  const handleExitRef = useRef(handleExit);
  useEffect(() => {
    handleExitRef.current = handleExit;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleExitRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const handleConsultAI = (assessment: LiteracyAssessment) => {
    try {
      storage.setItem(
        CONSULT_CONTEXT_KEY,
        JSON.stringify({
          total_bli_score: assessment.total_bli_score,
          bli_tier: assessment.bli_tier,
          weakest_area_label: assessment.weakest_area_label,
          strength_area_label: assessment.strength_area_label,
          effective_wpm: assessment.effective_wpm,
          grade_label: assessment.grade_label,
          passage_title: assessment.passage_title,
        }),
      );
    } catch {
      // 저장소를 쓸 수 없어도 상담 화면으로는 이동한다
    }
    router.push("/chat?mode=consult&fromLiteracy=1");
  };

  const gradeConfig = getGradeConfig(test.passage?.grade_level ?? targetGrade);

  const header = (
    <View className="bg-white/95 border-b border-gray-100 px-4 pb-3.5" style={{ paddingTop: insets.top + 14 }}>
      <View className="w-full max-w-[640px] self-center flex-row items-center justify-between gap-2">
        <Pressable onPress={handleExit} accessibilityRole="button" className="flex-row items-center gap-1.5 py-1 min-h-11 active:opacity-60">
          <ArrowLeft size={18} color="#374151" />
          <Text className="text-sm font-extrabold text-gray-700">진단 나가기</Text>
        </Pressable>

        <View className="flex-row items-center gap-2 flex-shrink">
          <View className="bg-[#E8F5E9] px-3 py-1 rounded-full flex-shrink">
            <Text className="text-xs font-black text-[#2E5A44]" numberOfLines={1}>
              {activeChild ? `${activeChild.name} · ` : ""}
              {gradeConfig.shortLabel}
            </Text>
          </View>
          {test.step === "words" && test.wordIdx < test.wordQuestions.length && (
            <View className="bg-[#2E5A44] px-3 py-1 rounded-full">
              <Text className="text-white text-xs font-extrabold">
                낱말 퀴즈 {test.wordIdx + 1} / {test.wordQuestions.length}
              </Text>
            </View>
          )}
          {test.step === "reading" && (
            <View className="flex-row items-center gap-1 bg-gray-900 px-3 py-1 rounded-full">
              <Clock size={12} color="#fff" />
              <Text className="text-white text-xs font-extrabold">{formatTime(test.readingSeconds)}</Text>
            </View>
          )}
          {test.step === "quiz" && (
            <View className="bg-[#2E5A44] px-3 py-1 rounded-full">
              <Text className="text-white text-xs font-extrabold">
                문항 {test.currentQIdx + 1} / {test.questions.length}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <Screen header={header} scroll={false}>
      <ScrollView ref={scrollRef} className="flex-1" contentContainerClassName="px-4 pt-6" contentContainerStyle={{ paddingBottom: insets.bottom + 48 }} keyboardShouldPersistTaps="handled">
        {test.step === "loading" && (
          <View className="bg-white rounded-[32px] border border-gray-100 p-10 min-h-[420px] items-center justify-center">
            <LoadingState messages={[`${gradeConfig.label} 수준에 맞는 지문을 불러오고 있어요...`, "4가지 영역의 문항을 준비하고 있어요..."]} />
          </View>
        )}

        {test.step === "submitting" && (
          <View className="bg-white rounded-[32px] border border-gray-100 p-10 min-h-[420px] items-center justify-center">
            <LoadingState messages={["정답을 확인하고 영역별 결과를 정리하고 있어요...", "함께 읽어 볼 만한 도서를 찾고 있어요..."]} />
          </View>
        )}

        {test.step === "words" && (
          <LiteracyWordQuizStep
            questions={test.wordQuestions}
            results={test.wordResults}
            index={test.wordIdx}
            pendingId={test.wordPendingId}
            stats={test.wordStats}
            onAnswer={test.handleWordAnswer}
            onNext={test.handleWordNext}
            onDone={test.handleWordsDone}
          />
        )}

        {test.step === "reading" && test.passage && (
          <LiteracyPassageStep passage={test.passage} gradeConfig={gradeConfig} readingTimeLabel={formatTime(test.readingSeconds)} onFinish={test.handleFinishReading} />
        )}

        {test.step === "quiz" && test.passage && test.currentQuestion && (
          <LiteracyQuizStep
            // 문항이 바뀔 때마다 '지문 다시 보기' 펼침 상태를 초기화한다
            key={test.currentQuestion.id}
            passage={test.passage}
            question={test.currentQuestion}
            questionIndex={test.currentQIdx}
            questionCount={test.questions.length}
            selected={test.selectedOptions[test.currentQuestion.id]}
            onSelect={test.handleSelectOption}
            onMove={test.goToQuestion}
            onSubmit={test.handleSubmitQuiz}
          />
        )}

        {test.step === "report" && test.assessmentResult && (
          <LiteracyReportView assessment={test.assessmentResult} child={activeChild} onRetake={test.retake} onConsultAI={handleConsultAI} />
        )}
      </ScrollView>

      {/* 진단 그만두기 확인 */}
      <ConfirmExitDialog open={confirmExit} onContinue={() => setConfirmExit(false)} onLeave={leave} />
    </Screen>
  );
}

/** 기존 화면과 같은 버튼 배치(계속하기=초록, 나가기=테두리)의 확인 창 */
function ConfirmExitDialog({ open, onContinue, onLeave }: { open: boolean; onContinue: () => void; onLeave: () => void }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onContinue} statusBarTranslucent>
      <View className="flex-1 bg-black/40 items-center justify-center p-6" accessibilityViewIsModal>
        <View className="bg-white rounded-3xl p-6 max-w-sm w-full gap-4" accessibilityRole="alert">
          <Text className="text-base font-black text-ink" accessibilityRole="header">
            진단을 그만둘까요?
          </Text>
          <Text className="text-sm text-gray-600 font-medium leading-relaxed">지금까지 읽은 시간과 고른 답이 사라져요.</Text>
          <View className="flex-row gap-3">
            <Pressable onPress={onContinue} accessibilityRole="button" className="flex-1 py-3 min-h-11 items-center justify-center rounded-2xl bg-[#16A34A] active:opacity-80">
              <Text className="text-white text-sm font-black">계속하기</Text>
            </Pressable>
            <Pressable onPress={onLeave} accessibilityRole="button" className="flex-1 py-3 min-h-11 items-center justify-center rounded-2xl border border-gray-200 active:bg-gray-50">
              <Text className="text-gray-700 text-sm font-extrabold">나가기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
