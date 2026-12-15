"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@shared/lib/supabase";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import EmptyState from "@shared/ui/EmptyState";
import { AlertTriangle, BookOpenCheck, CheckCircle2, HelpCircle, RefreshCw, Target } from "lucide-react";

interface ItemAnalyticsRow {
    question_id: string;
    grade_level: number;
    passage_title: string | null;
    area: string;
    question_type: string;
    question: string;
    attempt_count: number;
    accuracy_rate: number;
    unsure_rate: number;
    avg_time_sec: number;
    high_group_accuracy: number | null;
    low_group_accuracy: number | null;
    discrimination_index: number | null;
    needs_review: boolean;
    review_reasons: string[];
}

interface ItemAnalyticsPayload {
    summary: {
        total_responses: number;
        unique_items_tested: number;
        total_verified_items: number;
        avg_accuracy_rate: number;
        avg_unsure_rate: number;
        flagged_count: number;
    };
    items: ItemAnalyticsRow[];
}

const GRADE_OPTIONS = [
    { value: "all", label: "전체 학년" },
    { value: "0", label: "유아" },
    { value: "1", label: "1학년" },
    { value: "2", label: "2학년" },
    { value: "3", label: "3학년" },
    { value: "4", label: "4학년" },
    { value: "5", label: "5학년" },
    { value: "6", label: "6학년" },
];

const AREA_NAME: Record<string, string> = {
    vocabulary: "어휘",
    factual: "사실",
    inferential: "추론",
    critical: "비판",
};

/** 관리자 대시보드: 문해력 문항별 정답률·변별도·재검수 필요 문항 분석 위젯 */
export default function LiteracyItemAnalyticsWidget() {
    const [gradeFilter, setGradeFilter] = useState<string>("all");
    const [onlyFlagged, setOnlyFlagged] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [payload, setPayload] = useState<ItemAnalyticsPayload | null>(null);

    const fetchData = useCallback(async (isMountedRef?: { current: boolean }) => {
        setLoading(true);
        setError(null);
        try {
            const param = gradeFilter === "all" ? null : Number(gradeFilter);
            const { data, error: rpcErr } = await supabase.rpc("get_literacy_item_analytics", {
                p_grade_level: param,
            });
            if (isMountedRef && !isMountedRef.current) return;
            if (rpcErr) throw rpcErr;
            setPayload(data as ItemAnalyticsPayload);
        } catch (err) {
            if (isMountedRef && !isMountedRef.current) return;
            setError(err instanceof Error ? err.message : "문항 통계를 불러오지 못했습니다.");
        } finally {
            if (!isMountedRef || isMountedRef.current) setLoading(false);
        }
    }, [gradeFilter]);

    useEffect(() => {
        const ref = { current: true };
        fetchData(ref);
        return () => {
            ref.current = false;
        };
    }, [fetchData]);

    const visibleItems = (payload?.items || []).filter((item) => (onlyFlagged ? item.needs_review : true));

    return (
        <div className="bg-white rounded-4xl border border-gray-100 shadow-sm p-6 md:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                <div>
                    <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                        <Target className="text-[#2E5A44]" size={20} />
                        문해력 문항 품질 · 변별도 분석
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5 font-medium">
                        응답 수 5회 이상 문항 중 정답률 이상(&lt;25% 또는 &gt;95%), &apos;잘 모르겠어요&apos; 과다(&ge;30%), 음수 변별도 문항을 자동 표시합니다.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={gradeFilter}
                        onChange={(e) => setGradeFilter(e.target.value)}
                        aria-label="학년 필터"
                        className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
                    >
                        {GRADE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>

                    <button
                        type="button"
                        onClick={() => setOnlyFlagged((v) => !v)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                            onlyFlagged
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                        }`}
                    >
                        재검수 필요만 ({payload?.summary.flagged_count ?? 0})
                    </button>

                    <button
                        type="button"
                        onClick={() => fetchData()}
                        disabled={loading}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        <RefreshCw size={13} className={loading ? "animate-spin text-green-600" : ""} />
                        새로고침
                    </button>
                </div>
            </div>

            {loading ? (
                <SkeletonLoader count={3} type="list" />
            ) : error ? (
                <div className="rounded-2xl border border-red-100 bg-red-50/70 p-6 text-center space-y-3">
                    <p className="text-sm font-bold text-red-700">{error}</p>
                    <button
                        type="button"
                        onClick={() => fetchData()}
                        className="px-4 py-2 bg-white border border-red-200 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50"
                    >
                        다시 시도
                    </button>
                </div>
            ) : !payload || payload.items.length === 0 ? (
                <EmptyState
                    icon={BookOpenCheck}
                    title="검수 완료 문항이 없습니다"
                    description="선택한 학년에 등록된 문해력 문항이 아직 없습니다."
                />
            ) : (
                <>
                    {/* 요약 KPI */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
                            <div className="text-[11px] font-bold text-gray-400">누적 문항 응답</div>
                            <div className="text-xl font-black text-gray-900 mt-1">{payload.summary.total_responses.toLocaleString()}건</div>
                            <div className="text-[11px] text-gray-500 mt-0.5">출제 문항 {payload.summary.unique_items_tested}/{payload.summary.total_verified_items}개</div>
                        </div>
                        <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100">
                            <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1"><CheckCircle2 size={12} /> 평균 정답률</div>
                            <div className="text-xl font-black text-emerald-900 mt-1">{payload.summary.avg_accuracy_rate}%</div>
                        </div>
                        <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-100">
                            <div className="text-[11px] font-bold text-blue-700 flex items-center gap-1"><HelpCircle size={12} /> 평균 모르겠어요</div>
                            <div className="text-xl font-black text-blue-900 mt-1">{payload.summary.avg_unsure_rate}%</div>
                        </div>
                        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-100">
                            <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1"><AlertTriangle size={12} /> 재검수 권장</div>
                            <div className="text-xl font-black text-amber-900 mt-1">{payload.summary.flagged_count}문항</div>
                        </div>
                    </div>

                    {visibleItems.length === 0 ? (
                        <EmptyState
                            icon={CheckCircle2}
                            title="재검수가 필요한 문항이 없습니다"
                            description="현재 필터 조건에서 이상 지표가 감지된 문항이 없습니다."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-gray-100 text-gray-400 font-bold">
                                        <th className="py-2.5 pr-3">학년/영역</th>
                                        <th className="py-2.5 pr-3">문항 내용</th>
                                        <th className="py-2.5 px-2 text-right">풀이수</th>
                                        <th className="py-2.5 px-2 text-right">정답률</th>
                                        <th className="py-2.5 px-2 text-right">모름</th>
                                        <th className="py-2.5 px-2 text-right">변별도</th>
                                        <th className="py-2.5 pl-3">상태</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {visibleItems.slice(0, 30).map((item) => (
                                        <tr key={item.question_id} className={item.needs_review ? "bg-amber-50/40" : "hover:bg-gray-50/60"}>
                                            <td className="py-2.5 pr-3 whitespace-nowrap font-bold text-gray-700">
                                                {item.grade_level === 0 ? "유아" : `${item.grade_level}학년`} · {AREA_NAME[item.area] || item.area}
                                                {item.question_type !== "passage" && (
                                                    <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">{item.question_type}</span>
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3 max-w-xs truncate text-gray-800 font-medium" title={item.question}>
                                                {item.passage_title ? `[${item.passage_title}] ` : ""}{item.question}
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums text-gray-600">{item.attempt_count}</td>
                                            <td className="py-2.5 px-2 text-right tabular-nums font-bold text-gray-900">
                                                {item.attempt_count > 0 ? `${item.accuracy_rate}%` : "-"}
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums text-gray-500">
                                                {item.attempt_count > 0 ? `${item.unsure_rate}%` : "-"}
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums font-bold">
                                                {item.discrimination_index !== null ? (
                                                    <span className={item.discrimination_index < 0 ? "text-red-600" : "text-emerald-700"}>
                                                        {item.discrimination_index.toFixed(2)}
                                                    </span>
                                                ) : "-"}
                                            </td>
                                            <td className="py-2.5 pl-3 whitespace-nowrap">
                                                {item.needs_review ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                                                        {item.review_reasons?.[0] || "재검수 필요"}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 font-medium">정상</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
