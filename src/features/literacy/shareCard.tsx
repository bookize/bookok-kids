import type { Ref } from "react";
import { View, type HostInstance } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Line, Polygon, Rect, Stop, Text as SvgText, TSpan } from "react-native-svg";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { LiteracyAssessment } from "@shared/types";
import { AREA_METADATA, buildRadarChartData } from "./scoring";

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
/** 화면에 그리는 크기(1/3). 캡처할 때 1080x1350 으로 키운다 */
const VIEW_SCALE = 3;

/** 공유 링크의 기준 주소. 앱에는 웹 주소가 없으므로 환경변수 → 키즈 웹 주소 순 */
export function getShareBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return fromEnv || "https://www.bookok.kr";
}

/** 공유 링크 (유입 채널 측정용 UTM 포함). 기준 주소를 알 수 없으면 빈 문자열 */
export function buildShareUrl(source = "share_card"): string {
  const base = getShareBaseUrl();
  if (!base) return "";
  const params = new URLSearchParams({
    utm_source: source,
    utm_medium: "referral",
    utm_campaign: "literacy_check",
  });
  // 소개(목록) 화면으로 연결한다. /solution/literacy는 열리자마자 지문 세션을 시작하므로 쓰지 않는다.
  params.set("tab", "literacy");
  return `${base}/solution?${params.toString()}`;
}

/** 글자 폭 대략 계산(한글 1em, 영문·숫자 0.6em) — 캔버스 measureText 대체 */
function approxTextWidth(text: string, fontSize: number) {
  let w = 0;
  for (const ch of text) w += /[\u0000-ÿ]/.test(ch) ? fontSize * 0.6 : fontSize;
  return w;
}

function RadarShape({ cx, cy, radius, points }: { cx: number; cy: number; radius: number; points: { subject: string; childScore: number }[] }) {
  const n = points.length;
  const angleOf = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const at = (i: number, r: number) => ({ x: cx + Math.cos(angleOf(i)) * r, y: cy + Math.sin(angleOf(i)) * r });
  const clamp = (v: number) => Math.min(Math.max(v, 0), 100);
  const scorePts = points.map((pt, i) => at(i, (radius * clamp(pt.childScore)) / 100));

  return (
    <G>
      {/* 격자 */}
      {[1, 2, 3, 4].map((ring) => (
        <Polygon
          key={ring}
          points={points.map((_, i) => {
            const p = at(i, (radius * ring) / 4);
            return `${p.x},${p.y}`;
          }).join(" ")}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth={2}
        />
      ))}
      {points.map((_, i) => {
        const p = at(i, radius);
        return <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#E5E7EB" strokeWidth={2} />;
      })}
      {/* 점수 영역 */}
      <Polygon points={scorePts.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(22,163,74,0.32)" stroke="#16A34A" strokeWidth={6} strokeLinejoin="round" />
      {scorePts.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={9} fill="#16A34A" />
      ))}
      {/* 라벨 */}
      {points.map((pt, i) => {
        const p = at(i, radius + 52);
        return (
          <G key={pt.subject}>
            <SvgText x={p.x} y={p.y + 11} fontSize={32} fontWeight="800" fill="#1F2937" textAnchor="middle">
              {pt.subject}
            </SvgText>
            <SvgText x={p.x} y={p.y + 43} fontSize={26} fontWeight="600" fill="#2E5A44" textAnchor="middle">
              {String(pt.childScore)}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
}

/**
 * 문해력 점검 결과 공유 이미지(4:5). 화면 밖에 그려 두고 captureRef 로 1080x1350 PNG 를 만든다.
 * 아동 개인정보 보호를 위해 이름·생년월일 등은 카드에 넣지 않는다.
 */
export function LiteracyShareCard({ assessment, ref }: { assessment: LiteracyAssessment; ref?: Ref<HostInstance> }) {
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  const tier = assessment.bli_tier;
  const badgeW = approxTextWidth(tier, 36) + 72;
  const strength = AREA_METADATA[assessment.strength_area]?.label || "";
  const weakest = AREA_METADATA[assessment.weakest_area]?.label || "";
  const isBalanced = assessment.weakest_area === "balanced";

  const chip = (x: number, label: string, value: string, bg: string, fg: string) => (
    <G>
      <Rect x={x} y={1118} width={444} height={96} rx={28} fill={bg} />
      <SvgText x={x + 32} y={1156} fontSize={24} fontWeight="700" fill={fg}>
        {label}
      </SvgText>
      <SvgText x={x + 32} y={1196} fontSize={34} fontWeight="900" fill={fg}>
        {value}
      </SvgText>
    </G>
  );

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ position: "absolute", left: -10000, top: 0, width: W / VIEW_SCALE, height: H / VIEW_SCALE, backgroundColor: "#FDFDFD" }}
    >
      <Svg width={W / VIEW_SCALE} height={H / VIEW_SCALE} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <LinearGradient id="hdr" x1="0" y1="0" x2={W} y2="520" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#2E5A44" />
            <Stop offset="1" stopColor="#1E3F2F" />
          </LinearGradient>
        </Defs>
        {/* 배경 */}
        <Rect x={0} y={0} width={W} height={H} fill="#FDFDFD" />
        {/* 상단 그린 헤더 */}
        <Rect x={0} y={0} width={W} height={520} fill="url(#hdr)" />
        <Circle cx={W - 80} cy={60} r={220} fill="rgba(255,255,255,0.06)" />

        <SvgText x={72} y={108} fontSize={36} fontWeight="800" fill="#D1FAE5">
          Book,ok
        </SvgText>
        <SvgText x={72} y={210} fontSize={58} fontWeight="900" fill="#FFFFFF">
          우리 아이 문해력 점검
        </SvgText>
        <SvgText x={72} y={262} fontSize={30} fontWeight="600" fill="#A7F3D0">
          {assessment.grade_label || `초등 ${assessment.grade_level}학년`}
        </SvgText>

        {/* 점수 */}
        <SvgText x={72} y={456}>
          <TSpan fontSize={190} fontWeight="900" fill="#FFFFFF">
            {String(assessment.total_bli_score)}
          </TSpan>
          <TSpan dx={16} fontSize={44} fontWeight="800" fill="#A7F3D0">
            / 100
          </TSpan>
        </SvgText>

        {/* 등급 배지 */}
        <Rect x={W - 72 - badgeW} y={376} width={badgeW} height={80} rx={40} fill="#FACC15" />
        <SvgText x={W - 72 - badgeW / 2} y={430} fontSize={36} fontWeight="900" fill="#1A1A1A" textAnchor="middle">
          {tier}
        </SvgText>

        {/* 레이더 */}
        <RadarShape cx={W / 2} cy={840} radius={230} points={buildRadarChartData(assessment)} />

        {/* 강점/보완 칩 */}
        {chip(72, "🌟 상대적으로 잘한 영역", isBalanced ? "차이 없음" : strength, "#E8F5E9", "#2E5A44")}
        {chip(W - 72 - 444, "🌱 더 살펴볼 영역", isBalanced ? "차이 없음" : weakest, "#FEF3C7", "#92400E")}

        {/* 푸터 */}
        <SvgText x={W / 2} y={1272} fontSize={30} fontWeight="800" fill="#2E5A44" textAnchor="middle">
          3분 문해력 점검 · Book,ok 에서 해보세요
        </SvgText>
        <SvgText x={W / 2} y={1316} fontSize={22} fontWeight="600" fill="#9CA3AF" textAnchor="middle">
          지문 1편 기준의 참고용 결과입니다
        </SvgText>
      </Svg>
    </View>
  );
}

/** 화면 밖 카드 뷰를 PNG 파일로 캡처해 파일 경로(uri)를 돌려준다 */
export async function renderLiteracyShareCard(cardRef: { current: HostInstance | null }): Promise<string> {
  if (!cardRef.current) throw new Error("이미지를 만들 수 없는 환경이에요.");
  try {
    return await captureRef(cardRef, { format: "png", quality: 1, width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, result: "tmpfile" });
  } catch {
    throw new Error("이미지 생성에 실패했어요.");
  }
}

export type ShareResult = "shared" | "downloaded" | "cancelled";

/** OS 공유 시트로 카드 이미지를 공유한다(앱에는 다운로드 대체 경로가 없다) */
export async function shareOrDownloadCard(uri: string, text: string, url: string): Promise<ShareResult> {
  try {
    if (!(await Sharing.isAvailableAsync())) throw new Error("unavailable");
    await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: url ? `${text}\n${url}` : text });
    return "shared";
  } catch (err) {
    console.warn("native share failed:", err);
    throw new Error("공유하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
