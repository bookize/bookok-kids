import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { trackEvent } from "@shared/lib/analytics";
import { BUTTON_SHADOW } from "./styles";

interface TrialQuestion {
  id: string;
  badge: string;
  prompt: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

const TRIAL_QUESTIONS: readonly TrialQuestion[] = [
  {
    id: "trial-vocab-day",
    badge: "초1~2 · 어휘 감각",
    prompt: "숙제 제출까지 '사흘' 남았다는 알림장! 며칠 남았을까요?",
    options: ["2일", "3일", "4일", "5일"],
    correctIndex: 1,
    explanation: "하루(1일)·이틀(2일)·사흘(3일)·나흘(4일)! '사(4)' 글자 때문에 4일로 헷갈리는 아이들이 정말 많아요.",
  },
  {
    id: "trial-infer-eraser",
    badge: "초1~2 · 추론적 이해",
    prompt: "짝꿍 민준이가 지우개를 잃어버린 채 받아쓰기 시험이 시작됐어요. 민준이의 손이 작게 떨린 까닭은 무엇일까요?",
    options: ["교실이 너무 추워서", "틀려도 고칠 수 없을까 봐 긴장해서", "연필이 무거워서", "선생님이 화를 내셔서"],
    correctIndex: 1,
    explanation: "지우개가 없으면 틀린 글자를 고칠 수 없다는 불안감 때문에 손이 떨린 것을 추론하는 문제예요.",
  },
  {
    id: "trial-critical-fact",
    badge: "초3~6 · 비판·어휘",
    prompt: "글을 읽을 때는 실제로 일어난 '사실'과 글쓴이의 생각인 '의견'을 (   )하여 읽어야 해요.",
    options: ["혼동", "구별", "과장", "생략"],
    correctIndex: 1,
    explanation: "사실과 의견을 정확히 '구별'해야 글쓴이의 주장에 담긴 근거가 타당한지 비판적으로 읽을 수 있어요.",
  },
];

/** 무로그인 1분 3문항 문해력 맛보기 퀴즈 위젯 (기존 웹 랜딩용) */
export default function QuickLiteracyTrialWidget() {
  const router = useRouter();
  const { user } = useAuth();
  const { openLoginModal } = useLoginModal();

  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const isCompleted = stepIdx >= TRIAL_QUESTIONS.length;
  const currentQ = TRIAL_QUESTIONS[Math.min(stepIdx, TRIAL_QUESTIONS.length - 1)];
  const hasAnsweredCurrent = selectedIdx !== null;
  const correctCount = answers.reduce((acc, picked, idx) => acc + (picked === TRIAL_QUESTIONS[idx].correctIndex ? 1 : 0), 0);

  const handlePick = (optionIdx: number) => {
    if (hasAnsweredCurrent) return;
    if (stepIdx === 0) trackEvent("quick_trial_start", { question_id: currentQ.id });
    setSelectedIdx(optionIdx);
  };

  const handleNext = () => {
    if (selectedIdx === null) return;
    if (stepIdx + 1 === TRIAL_QUESTIONS.length) {
      const finalCorrect = correctCount + (selectedIdx === TRIAL_QUESTIONS[stepIdx].correctIndex ? 1 : 0);
      trackEvent("quick_trial_complete", { correct_count: finalCorrect, total_count: TRIAL_QUESTIONS.length });
    }
    setAnswers((prev) => [...prev, selectedIdx]);
    setSelectedIdx(null);
    setStepIdx((prev) => prev + 1);
  };

  const handleReset = () => {
    setStepIdx(0);
    setAnswers([]);
    setSelectedIdx(null);
  };

  return (
    <View className="py-16 bg-surface border-t border-gray-100">
      <View className="px-6">
        <View className="items-center gap-3 mb-10">
          <View className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200">
            <Sparkles size={14} color="#16A34A" />
            <Text className="text-xs font-black text-[#2E5A44]">로그인 없이 1분 체험</Text>
          </View>
          <Text className="text-2xl font-black text-ink tracking-tight text-center">
            우리 아이 어휘·독해 감각, <Text className="text-[#16A34A]">3문항으로 먼저 맛보기</Text>
          </Text>
          <Text className="text-sm text-gray-500 font-medium text-center">아이와 함께 화면을 보며 가볍게 풀어 보세요. 4대 영역(어휘·사실·추론·비판) 정밀 진단으로 바로 이어집니다.</Text>
        </View>

        <View className="bg-white rounded-[32px] border border-emerald-100 p-6" style={{ shadowColor: "#2E5A44", shadowOpacity: 0.06, shadowRadius: 30, shadowOffset: { width: 0, height: 8 }, elevation: 2 }}>
          {!isCompleted ? (
            <View className="gap-6">
              {/* 진행 표시 */}
              <View className="flex-row items-center justify-between gap-3">
                <View className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 flex-shrink">
                  <Text className="text-xs font-black text-[#2E5A44]">{currentQ.badge}</Text>
                </View>
                <View className="flex-row items-center gap-2">
                  <View className="flex-row gap-1.5" importantForAccessibility="no-hide-descendants">
                    {TRIAL_QUESTIONS.map((q, idx) => (
                      <View key={q.id} className={`h-2 rounded-full ${idx < stepIdx ? "w-6 bg-[#16A34A]" : idx === stepIdx ? "w-8 bg-[#2E5A44]" : "w-3 bg-gray-200"}`} />
                    ))}
                  </View>
                  <Text className="text-xs font-extrabold text-gray-500">
                    {stepIdx + 1} / {TRIAL_QUESTIONS.length}
                  </Text>
                </View>
              </View>

              {/* 문항 */}
              <Text className="text-lg font-extrabold text-ink leading-relaxed">
                Q{stepIdx + 1}. {currentQ.prompt}
              </Text>

              {/* 보기 */}
              <View className="gap-3">
                {currentQ.options.map((option, idx) => {
                  const isSelected = selectedIdx === idx;
                  const isCorrect = idx === currentQ.correctIndex;
                  let box = "bg-[#F9FAFB] border-gray-200 active:bg-emerald-50/50";
                  let color = "text-gray-800";
                  if (hasAnsweredCurrent) {
                    if (isCorrect) {
                      box = "bg-emerald-50 border-[#16A34A] border-2";
                      color = "text-[#2E5A44]";
                    } else if (isSelected) {
                      box = "bg-red-50 border-red-300";
                      color = "text-red-700";
                    } else {
                      box = "bg-gray-50 border-gray-100";
                      color = "text-gray-400";
                    }
                  }
                  return (
                    <Pressable
                      key={option}
                      onPress={() => handlePick(idx)}
                      disabled={hasAnsweredCurrent}
                      accessibilityRole="button"
                      className={`p-4 rounded-2xl border flex-row items-center justify-between gap-2 ${box}`}
                    >
                      <Text className={`font-bold text-sm flex-1 ${color}`}>
                        <Text className="font-black">{idx + 1}. </Text>
                        {option}
                      </Text>
                      {hasAnsweredCurrent && isCorrect && <CheckCircle2 size={18} color="#16A34A" />}
                      {hasAnsweredCurrent && !isCorrect && isSelected && <XCircle size={18} color="#EF4444" />}
                    </Pressable>
                  );
                })}
              </View>

              {/* 바로 해설 & 다음 */}
              {hasAnsweredCurrent && (
                <View className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 gap-4">
                  <View className="gap-1">
                    <Text className="text-xs font-black text-[#2E5A44]">
                      {selectedIdx === currentQ.correctIndex ? "정답이에요! 👍" : `아쉬워요! 정답은 '${currentQ.options[currentQ.correctIndex]}'이에요.`}
                    </Text>
                    <Text className="text-xs text-gray-700 font-medium leading-relaxed">{currentQ.explanation}</Text>
                  </View>
                  <Pressable onPress={handleNext} accessibilityRole="button" className="px-5 py-3 rounded-xl bg-[#16A34A] active:bg-green-700 flex-row items-center justify-center gap-1.5">
                    <Text className="text-white font-black text-sm">{stepIdx + 1 === TRIAL_QUESTIONS.length ? "결과 확인하기" : "다음 문항"}</Text>
                    <ArrowRight size={16} color="#fff" />
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            <View className="items-center gap-6 py-4">
              <View className="px-4 py-1.5 rounded-full bg-[#FACC15]/25">
                <Text className="text-ink text-xs font-black">
                  1분 맛보기 완료 · {TRIAL_QUESTIONS.length}문항 중 {correctCount}문항 정답
                </Text>
              </View>
              <Text className="text-2xl font-black text-[#2E5A44] tracking-tight text-center">
                {correctCount === TRIAL_QUESTIONS.length ? "어휘와 추론 감각이 아주 탄탄해요!" : "재미있게 감을 잡았어요! 이제 정밀 진단을 받아볼까요?"}
              </Text>
              <Text className="text-sm text-gray-600 font-medium leading-relaxed text-center">
                북콕의 전체 문해력 진단에서는 유아~초6 학년별 지문 읽기 속도, 어휘·사실·추론·비판 4대 영역 분석, 그리고 맞춤 추천 도서까지 무료로 확인할 수 있어요.
              </Text>

              <View className="w-full items-center gap-3 pt-2">
                <Pressable
                  onPress={() => {
                    trackEvent("quick_trial_cta_click", { target: "literacy_check" });
                    router.navigate({ pathname: "/solution", params: { tab: "literacy" } });
                  }}
                  accessibilityRole="button"
                  className="w-full px-7 py-4 rounded-2xl bg-[#16A34A] active:bg-green-700 flex-row items-center justify-center gap-2"
                  style={BUTTON_SHADOW}
                >
                  <Text className="text-white font-black text-sm">우리 아이 4대 영역 정밀 문해력 진단하기</Text>
                  <ArrowRight size={18} color="#fff" />
                </Pressable>
                {!user && (
                  <Pressable
                    onPress={() => {
                      trackEvent("quick_trial_cta_click", { target: "login_save" });
                      openLoginModal();
                    }}
                    accessibilityRole="button"
                    className="w-full px-6 py-4 rounded-2xl bg-white active:bg-gray-50 border border-emerald-200 items-center"
                  >
                    <Text className="text-[#2E5A44] font-extrabold text-sm">로그인하고 진단 결과 영구 저장하기</Text>
                  </Pressable>
                )}
                <Pressable onPress={handleReset} accessibilityRole="button" className="flex-row items-center gap-1.5 px-4 py-3 min-h-11">
                  <RotateCcw size={14} color="#6B7280" />
                  <Text className="text-xs font-bold text-gray-500">다시 풀기</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
