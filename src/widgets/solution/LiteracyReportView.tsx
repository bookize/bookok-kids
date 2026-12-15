import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View, type HostInstance } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Award, MessageSquareHeart, RotateCcw, Share2, ShieldCheck } from "lucide-react-native";
import { Child, LiteracyAssessment } from "@shared/types";
import { AREA_METADATA, buildRadarChartData, isLegacyScoring } from "@features/literacy/scoring";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { LiteracyShareCard, buildShareUrl, renderLiteracyShareCard, shareOrDownloadCard } from "@features/literacy/shareCard";
import { trackEvent } from "@shared/lib/analytics";
import MarkdownText from "@shared/ui/MarkdownText";
import { useToast } from "@shared/ui/Toast";
import LiteracyReportCharts from "./LiteracyReportCharts";
import LiteracyReportPrescribedBooks from "./LiteracyReportPrescribedBooks";
import LiteracyReportQuestionList from "./LiteracyReportQuestionList";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface LiteracyReportViewProps {
  assessment: LiteracyAssessment;
  child?: Child | null;
  onRetake?: () => void;
  onConsultAI?: (assessment: LiteracyAssessment) => void;
  compact?: boolean;
}

export default function LiteracyReportView({ assessment, child, onRetake, onConsultAI, compact = false }: LiteracyReportViewProps) {
  const { openLoginModal } = useLoginModal();
  const toast = useToast();
  const childName = child?.name || "우리 아이";
  const radarData = buildRadarChartData(assessment);
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<HostInstance>(null);

  const handleShareCard = async () => {
    if (sharing) return;
    setSharing(true);
    trackEvent("literacy_share_click", { grade: assessment.grade_level });
    try {
      const uri = await renderLiteracyShareCard(cardRef);
      const result = await shareOrDownloadCard(uri, `우리 아이 문해력 점검 결과 ${assessment.total_bli_score}점 (${assessment.bli_tier}) — Book,ok`, buildShareUrl());
      if (result === "downloaded") {
        toast.success("카드 이미지를 저장했어요. SNS에 올려 보세요!");
      }
      if (result !== "cancelled") {
        trackEvent("literacy_share_done", { method: result, grade: assessment.grade_level });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "공유 카드를 만들지 못했어요.");
    } finally {
      setSharing(false);
    }
  };

  const isBalanced = assessment.weakest_area === "balanced";
  const weakestMeta = AREA_METADATA[assessment.weakest_area] || AREA_METADATA.balanced;
  const strengthMeta = AREA_METADATA[assessment.strength_area] || AREA_METADATA.balanced;

  // 지문 안에서 근거 문장을 강조한다
  const renderHighlightedPassage = (content: string | undefined, evidence: string) => {
    if (!content) return null;
    const cleanEvidence = evidence.trim();
    if (!cleanEvidence || !content.includes(cleanEvidence)) {
      return <Text className="text-xs text-gray-600 leading-relaxed">{content}</Text>;
    }
    const parts = content.split(cleanEvidence);
    return (
      <Text className="text-xs text-gray-600 leading-relaxed">
        {parts[0]}
        <Text className="bg-[#16A34A]/15 text-[#2E5A44] font-extrabold">{cleanEvidence}</Text>
        {parts.slice(1).join(cleanEvidence)}
      </Text>
    );
  };

  const normWpm = assessment.norm_wpm || 135;
  const wpmPercent = Math.min(Math.round((assessment.effective_wpm / normWpm) * 100), 140);

  return (
    <View className="gap-5">
      {/* 공유 카드 캡처용(화면 밖) */}
      <LiteracyShareCard ref={cardRef} assessment={assessment} />

      {assessment.saved === false && (
        <View accessibilityRole="alert" className="bg-amber-50 border border-amber-200 rounded-2xl p-4 gap-3">
          <Text className="text-xs font-bold text-amber-900 leading-relaxed">
            {assessment.save_status === "guest"
              ? "로그인하지 않아 이 결과는 저장되지 않았어요. 이 화면을 벗어나면 사라져요."
              : assessment.save_status === "no_child"
                ? "자녀를 등록하고 진단하면 결과가 저장돼요. 이 화면을 벗어나면 이번 결과는 사라져요."
                : "결과를 저장하지 못했어요. 이 화면을 벗어나면 사라지니 공유 카드로 먼저 남겨 두세요."}
          </Text>
          {assessment.save_status === "guest" && (
            <Pressable onPress={openLoginModal} accessibilityRole="button" className="self-start bg-[#16A34A] active:bg-green-700 px-4 py-2 min-h-11 justify-center rounded-xl">
              <Text className="text-white text-xs font-black">로그인하고 저장하기</Text>
            </Pressable>
          )}
        </View>
      )}
      {isLegacyScoring(assessment) && (
        <View className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
          <Text className="text-xs font-bold text-gray-600 leading-relaxed">이전 방식(점수 보정 포함)으로 계산된 기록이에요. 새 방식의 결과와 점수를 직접 비교하기는 어려워요.</Text>
        </View>
      )}

      {/* 1. Top Summary Hero Card */}
      <LinearGradient
        colors={["#2E5A44", "#1E3F2F"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 32, padding: 24, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
      >
        <View pointerEvents="none" className="absolute -right-8 -top-8 w-40 h-40 bg-white/5 rounded-full" />
        <View className="flex-row flex-wrap items-center justify-between gap-2 mb-4">
          <View className="flex-row items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full">
            <ShieldCheck size={14} color="#D1FAE5" />
            <Text className="text-xs font-extrabold tracking-tight text-emerald-100">Book,ok 문해력 점검 리포트</Text>
          </View>
          <Text className="text-xs font-bold text-emerald-200/80">
            {assessment.grade_label || `${assessment.grade_level}학년`} 기준 · {new Date(assessment.created_at).toLocaleDateString("ko-KR")}
          </Text>
        </View>

        <View className="gap-4">
          <View>
            <Text className="text-emerald-100/90 text-xs font-bold mb-1">{childName}의 종합 점수 (이해 영역 평균)</Text>
            <View className="flex-row items-baseline flex-wrap gap-2.5">
              <Text className="text-4xl font-black tracking-tight text-white">{assessment.total_bli_score}</Text>
              <Text className="text-base font-bold text-emerald-200">/ 100점</Text>
              <View className="ml-1 bg-[#FACC15] px-3 py-1 rounded-full flex-row items-center gap-1 self-center">
                <Award size={13} color="#1A1A1A" />
                <Text className="text-ink text-xs font-black">{assessment.bli_tier}</Text>
              </View>
            </View>
          </View>

          <View className="flex-row gap-2.5 w-full">
            <View className="flex-1 bg-white/10 rounded-2xl px-3.5 py-2.5 border border-white/10">
              <Text className="text-xs font-bold text-emerald-200">🌟 상대적으로 잘한 영역</Text>
              <Text className="text-sm font-black text-white">{isBalanced ? "차이 없음" : strengthMeta.label}</Text>
            </View>
            <View className="flex-1 bg-white/10 rounded-2xl px-3.5 py-2.5 border border-white/10">
              <Text className="text-xs font-bold text-amber-200">🌱 더 살펴볼 영역</Text>
              <Text className="text-sm font-black text-[#FACC15]">{isBalanced ? "차이 없음" : weakestMeta.label}</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* 2. 5-Axis Radar Chart & Fluency WPM Card */}
      <LiteracyReportCharts
        assessment={assessment}
        childName={childName}
        compact={compact}
        radarData={radarData}
        normWpm={normWpm}
        wpmPercent={wpmPercent}
        isBalanced={isBalanced}
        weakestMeta={weakestMeta}
      />

      {/* 3. AI Diagnosis Expert Summary */}
      <View className="bg-white rounded-[32px] border border-gray-100 p-6" style={CARD_SHADOW}>
        <MarkdownText className="text-sm leading-6 text-gray-700">{assessment.ai_diagnosis_summary}</MarkdownText>
      </View>

      {/* 4. 보완 영역 관련 추천 도서 */}
      <LiteracyReportPrescribedBooks
        books={assessment.prescribed_books}
        childName={childName}
        isBalanced={isBalanced}
        weakestLabel={weakestMeta.label}
        weakestShortLabel={weakestMeta.shortLabel}
      />

      {/* 5. Question-by-Question Review & Grounded Evidence Highlighter */}
      <LiteracyReportQuestionList answers={assessment.answers} passageContent={assessment.passage_content} renderHighlightedPassage={renderHighlightedPassage} />

      {/* 6. Action Buttons */}
      <View className="gap-3 pt-1">
        <Pressable
          onPress={handleShareCard}
          disabled={sharing}
          accessibilityRole="button"
          accessibilityState={{ disabled: sharing, busy: sharing }}
          className={`w-full bg-[#FACC15] active:bg-yellow-400 py-4 px-6 rounded-2xl flex-row items-center justify-center gap-2 ${sharing ? "opacity-60" : ""}`}
          style={CARD_SHADOW}
        >
          {sharing ? <ActivityIndicator size="small" color="#1A1A1A" /> : <Share2 size={18} color="#1A1A1A" />}
          <Text className="text-ink font-black text-sm">결과 카드 공유하기</Text>
        </Pressable>
        {onConsultAI && (
          <Pressable
            onPress={() => onConsultAI(assessment)}
            accessibilityRole="button"
            className="w-full bg-[#16A34A] active:bg-green-700 py-4 px-6 rounded-2xl flex-row items-center justify-center gap-2"
            style={BUTTON_SHADOW}
          >
            <MessageSquareHeart size={18} color="#fff" />
            <Text className="text-white font-black text-sm">이 진단 결과로 AI 독서 전문가 상담받기</Text>
          </Pressable>
        )}
        {onRetake && (
          <Pressable
            onPress={onRetake}
            accessibilityRole="button"
            className="w-full bg-white active:bg-gray-50 border border-gray-200 py-4 px-6 rounded-2xl flex-row items-center justify-center gap-2"
          >
            <RotateCcw size={16} color="#374151" />
            <Text className="text-gray-700 font-extrabold text-sm">새로운 지문으로 다시 진단하기</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
