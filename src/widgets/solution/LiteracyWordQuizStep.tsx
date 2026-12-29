import { Pressable, Text, View } from "react-native";
import { Check, ChevronRight, Flame, Sparkles, Star, X } from "lucide-react-native";
import { LiteracyQuestion, LiteracyWordType } from "@shared/types";
import type { LiteracyWordCheckResult } from "@features/literacy/api";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface WordStats {
  combo: number;
  best: number;
  correct: number;
  answered: number;
}

interface LiteracyWordQuizStepProps {
  questions: LiteracyQuestion[];
  results: Record<string, LiteracyWordCheckResult>;
  index: number;
  pendingId: string | null;
  stats: WordStats;
  onAnswer: (question: LiteracyQuestion, optionIdx: number) => void;
  onNext: () => void;
  onDone: () => void;
}

const TYPE_META: Record<LiteracyWordType, { emoji: string; label: string; hint: string }> = {
  cloze: { emoji: "✏️", label: "빈칸 채우기", hint: "빈칸에 어울리는 낱말을 골라요" },
  synonym: { emoji: "🤝", label: "비슷한말 찾기", hint: "뜻이 비슷한 낱말을 골라요" },
  antonym: { emoji: "↔️", label: "반대말 찾기", hint: "뜻이 반대인 낱말을 골라요" },
  meaning: { emoji: "🔍", label: "뜻 맞히기", hint: "낱말의 뜻을 알아맞혀요" },
  spelling: { emoji: "✅", label: "맞춤법 찾기", hint: "바르게 쓴 것을 골라요" },
  odd_one_out: { emoji: "🧩", label: "다른 낱말 찾기", hint: "나머지와 어울리지 않는 낱말을 골라요" },
};

const RIGHT_CHEERS = ["정답이에요! 🎉", "맞았어요! 👏", "대단해요! ⭐", "척척이네요! 😎", "잘 알고 있어요! 🌟"];
const WRONG_CHEERS = ["아깝네요! 같이 알아봐요 💪", "괜찮아요, 이렇게 외워 봐요 🌱", "다음엔 맞힐 수 있어요! 🍀"];

/** 결과 문구: 낱말 퀴즈 결과를 점수·수준으로 단정하지 않고 격려만 한다 */
function summaryMessage(correct: number, total: number): { emoji: string; text: string } {
  const ratio = total === 0 ? 0 : correct / total;
  if (ratio === 1) return { emoji: "🏆", text: "모든 낱말을 맞혔어요! 낱말 박사예요." };
  if (ratio >= 0.67) return { emoji: "🎉", text: "낱말을 아주 잘 알고 있어요!" };
  if (ratio >= 0.34) return { emoji: "🌟", text: "잘했어요! 새로 알게 된 낱말이 생겼네요." };
  return { emoji: "🌱", text: "오늘 새 낱말을 많이 만났어요. 천천히 익혀 봐요." };
}

export default function LiteracyWordQuizStep({ questions, results, index, pendingId, stats, onAnswer, onNext, onDone }: LiteracyWordQuizStepProps) {
  const total = questions.length;

  // 마지막 문항까지 끝나면 요약 화면
  if (index >= total) {
    const msg = summaryMessage(stats.correct, total);
    return (
      <View className="bg-white rounded-[32px] border border-gray-100 p-8 items-center gap-5" style={CARD_SHADOW}>
        <Text className="text-6xl" importantForAccessibility="no" accessibilityElementsHidden>
          {msg.emoji}
        </Text>
        <Text className="text-xl font-black text-ink">낱말 퀴즈 끝!</Text>
        <View className="flex-row justify-center gap-1.5" accessible accessibilityLabel={`${total}문제 중 ${stats.correct}문제 정답`}>
          {questions.map((q) =>
            results[q.id]?.is_correct ? <Star key={q.id} size={30} color="#FACC15" fill="#FACC15" /> : <Star key={q.id} size={30} color="#E5E7EB" />,
          )}
        </View>
        <View className="items-center">
          <Text className="text-sm font-bold text-gray-700 text-center">
            {total}문제 중 <Text className="text-[#16A34A] font-black">{stats.correct}문제</Text>를 맞혔어요
          </Text>
          {stats.best >= 2 && (
            <View className="flex-row items-center gap-1 mt-1">
              <Flame size={14} color="#EA580C" />
              <Text className="text-orange-600 font-black text-sm">최고 {stats.best}연속 정답!</Text>
            </View>
          )}
        </View>
        <Text className="text-sm text-gray-600 font-medium text-center">{msg.text}</Text>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          className="w-full py-4 rounded-2xl bg-[#16A34A] active:bg-green-700 flex-row items-center justify-center gap-1.5"
          style={BUTTON_SHADOW}
        >
          <Text className="text-white text-sm font-black">이제 짧은 글을 읽어 볼까요?</Text>
          <ChevronRight size={16} color="#fff" />
        </Pressable>
        <Text className="text-xs text-gray-500 font-medium text-center">글을 읽은 뒤에는 내용을 묻는 문제를 풀어요. 글은 문제를 풀 때 다시 볼 수 있어요.</Text>
      </View>
    );
  }

  const question = questions[index];
  const result = results[question.id];
  const answered = !!result;
  const pending = pendingId === question.id;
  const meta = (question.question_type && TYPE_META[question.question_type]) || TYPE_META.meaning;
  const isLast = index === total - 1;
  const cheer = result?.is_correct ? RIGHT_CHEERS[index % RIGHT_CHEERS.length] : WRONG_CHEERS[index % WRONG_CHEERS.length];

  const optionBox = (oIdx: number) => {
    const base = "w-full p-4 rounded-2xl border flex-row items-center gap-3";
    if (!answered) return `${base} bg-[#F9FAFB] border-gray-100 active:bg-gray-100 ${pending ? "opacity-60" : ""}`;
    if (oIdx === result.correct_answer) return `${base} bg-[#E8F5E9] border-[#16A34A] border-2`;
    if (oIdx === result.selected) return `${base} bg-red-50 border-red-300`;
    return `${base} bg-gray-50 border-gray-100`;
  };
  const optionText = (oIdx: number) => {
    if (!answered) return "text-gray-800";
    if (oIdx === result.correct_answer) return "text-[#14532D]";
    if (oIdx === result.selected) return "text-red-700";
    return "text-gray-400";
  };

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <View
          className="flex-row gap-1.5"
          accessibilityRole="progressbar"
          accessibilityLabel={`낱말 퀴즈 ${index + 1} / ${total}`}
          accessibilityValue={{ min: 1, max: total, now: index + 1 }}
        >
          {questions.map((q, i) => {
            const r = results[q.id];
            return (
              <View
                key={q.id}
                className={`w-7 h-2.5 rounded-full ${r ? (r.is_correct ? "bg-[#16A34A]" : "bg-red-300") : i === index ? "bg-[#2E5A44]" : "bg-gray-200"}`}
              />
            );
          })}
        </View>
        {stats.combo >= 2 && (
          <View className="flex-row items-center gap-1 bg-orange-50 border border-orange-100 px-3 py-1 rounded-full">
            <Flame size={13} color="#EA580C" />
            <Text className="text-xs font-black text-orange-600">{stats.combo}연속 정답!</Text>
          </View>
        )}
      </View>

      <View className="bg-white rounded-[32px] border border-gray-100 p-6 gap-6" style={CARD_SHADOW}>
        <View>
          <View className="self-start flex-row items-center gap-1.5 px-3 py-1 rounded-full border bg-emerald-50 border-emerald-200 mb-3">
            <Text className="text-xs font-extrabold text-emerald-700">
              {meta.emoji} 낱말 퀴즈 · {meta.label}
            </Text>
          </View>
          <Text className="text-xs font-bold text-gray-500 mb-2">{meta.hint}</Text>
          <Text className="text-xl font-black text-ink leading-snug">{question.question}</Text>
        </View>

        <View className="gap-3" accessibilityRole="radiogroup" accessibilityLabel={`낱말 퀴즈 ${index + 1}번 보기`}>
          {question.options.map((opt, oIdx) => (
            <Pressable
              key={oIdx}
              accessibilityRole="radio"
              accessibilityState={{ checked: answered && result.selected === oIdx, disabled: answered || pending }}
              disabled={answered || pending}
              onPress={() => onAnswer(question, oIdx)}
              className={optionBox(oIdx)}
            >
              <View
                className={`w-7 h-7 rounded-full items-center justify-center ${
                  answered && oIdx === result.correct_answer
                    ? "bg-[#16A34A]"
                    : answered && oIdx === result.selected
                      ? "bg-red-400"
                      : "bg-white border border-gray-200"
                }`}
              >
                {answered && oIdx === result.correct_answer ? (
                  <Check size={14} color="#fff" />
                ) : answered && oIdx === result.selected ? (
                  <X size={14} color="#fff" />
                ) : (
                  <Text className="text-xs font-black text-gray-500">{oIdx + 1}</Text>
                )}
              </View>
              <Text className={`flex-1 font-bold text-base ${optionText(oIdx)}`}>{opt}</Text>
            </Pressable>
          ))}
        </View>

        <View accessibilityLiveRegion="polite">
          {answered && (
            <View className={`rounded-2xl p-4 gap-1.5 ${result.is_correct ? "bg-emerald-50 border border-emerald-100" : "bg-amber-50 border border-amber-100"}`}>
              <Text className={`text-sm font-black ${result.is_correct ? "text-emerald-800" : "text-amber-800"}`}>{cheer}</Text>
              <Text className="text-xs font-medium text-gray-700 leading-relaxed">
                <Text className="font-black text-gray-900">💡 </Text>
                {result.explanation}
              </Text>
            </View>
          )}
        </View>

        <Pressable
          disabled={!answered}
          onPress={onNext}
          accessibilityRole="button"
          accessibilityState={{ disabled: !answered }}
          className={`w-full py-4 rounded-2xl flex-row items-center justify-center gap-1.5 ${answered ? "bg-[#2E5A44] active:bg-[#1E3F2F]" : "bg-gray-200"}`}
        >
          {isLast ? (
            <>
              <Sparkles size={16} color={answered ? "#fff" : "#6B7280"} />
              <Text className={`text-sm font-black ${answered ? "text-white" : "text-gray-500"}`}>결과 보기</Text>
            </>
          ) : (
            <>
              <Text className={`text-sm font-black ${answered ? "text-white" : "text-gray-500"}`}>다음 문제</Text>
              <ChevronRight size={16} color={answered ? "#fff" : "#6B7280"} />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}
