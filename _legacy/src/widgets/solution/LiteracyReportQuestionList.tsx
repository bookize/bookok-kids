"use client";

import { useState, type ReactNode } from "react";
import { BookOpen, CheckCircle2, XCircle, ChevronDown, ChevronUp } from "lucide-react";
import { LiteracyGradedAnswer } from "@shared/types";
import { AREA_METADATA } from "@features/literacy/scoring";

interface LiteracyReportQuestionListProps {
    answers: LiteracyGradedAnswer[];
    passageContent?: string;
    renderHighlightedPassage: (content: string | undefined, evidence: string) => ReactNode;
}

/** 영역별 문항 해설 및 지문 근거 아코디언 목록 */
export default function LiteracyReportQuestionList({
    answers,
    passageContent,
    renderHighlightedPassage,
}: LiteracyReportQuestionListProps) {
    const [expandedQIdx, setExpandedQIdx] = useState<number | null>(null);

    if (!answers || answers.length === 0) return null;

    return (
        <div className="bg-white rounded-[32px] border border-gray-100 p-6 lg:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-2 mb-4">
                <BookOpen size={18} className="text-[#2E5A44]" />
                <h3 className="font-extrabold text-base lg:text-lg text-[#1A1A1A] tracking-tight">
                    영역별 문항 해설 및 지문 근거 확인
                </h3>
            </div>

            <div className="space-y-3">
                {answers.map((ans, idx) => {
                    const isOpen = expandedQIdx === idx;
                    const areaInfo = AREA_METADATA[ans.area] || AREA_METADATA.vocabulary;
                    return (
                        <div
                            key={ans.question_id || idx}
                            className="rounded-2xl border border-gray-100 overflow-hidden bg-[#F9FAFB]"
                        >
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => setExpandedQIdx(isOpen ? null : idx)}
                                className="w-full p-4 flex items-center justify-between text-left hover:bg-gray-100/70 transition-colors"
                            >
                                <div className="flex items-center gap-2.5 pr-2">
                                    {ans.is_correct ? (
                                        <CheckCircle2 size={18} className="text-[#16A34A] shrink-0" />
                                    ) : (
                                        <XCircle size={18} className="text-red-500 shrink-0" />
                                    )}
                                    <span
                                        className={`text-xs font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${areaInfo.badgeColor}`}
                                    >
                                        {areaInfo.label}
                                    </span>
                                    <span className="text-xs lg:text-sm font-bold text-gray-900 line-clamp-1">
                                        Q{idx + 1}. {ans.question}
                                    </span>
                                </div>
                                {isOpen ? (
                                    <ChevronUp size={18} className="text-gray-500 shrink-0" />
                                ) : (
                                    <ChevronDown size={18} className="text-gray-500 shrink-0" />
                                )}
                            </button>

                            {isOpen && (
                                <div className="px-4 pb-4 pt-2 bg-white border-t border-gray-100 space-y-3">
                                    {ans.unsure && (
                                        <p className="text-xs font-bold text-gray-600">🤔 이 문항은 &lsquo;잘 모르겠어요&rsquo;를 골랐어요.</p>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {ans.options.map((opt, oIdx) => {
                                            const isCorrectOpt = oIdx === ans.correct_answer;
                                            const isSelectedOpt = oIdx === ans.selected;
                                            return (
                                                <div
                                                    key={oIdx}
                                                    className={`p-2.5 rounded-xl text-xs font-bold border flex items-start gap-2 ${
                                                        isCorrectOpt
                                                            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                                            : isSelectedOpt
                                                            ? "bg-red-50 border-red-200 text-red-700"
                                                            : "bg-gray-50 border-gray-100 text-gray-500"
                                                    }`}
                                                >
                                                    <span className="shrink-0 font-black">
                                                        {oIdx + 1}.
                                                    </span>
                                                    <span className="flex-1">{opt}</span>
                                                    {isCorrectOpt && (
                                                        <span className="text-xs font-black text-[#16A34A] shrink-0">
                                                            정답
                                                        </span>
                                                    )}
                                                    {!isCorrectOpt && isSelectedOpt && (
                                                        <span className="text-xs font-black text-red-500 shrink-0">
                                                            내 선택
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Evidence Highlight Box (낱말 퀴즈 문항은 지문 근거가 없다) */}
                                    {ans.evidence ? (
                                        <div className="bg-emerald-50/40 rounded-xl p-3.5 border border-emerald-100/80 space-y-1.5">
                                            <span className="text-xs font-black text-[#2E5A44] block">
                                                🔍 지문 속 정답 근거 문장
                                            </span>
                                            {passageContent ? (
                                                renderHighlightedPassage(passageContent, ans.evidence)
                                            ) : (
                                                <p className="text-xs font-bold text-[#2E5A44]">
                                                    &ldquo;{ans.evidence}&rdquo;
                                                </p>
                                            )}
                                        </div>
                                    ) : null}

                                    <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-700 leading-relaxed">
                                        <span className="font-black text-gray-900 mr-1.5">
                                            💡 해설:
                                        </span>
                                        {ans.explanation}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
