"use client";

import LiteracyReportCharts from "./LiteracyReportCharts";
import LiteracyReportPrescribedBooks from "./LiteracyReportPrescribedBooks";
import LiteracyReportQuestionList from "./LiteracyReportQuestionList";

import { useState } from "react";
import { toast } from "sonner";
import {
    Award,
    MessageSquareHeart,
    RotateCcw,
    ShieldCheck,
    Share2,
    Loader2,
} from "lucide-react";
import { Child, LiteracyAssessment } from "@shared/types";
import { AREA_METADATA, buildRadarChartData, isLegacyScoring } from "@features/literacy/scoring";
import { useLoginModal } from "@features/auth/LoginModalContext";
import {
    buildShareUrl,
    renderLiteracyShareCard,
    shareOrDownloadCard,
} from "@features/literacy/shareCard";
import { trackEvent } from "@shared/lib/analytics";
import { renderSafeMarkdown } from "@shared/lib/renderSafeMarkdown";

interface LiteracyReportViewProps {
    assessment: LiteracyAssessment;
    child?: Child | null;
    onRetake?: () => void;
    onConsultAI?: (assessment: LiteracyAssessment) => void;
    compact?: boolean;
}

export default function LiteracyReportView({
    assessment,
    child,
    onRetake,
    onConsultAI,
    compact = false,
}: LiteracyReportViewProps) {
    const { openLoginModal } = useLoginModal();
    const childName = child?.name || "우리 아이";
    const radarData = buildRadarChartData(assessment);
    const [sharing, setSharing] = useState(false);

    const handleShareCard = async () => {
        if (sharing) return;
        setSharing(true);
        trackEvent("literacy_share_click", { grade: assessment.grade_level });
        try {
            const blob = await renderLiteracyShareCard(assessment);
            const result = await shareOrDownloadCard(
                blob,
                `우리 아이 문해력 점검 결과 ${assessment.total_bli_score}점 (${assessment.bli_tier}) — Book,ok`,
                buildShareUrl()
            );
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

    // Highlight evidence sentence inside passage content
    const renderHighlightedPassage = (content: string | undefined, evidence: string) => {
        if (!content) return null;
        const cleanEvidence = evidence.trim();
        if (!cleanEvidence || !content.includes(cleanEvidence)) {
            return <p className="text-xs lg:text-sm text-gray-600 leading-relaxed">{content}</p>;
        }
        const parts = content.split(cleanEvidence);
        return (
            <p className="text-xs lg:text-sm text-gray-600 leading-relaxed break-keep">
                {parts[0]}
                <mark className="bg-[#16A34A]/15 text-[#2E5A44] font-extrabold px-1.5 py-0.5 rounded-md border border-[#16A34A]/30">
                    {cleanEvidence}
                </mark>
                {parts.slice(1).join(cleanEvidence)}
            </p>
        );
    };

    const normWpm = assessment.norm_wpm || 135;
    const wpmPercent = Math.min(Math.round((assessment.effective_wpm / normWpm) * 100), 140);

    return (
        <div className="space-y-5 animate-in fade-in duration-300">
            {assessment.saved === false && (
                <div
                    role="status"
                    className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                    <p className="text-xs lg:text-sm font-bold text-amber-900 leading-relaxed break-keep">
                        {assessment.save_status === "guest"
                            ? "로그인하지 않아 이 결과는 저장되지 않았어요. 이 화면을 벗어나면 사라져요."
                            : assessment.save_status === "no_child"
                            ? "자녀를 등록하고 진단하면 결과가 저장돼요. 이 화면을 벗어나면 이번 결과는 사라져요."
                            : "결과를 저장하지 못했어요. 이 화면을 벗어나면 사라지니 공유 카드로 먼저 남겨 두세요."}
                    </p>
                    {assessment.save_status === "guest" && (
                        <button
                            type="button"
                            onClick={openLoginModal}
                            className="shrink-0 bg-[#16A34A] hover:bg-green-700 text-white text-xs font-black px-4 py-2 rounded-xl"
                        >
                            로그인하고 저장하기
                        </button>
                    )}
                </div>
            )}
            {isLegacyScoring(assessment) && (
                <div role="note" className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 text-xs font-bold text-gray-600 leading-relaxed break-keep">
                    이전 방식(점수 보정 포함)으로 계산된 기록이에요. 새 방식의 결과와 점수를 직접 비교하기는 어려워요.
                </div>
            )}

            {/* 1. Top Summary Hero Card */}
            <div className="bg-linear-to-br from-[#2E5A44] to-[#1E3F2F] text-white rounded-[32px] p-6 lg:p-8 shadow-lg relative overflow-hidden">
                <div className="absolute -right-8 -top-8 w-40 h-40 bg-white/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-extrabold tracking-tight text-emerald-100">
                        <ShieldCheck size={14} />
                        Book,ok 문해력 점검 리포트
                    </span>
                    <span className="text-xs font-bold text-emerald-200/80">
                        {assessment.grade_label || `${assessment.grade_level}학년`} 기준 ·{" "}
                        {new Date(assessment.created_at).toLocaleDateString("ko-KR")}
                    </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <p className="text-emerald-100/90 text-xs lg:text-sm font-bold mb-1">
                            {childName}의 종합 점수 (이해 영역 평균)
                        </p>
                        <div className="flex items-baseline gap-2.5">
                            <span className="text-4xl lg:text-5xl font-black tracking-tight text-white">
                                {assessment.total_bli_score}
                            </span>
                            <span className="text-base font-bold text-emerald-200">/ 100점</span>
                            <span className="ml-1 bg-[#FACC15] text-[#1A1A1A] text-xs font-black px-3 py-1 rounded-full shadow-xs inline-flex items-center gap-1">
                                <Award size={13} />
                                {assessment.bli_tier}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:w-auto w-full">
                        <div className="bg-white/10 backdrop-blur-xs rounded-2xl px-3.5 py-2.5 border border-white/10">
                            <span className="text-xs font-bold text-emerald-200 block">🌟 상대적으로 잘한 영역</span>
                            <span className="text-sm font-black text-white">{isBalanced ? "차이 없음" : strengthMeta.label}</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-xs rounded-2xl px-3.5 py-2.5 border border-white/10">
                            <span className="text-xs font-bold text-amber-200 block">🌱 더 살펴볼 영역</span>
                            <span className="text-sm font-black text-[#FACC15]">{isBalanced ? "차이 없음" : weakestMeta.label}</span>
                        </div>
                    </div>
                </div>
            </div>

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
            <div className="bg-white rounded-[32px] border border-gray-100 p-6 lg:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
                <div
                    className="prose prose-sm lg:prose-base max-w-none text-gray-700 leading-relaxed break-keep prose-headings:text-[#2E5A44] prose-headings:font-black prose-strong:text-gray-900"
                    dangerouslySetInnerHTML={{
                        __html: renderSafeMarkdown(assessment.ai_diagnosis_summary),
                    }}
                />
            </div>

            {/* 4. 보완 영역 관련 추천 도서 */}
            <LiteracyReportPrescribedBooks
                books={assessment.prescribed_books}
                childName={childName}
                isBalanced={isBalanced}
                weakestLabel={weakestMeta.label}
                weakestShortLabel={weakestMeta.shortLabel}
            />

            {/* 5. Question-by-Question Review & Grounded Evidence Highlighter */}
            <LiteracyReportQuestionList
                answers={assessment.answers}
                passageContent={assessment.passage_content}
                renderHighlightedPassage={renderHighlightedPassage}
            />

            {/* 6. Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                    type="button"
                    onClick={handleShareCard}
                    disabled={sharing}
                    className="sm:w-auto w-full bg-[#FACC15] hover:bg-yellow-400 disabled:opacity-60 text-[#1A1A1A] font-black py-4 px-6 rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 text-sm active:scale-[0.99]"
                >
                    {sharing ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
                    결과 카드 공유하기
                </button>
                {onConsultAI && (
                    <button
                        type="button"
                        onClick={() => onConsultAI(assessment)}
                        className="flex-1 bg-[#16A34A] hover:bg-green-700 text-white font-black py-4 px-6 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-sm active:scale-[0.99]"
                    >
                        <MessageSquareHeart size={18} />
                        이 진단 결과로 AI 독서 전문가 상담받기
                    </button>
                )}
                {onRetake && (
                    <button
                        type="button"
                        onClick={onRetake}
                        className="sm:w-auto w-full bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-extrabold py-4 px-6 rounded-2xl transition-all flex items-center justify-center gap-2 text-sm active:scale-[0.99]"
                    >
                        <RotateCcw size={16} />
                        새로운 지문으로 다시 진단하기
                    </button>
                )}
            </div>
        </div>
    );
}

