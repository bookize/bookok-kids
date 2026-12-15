import { useMemo } from "react";
import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Book } from "@shared/types";

interface ReadingCategoryChartProps {
  books: Book[];
}

const COLORS = ["#4ade80", "#60a5fa", "#f472b6", "#fbbf24", "#a78bfa", "#9ca3af"];

const SIZE = 180;
const INNER = 60;
const OUTER = 80;
const PADDING_ANGLE = 5;

/** 도넛 조각(각도는 도 단위, 12시 방향에서 시계 방향) */
function arcPath(cx: number, cy: number, r0: number, r1: number, startDeg: number, endDeg: number) {
  const rad = (d: number) => ((d - 90) * Math.PI) / 180;
  const p = (r: number, d: number) => `${cx + r * Math.cos(rad(d))} ${cy + r * Math.sin(rad(d))}`;
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${p(r1, startDeg)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, endDeg)} L ${p(r0, endDeg)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, startDeg)} Z`;
}

/** 조각별 시작·끝 각도 계산 (조각 사이 간격 포함) */
function buildSlices(data: { name: string; value: number }[]) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const pad = data.length > 1 ? PADDING_ANGLE : 0;
  const available = 360 - pad * data.length;
  const slices: { name: string; value: number; start: number; end: number; color: string }[] = [];
  let angle = 0;
  for (let i = 0; i < data.length; i++) {
    const sweep = Math.max((data[i].value / total) * available, 0.01);
    slices.push({ ...data[i], start: angle, end: angle + Math.min(sweep, 359.99), color: COLORS[i % COLORS.length] });
    angle += sweep + pad;
  }
  return slices;
}

/** recharts PieChart(도넛) 대체: 분류별 권수 비율 + 오른쪽 범례 */
export default function ReadingCategoryChart({ books }: ReadingCategoryChartProps) {
  // 분류별 권수 계산
  const data = useMemo(() => {
    const categoryCounts: { [key: string]: number } = {};
    books.forEach((book) => {
      // "국내도서>어린이>과학" 같은 경로면 마지막 단계만 쓴다
      const cat = book.category ? book.category.split(">").pop()?.trim() || "기타" : "기타";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
    return Object.entries(categoryCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6); // 상위 6개 분류
  }, [books]);

  if (books.length === 0) {
    return <Text className="text-center text-gray-400 py-10">데이터가 없습니다.</Text>;
  }

  const slices = buildSlices(data);

  return (
    <View
      className="w-full flex-row items-center justify-center gap-4"
      style={{ minHeight: 220 }}
      accessible
      accessibilityLabel={data.map((d) => `${d.name} ${d.value}권`).join(", ")}
    >
      <Svg width={SIZE} height={SIZE}>
        {slices.map((s) => (
          <Path key={s.name} d={arcPath(SIZE / 2, SIZE / 2, INNER, OUTER, s.start, s.end)} fill={s.color} />
        ))}
      </Svg>
      <View className="gap-1.5 flex-shrink">
        {slices.map((s) => (
          <View key={s.name} className="flex-row items-center gap-1.5">
            <View className="w-3 h-3" style={{ backgroundColor: s.color }} />
            <Text className="text-xs font-bold text-gray-700 flex-shrink" numberOfLines={1}>
              {s.name} {s.value}권
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
