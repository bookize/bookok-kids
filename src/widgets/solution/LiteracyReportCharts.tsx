import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Polygon, Text as SvgText } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { Clock, Sparkles } from "lucide-react-native";
import { LiteracyAssessment } from "@shared/types";
import { RadarAxisPoint } from "@features/literacy/scoring";
import { CARD_SHADOW } from "./styles";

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

const CHART_HEIGHT = 240;

/** recharts RadarChart 대체: 격자·점수 영역·축 라벨·눈금(0~100) */
function RadarSvg({ data, width }: { data: RadarAxisPoint[]; width: number }) {
  const n = data.length;
  const cx = width / 2;
  const cy = CHART_HEIGHT / 2;
  const radius = (Math.min(width, CHART_HEIGHT) / 2) * 0.72;
  const angleOf = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const at = (i: number, r: number) => ({ x: cx + Math.cos(angleOf(i)) * r, y: cy + Math.sin(angleOf(i)) * r });
  const clamp = (v: number) => Math.min(Math.max(v, 0), 100);
  const ring = (r: number) => data.map((_, i) => at(i, r)).map((p) => `${p.x},${p.y}`).join(" ");
  const scorePts = data.map((d, i) => at(i, (radius * clamp(d.childScore)) / 100));

  return (
    <Svg width={width} height={CHART_HEIGHT}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <Polygon key={f} points={ring(radius * f)} fill="none" stroke="#E5E7EB" strokeWidth={1} />
      ))}
      {data.map((_, i) => {
        const p = at(i, radius);
        return <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#E5E7EB" strokeWidth={1} />;
      })}
      <Polygon points={scorePts.map((p) => `${p.x},${p.y}`).join(" ")} fill="#16A34A" fillOpacity={0.35} stroke="#16A34A" strokeWidth={2.5} />
      {scorePts.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#16A34A" />
      ))}
      {/* 반지름 눈금 */}
      {[0, 25, 50, 75, 100].map((t) => (
        <SvgText key={t} x={cx + 3} y={cy - (radius * t) / 100 + 3} fontSize={10} fill="#9CA3AF">
          {String(t)}
        </SvgText>
      ))}
      {/* 축 라벨 */}
      {data.map((d, i) => {
        const p = at(i, radius + 12);
        const anchor = Math.abs(p.x - cx) < 1 ? "middle" : p.x > cx ? "start" : "end";
        const dy = p.y < cy - radius * 0.5 ? -2 : p.y > cy + radius * 0.5 ? 10 : 4;
        return (
          <SvgText key={d.key} x={p.x} y={p.y + dy} fontSize={12} fontWeight="800" fill="#1F2937" textAnchor={anchor}>
            {d.subject}
          </SvgText>
        );
      })}
    </Svg>
  );
}

/** 문해력 진단 5축 레이더 차트 및 읽기 속도(WPM) 카드 */
export default function LiteracyReportCharts({ assessment, childName, radarData, normWpm, wpmPercent, isBalanced, weakestMeta }: LiteracyReportChartsProps) {
  const [chartWidth, setChartWidth] = useState(0);

  return (
    <View className="gap-4">
      {/* 5-Axis Radar Chart */}
      <View className="bg-white rounded-[32px] border border-gray-100 p-5" style={CARD_SHADOW}>
        <View className="mb-2">
          <Text className="font-extrabold text-base text-ink tracking-tight">영역별 결과</Text>
          <Text className="text-xs text-gray-500 font-medium">
            어휘 · 사실 · 추론 · 비판 영역의 정답률{radarData.length > 4 ? " (읽기 속도는 참고 지표)" : ""}
          </Text>
          <Text className="text-xs text-gray-500 font-medium mt-0.5">
            지문 1편, 영역당 문항 수가 적은 참고용 결과예요. 한 문항 차이로도 달라질 수 있고, 전문적인 진단이 아니에요.
          </Text>
        </View>

        <View
          className="w-full"
          style={{ height: CHART_HEIGHT }}
          onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityLabel={radarData.map((d) => `${d.subject} ${d.childScore}점`).join(", ")}
        >
          {chartWidth > 0 && <RadarSvg data={radarData} width={chartWidth} />}
        </View>
        {/* 범례 */}
        <View className="flex-row items-center justify-center gap-1.5 mb-2">
          <View className="w-3 h-3 bg-[#16A34A]" />
          <Text className="text-xs font-bold text-[#16A34A]">{childName} 점수</Text>
        </View>

        {/* 5 Area Score Pills */}
        <View className="flex-row gap-1.5 pt-2 border-t border-gray-100">
          {radarData.map((item) => {
            const isWeakest = !isBalanced && item.key === assessment.weakest_area;
            return (
              <View key={item.key} className={`flex-1 rounded-2xl p-2 items-center border ${isWeakest ? "bg-amber-50/70 border-amber-200" : "bg-gray-50/80 border-gray-100"}`}>
                <Text className="text-xs font-bold text-gray-500" numberOfLines={1}>
                  {item.subject.replace("적 이해", "").replace("읽기 ", "")}
                </Text>
                <Text className={`text-sm font-black ${isWeakest ? "text-amber-600" : "text-[#2E5A44]"}`}>{item.childScore}%</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Fluency (WPM) & Passage Info Card */}
      <View className="bg-white rounded-[32px] border border-gray-100 p-5 gap-4" style={CARD_SHADOW}>
        <View>
          <View className="flex-row items-center gap-2 mb-3">
            <View className="w-9 h-9 rounded-2xl bg-emerald-50 items-center justify-center">
              <Clock size={18} color="#16A34A" />
            </View>
            <View className="flex-1">
              <Text className="font-extrabold text-base text-ink tracking-tight">읽기 속도 (참고)</Text>
              <Text className="text-xs text-gray-500 font-semibold">자체 설정한 학년 참고 속도와 비교한 값이에요</Text>
            </View>
          </View>

          <View className="bg-[#F9FAFB] rounded-2xl p-4 border border-gray-100 gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-xs font-bold text-gray-500">응시 지문</Text>
              <Text className="text-xs font-extrabold text-gray-900 flex-shrink" style={{ maxWidth: 180 }} numberOfLines={1}>
                {assessment.passage_title || "맞춤 진단 지문"}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-gray-500">지문 분량 / 소요 시간</Text>
              <Text className="text-xs font-extrabold text-gray-900">
                {assessment.word_count || 90}어절 · {assessment.reading_time_seconds}초
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-xs font-bold text-gray-500">읽기 속도</Text>
              {typeof assessment.score_fluency === "number" ? (
                <Text className="text-sm font-black text-[#16A34A] flex-shrink text-right">
                  분당 {assessment.effective_wpm}어절 <Text className="text-xs font-bold text-gray-500">(참고 {normWpm}어절)</Text>
                </Text>
              ) : (
                <Text className="text-xs font-extrabold text-gray-600">측정하지 않았어요</Text>
              )}
            </View>

            {typeof assessment.score_fluency !== "number" && (
              <Text className="text-xs text-gray-500 font-medium leading-relaxed">
                {assessment.fluency_reason === "toddler"
                  ? "유아는 부모님과 함께 읽기 때문에 속도를 측정하지 않아요."
                  : assessment.fluency_reason === "too_fast"
                    ? "너무 빠르게 넘겨서 속도를 계산하지 않았어요. 천천히 읽어 보면 측정할 수 있어요."
                    : "읽기 속도 정보가 없는 기록이에요."}
              </Text>
            )}
            {/* WPM Gauge Bar */}
            {typeof assessment.score_fluency === "number" && (
              <View className="pt-1">
                <View className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                  <LinearGradient
                    colors={["#2E5A44", "#16A34A"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ height: "100%", borderRadius: 999, width: `${Math.min(wpmPercent, 100)}%` }}
                  />
                </View>
                <View className="flex-row justify-between mt-1">
                  <Text className="text-xs font-bold text-gray-500">천천히 꼼꼼히</Text>
                  <Text className="text-xs font-bold text-[#16A34A]">참고 속도 ({normWpm}어절)</Text>
                  <Text className="text-xs font-bold text-gray-500">빠른 독해</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Weak Area Coaching Callout */}
        <View className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4">
          <View className="flex-row items-center gap-1.5 mb-1">
            <Sparkles size={14} color="#16A34A" />
            <Text className="text-xs font-black text-[#2E5A44]">가정에서 해볼 수 있는 팁{isBalanced ? "" : ` (${weakestMeta.label})`}</Text>
          </View>
          <Text className="text-xs text-gray-700 font-medium leading-relaxed">{assessment.coaching_tip || weakestMeta.coachingGuide}</Text>
        </View>
      </View>
    </View>
  );
}
