"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { trackEvent } from "@shared/lib/analytics";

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
        options: [
            "교실이 너무 추워서",
            "틀려도 고칠 수 없을까 봐 긴장해서",
            "연필이 무거워서",
            "선생님이 화를 내셔서",
        ],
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

/** 랜딩 페이지용 무로그인 1분 3문항 문해력 맛보기 퀴즈 위젯 */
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
    const correctCount = answers.reduce(
        (acc, picked, idx) => acc + (picked === TRIAL_QUESTIONS[idx].correctIndex ? 1 : 0),
        0,
    );

    const handlePick = (optionIdx: number) => {
        if (hasAnsweredCurrent) return;
        if (stepIdx === 0) trackEvent("quick_trial_start", { question_id: currentQ.id });
        setSelectedIdx(optionIdx);
    };

    const handleNext = () => {
        if (selectedIdx === null) return;
        if (stepIdx + 1 === TRIAL_QUESTIONS.length) {
            const finalCorrect =
                correctCount + (selectedIdx === TRIAL_QUESTIONS[stepIdx].correctIndex ? 1 : 0);
            trackEvent("quick_trial_complete", {
                correct_count: finalCorrect,
                total_count: TRIAL_QUESTIONS.length,
            });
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
        <section id="quick-trial" className="py-16 sm:py-24 bg-[#FDFDFD] border-t border-gray-100">
            <div className="max-w-4xl mx-auto px-6">
                <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-black text-[#2E5A44]">
                        <Sparkles size={14} className="text-[#16A34A]" />
                        로그인 없이 1분 체험
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black text-[#1A1A1A] tracking-tight break-keep">
                        우리 아이 어휘·독해 감각,{" "}
                        <span className="text-[#16A34A]">3문항으로 먼저 맛보기</span>
                    </h2>
                    <p className="text-sm sm:text-base text-gray-500 font-medium break-keep">
                        아이와 함께 화면을 보며 가볍게 풀어 보세요. 4대 영역(어휘·사실·추론·비판) 정밀 진단으로 바로 이어집니다.
                    </p>
                </div>

                <div className="bg-white rounded-[32px] border border-emerald-100 p-6 sm:p-8 shadow-[0_8px_30px_rgba(46,90,68,0.06)]">
                    {!isCompleted ? (
                        <div className="space-y-6">
                            {/* Progress Header */}
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-50 text-[#2E5A44] border border-emerald-200">
                                    {currentQ.badge}
                                </span>
                                <div className="flex items-center gap-2">
                                    <div className="flex gap-1.5" aria-hidden="true">
                                        {TRIAL_QUESTIONS.map((q, idx) => (
                                            <span
                                                key={q.id}
                                                className={`h-2 rounded-full transition-all ${
                                                    idx < stepIdx
                                                        ? "w-6 bg-[#16A34A]"
                                                        : idx === stepIdx
                                                        ? "w-8 bg-[#2E5A44]"
                                                        : "w-3 bg-gray-200"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-xs font-extrabold text-gray-500">
                                        {stepIdx + 1} / {TRIAL_QUESTIONS.length}
                                    </span>
                                </div>
                            </div>

                            {/* Question */}
                            <h3 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A] leading-relaxed break-keep">
                                Q{stepIdx + 1}. {currentQ.prompt}
                            </h3>

                            {/* Options */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {currentQ.options.map((option, idx) => {
                                    const isSelected = selectedIdx === idx;
                                    const isCorrect = idx === currentQ.correctIndex;
                                    let btnStyle =
                                        "bg-[#F9FAFB] hover:bg-emerald-50/50 border-gray-200 text-gray-800";

                                    if (hasAnsweredCurrent) {
                                        if (isCorrect) {
                                            btnStyle = "bg-emerald-50 border-[#16A34A] text-[#2E5A44] ring-2 ring-[#16A34A]/20";
                                        } else if (isSelected) {
                                            btnStyle = "bg-red-50 border-red-300 text-red-700";
                                        } else {
                                            btnStyle = "bg-gray-50 border-gray-100 text-gray-400";
                                        }
                                    }

                                    return (
                                        <button
                                            key={option}
                                            type="button"
                                            onClick={() => handlePick(idx)}
                                            disabled={hasAnsweredCurrent}
                                            className={`p-4 rounded-2xl border text-left font-bold text-sm transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnStyle}`}
                                        >
                                            <span>
                                                <span className="font-black mr-2">{idx + 1}.</span>
                                                {option}
                                            </span>
                                            {hasAnsweredCurrent && isCorrect && (
                                                <CheckCircle2 size={18} className="text-[#16A34A] shrink-0" />
                                            )}
                                            {hasAnsweredCurrent && !isCorrect && isSelected && (
                                                <XCircle size={18} className="text-red-500 shrink-0" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Immediate Explanation & Next */}
                            {hasAnsweredCurrent && (
                                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200">
                                    <div className="space-y-1">
                                        <span className="text-xs font-black text-[#2E5A44] block">
                                            {selectedIdx === currentQ.correctIndex
                                                ? "정답이에요! 👍"
                                                : `아쉬워요! 정답은 '${currentQ.options[currentQ.correctIndex]}'이에요.`}
                                        </span>
                                        <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed break-keep">
                                            {currentQ.explanation}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        className="shrink-0 px-5 py-3 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-black text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                        {stepIdx + 1 === TRIAL_QUESTIONS.length ? "결과 확인하기" : "다음 문항"}
                                        <ArrowRight size={16} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="text-center space-y-6 py-4 animate-in fade-in duration-300">
                            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FACC15]/25 text-[#1A1A1A] text-xs font-black">
                                1분 맛보기 완료 · {TRIAL_QUESTIONS.length}문항 중 {correctCount}문항 정답
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-black text-[#2E5A44] tracking-tight break-keep">
                                {correctCount === TRIAL_QUESTIONS.length
                                    ? "어휘와 추론 감각이 아주 탄탄해요!"
                                    : "재미있게 감을 잡았어요! 이제 정밀 진단을 받아볼까요?"}
                            </h3>
                            <p className="text-sm text-gray-600 font-medium max-w-xl mx-auto leading-relaxed break-keep">
                                북콕의 전체 문해력 진단에서는 유아~초6 학년별 지문 읽기 속도, 어휘·사실·추론·비판 4대 영역 분석, 그리고 맞춤 추천 도서까지 무료로 확인할 수 있어요.
                            </p>

                            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        trackEvent("quick_trial_cta_click", { target: "literacy_check" });
                                        router.push("/solution?tab=literacy");
                                    }}
                                    className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-[#16A34A] hover:bg-green-700 text-white font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
                                >
                                    우리 아이 4대 영역 정밀 문해력 진단하기
                                    <ArrowRight size={18} />
                                </button>
                                {!user && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            trackEvent("quick_trial_cta_click", { target: "login_save" });
                                            openLoginModal();
                                        }}
                                        className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white hover:bg-gray-50 text-[#2E5A44] border border-emerald-200 font-extrabold text-sm transition-colors cursor-pointer"
                                    >
                                        로그인하고 진단 결과 영구 저장하기
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                                >
                                    <RotateCcw size={14} /> 다시 풀기
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
