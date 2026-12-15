import { Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ShieldAlert } from "lucide-react-native";

interface ChildSafetyBannerProps {
  className?: string;
  compact?: boolean;
}

const RULES: { title: string; body: string }[] = [
  { title: "개인정보 보호 필수:", body: " 실명, 전화번호, 집 주소, 학교 등 개인정보는 절대로 글이나 댓글에 입력하지 마세요." },
  { title: "오프라인 상호작용 위험 금지:", body: " 온라인에서 만난 낯선 사람과 실제로 만나는 것은 매우 위험합니다. 낯선 이와의 개인적인 접촉을 피하세요." },
  { title: "1:1 개인 메시지(DM) 미제공:", body: " 북콕 커뮤니티는 모든 회원이 함께 이용하는 **전체 공개 게시판**입니다. 1:1 비공개 대화 기능은 제공되지 않습니다." },
  { title: "보호자 모니터링:", body: " 게시글 작성 시 보호자의 감독(성인 확인 게이트)을 받거나 마이페이지 자녀 보호 기능을 활용해 주세요." },
];

/** 커뮤니티 등에서 보여주는 아동 온라인 안전 안내 */
export default function ChildSafetyBanner({ className = "", compact = false }: ChildSafetyBannerProps) {
  if (compact) {
    return (
      <View className={`bg-amber-50/80 border border-amber-200/80 rounded-2xl p-3.5 flex-row items-start gap-2.5 ${className}`}>
        <View className="mt-0.5">
          <ShieldAlert size={18} color="#D97706" />
        </View>
        <View className="flex-1 gap-1">
          <Text className="text-xs font-extrabold text-amber-950">🛡️ 아동 보호 및 온라인 안전 수칙</Text>
          <Text className="text-[11px] leading-relaxed text-amber-800">성명, 전화번호, 주소 등 개인정보 공유 금지 | 낯선 사람과의 1:1 대화 불가 (공개 게시판 전용)</Text>
        </View>
      </View>
    );
  }

  return (
    <View className={`border border-amber-200/90 rounded-[32px] overflow-hidden ${className}`}>
      <LinearGradient colors={["#FFFBEB", "#FFF7ED"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20 }}>
        <View className="flex-row items-center gap-2.5 mb-3">
          <View className="w-8 h-8 rounded-xl bg-amber-500 items-center justify-center">
            <ShieldAlert size={18} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="font-black text-sm text-amber-950">🛡️ 아동 온라인 안전 및 소셜 이용 안내</Text>
            <Text className="text-[10px] font-bold text-amber-700">Google Play 가족 정책 준수 안내</Text>
          </View>
        </View>

        <View className="gap-2 bg-white/70 rounded-2xl p-4 border border-amber-100">
          {RULES.map((rule, i) => (
            <View key={rule.title} className="flex-row items-start gap-2">
              <Text className="text-xs font-black text-amber-600">{i + 1}.</Text>
              <Text className="flex-1 text-xs leading-relaxed text-amber-900">
                <Text className="font-bold">{rule.title}</Text>
                {rule.body}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
}
