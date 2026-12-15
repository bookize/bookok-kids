"use client";

import { Clock, Sparkles } from "lucide-react";
import {
    ResponsiveContainer,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    PolarRadiusAxis,
    Radar,
    Tooltip,
    Legend,
} from "recharts";
import { LiteracyAssessment } from "@shared/types";
import { RadarAxisPoint } from "@features/literacy/scoring";

interface LiteracyReportChartsProps {
    assessment: LiteracyAssessment;
    childName: string;
    compact: boolean;
    radarData: RadarAxisPoint[];
    normWpm: number;
    wpmPercent: number;
    isBalanced: boolean;
    weakestMeta: { label: string; coachingGuide: string };
}

/** 문해력 진단 5축 레이더 차트 및 읽기 속도(WPM) 카드 */
export default function LiteracyReportCharts({
    assessment,
    childName,
    compact,
    radarData,
    normWpm,
    wpmPercent,
    isBalanced,
    weakestMeta,
}: LiteracyReportChartsProps) {
    return (
        <div className={`grid ${compact ? "grid-cols-1" : "lg:grid-cols-12"} gap-4`}>
            {/* 5-Axis Radar Chart */}
            <div className={`${compact ? "" : "lg:col-span-7"} bg-white rounded-[32px] border border-gray-100 p-5 lg:p-7 shadow-[0_4px_20px_rgba(0,0,0,0.03)]`}>
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <h3 className="font-extrabold text-base lg:text-lg text-[#1A1A1A] tracking-tight">
                            영역별 결과
                        </h3>
                        <p className="text-xs text-gray-500 font-medium">
                            어휘 · 사실 · 추론 · 비판 영역의 정답률{radarData.length > 4 ? " (읽기 속도는 참고 지표)" : ""}
                        </p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            지문 1편, 영역당 문항 수가 적은 참고용 결과예요. 한 문항 차이로도 달라질 수 있고, 전문적인 진단이 아니에요.
                        </p>
                    </div>
                </div>

                <div className="w-full h-[270px] lg:h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                            <PolarGrid stroke="#E5E7EB" />
                            <PolarAngleAxis
                                dataKey="subject"
                                tick={{ fill: "#1F2937", fontSize: 12, fontWeight: 800 }}
                            />
                            <PolarRadiusAxis
                                angle={90}
                                domain={[0, 100]}
                                tick={{ fontSize: 10, fill: "#9CA3AF" }}
                                tickCount={5}
                            />
                            <Radar
                                name={`${childName} 점수`}
                                dataKey="childScore"
                                stroke="#16A34A"
                                strokeWidth={2.5}
                                fill="#16A34A"
                                fillOpacity={0.35}
                            />
                            <Tooltip
                                contentStyle={{
                                    borderRadius: "16px",
                                    border: "1px solid #F3F4F6",
                                    fontSize: "12px",
                                    fontWeight: 700,
                                }}
                            />
                            <Legend wrapperStyle={{ fontSize: "12px", fontWeight: 700 }} />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>

                {/* 5 Area Score Pills */}
                <div className={`grid ${radarData.length > 4 ? "grid-cols-5" : "grid-cols-4"} gap-1.5 pt-2 border-t border-gray-100`}>
                    {radarData.map((item) => {
                        const isWeakest = !isBalanced && item.key === assessment.weakest_area;
                        return (
                            <div
                                key={item.key}
                                className={`rounded-2xl p-2 text-center border ${
                                    isWeakest
                                        ? "bg-amber-50/70 border-amber-200"
                                        : "bg-gray-50/80 border-gray-100"
                                }`}
                            >
                                <span className="text-xs font-bold text-gray-500 block truncate">
                                    {item.subject.replace("적 이해", "").replace("읽기 ", "")}
                                </span>
                                <span
                                    className={`text-sm font-black ${
                                        isWeakest ? "text-amber-600" : "text-[#2E5A44]"
                                    }`}
                                >
                                    {item.childScore}%
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Fluency (WPM) & Passage Info Card */}
            <div className={`${compact ? "" : "lg:col-span-5"} bg-white rounded-[32px] border border-gray-100 p-5 lg:p-7 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-4`}>
                <div>
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-[#16A34A] flex items-center justify-center">
                            <Clock size={18} />
                        </div>
                        <div>
                            <h3 className="font-extrabold text-base text-[#1A1A1A] tracking-tight">
                                읽기 속도 (참고)
                            </h3>
                            <p className="text-xs text-gray-500 font-semibold">
                                자체 설정한 학년 참고 속도와 비교한 값이에요
                            </p>
                        </div>
                    </div>

                    <div className="bg-[#F9FAFB] rounded-2xl p-4 border border-gray-100 space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-500">응시 지문</span>
                            <span className="text-xs font-extrabold text-gray-900 truncate max-w-[180px]">
                                {assessment.passage_title || "맞춤 진단 지문"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-500">지문 분량 / 소요 시간</span>
                            <span className="text-xs font-extrabold text-gray-900">
                                {assessment.word_count || 90}어절 · {assessment.reading_time_seconds}초
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-500">읽기 속도</span>
                            {typeof assessment.score_fluency === "number" ? (
                                <span className="text-sm font-black text-[#16A34A]">
                                    분당 {assessment.effective_wpm}어절{" "}
                                    <span className="text-xs font-bold text-gray-500">(참고 {normWpm}어절)</span>
                                </span>
                            ) : (
                                <span className="text-xs font-extrabold text-gray-600">측정하지 않았어요</span>
                            )}
                        </div>

                        {typeof assessment.score_fluency !== "number" && (
                            <p className="text-xs text-gray-500 font-medium leading-relaxed break-keep">
                                {assessment.fluency_reason === "toddler"
                                    ? "유아는 부모님과 함께 읽기 때문에 속도를 측정하지 않아요."
                                    : assessment.fluency_reason === "too_fast"
                                    ? "너무 빠르게 넘겨서 속도를 계산하지 않았어요. 천천히 읽어 보면 측정할 수 있어요."
                                    : "읽기 속도 정보가 없는 기록이에요."}
                            </p>
                        )}
                        {/* WPM Gauge Bar */}
                        {typeof assessment.score_fluency === "number" && (
                            <div className="pt-1">
                                <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-linear-to-r from-[#2E5A44] to-[#16A34A] rounded-full transition-all duration-700"
                                        style={{ width: `${Math.min(wpmPercent, 100)}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-xs font-bold text-gray-500 mt-1">
                                    <span>천천히 꼼꼼히</span>
                                    <span className="text-[#16A34A]">참고 속도 ({normWpm}어절)</span>
                                    <span>빠른 독해</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Weak Area Coaching Callout */}
                <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#2E5A44] mb-1">
                        <Sparkles size={14} className="text-[#16A34A]" />
                        가정에서 해볼 수 있는 팁{isBalanced ? "" : ` (${weakestMeta.label})`}
                    </div>
                    <p className="text-xs text-gray-700 font-medium leading-relaxed break-keep">
                        {assessment.coaching_tip || weakestMeta.coachingGuide}
                    </p>
                </div>
            </div>
        </div>
    );
}
