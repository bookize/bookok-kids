import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";

/** 서비스 정보 푸터(기존 웹 Footer 이식, 모바일 1열 배치) */
export default function Footer() {
  const router = useRouter();
  return (
    <View className="border-t border-gray-100 bg-gray-50 px-6 pb-32 pt-16">
      <View className="mb-12 gap-12">
        <View>
          <Pressable onPress={() => router.navigate("/")} accessibilityRole="link" className="mb-6 self-start active:opacity-80">
            <Text className="text-xl font-black text-brand">Book,ok Kids</Text>
          </Pressable>
          <Text className="mb-6 max-w-sm text-sm leading-relaxed text-gray-400">
            AI 기반 독서 성향 분석과 연령별 맞춤 도서 추천으로{"\n"}우리 아이의 올바른 독서 습관을 함께 만들어갑니다.
          </Text>
          <View className="flex-row items-center gap-4">
            <Pressable onPress={() => router.push("/terms")} accessibilityRole="link" hitSlop={12}>
              <Text className="text-xs font-bold text-gray-400">이용약관</Text>
            </Pressable>
            <Text className="text-xs text-gray-200">|</Text>
            <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link" hitSlop={12}>
              <Text className="text-xs font-black text-brand">개인정보처리방침</Text>
            </Pressable>
          </View>
        </View>

        <View>
          <Text className="mb-6 text-xs font-black uppercase tracking-widest text-gray-300">서비스 안내</Text>
          <View className="gap-3">
            <Text className="text-xs leading-relaxed text-gray-400">
              <Text className="font-bold text-gray-500">상호명:</Text> 북콕 <Text>  |  </Text>
              <Text className="font-bold text-gray-500">대표자:</Text> 이승준
            </Text>
            <Text className="text-xs leading-relaxed text-gray-400">
              <Text className="font-bold text-gray-500">외부 API 연동:</Text> YES24, OpenAI, Gemini
            </Text>
            <Text className="text-xs leading-relaxed text-gray-400">도서 정보 제공: 예스24 | 예스24 제휴(애드온) 링크로 구매 시 북콕이 수수료를 받을 수 있습니다.</Text>
            <Text className="text-xs leading-relaxed text-gray-400">
              <Text className="font-bold text-gray-500">문의:</Text> axw0208@gmail.com
            </Text>
            <Text className="text-xs leading-relaxed text-gray-400">© {new Date().getFullYear()} 북콕. All rights reserved.</Text>
          </View>
        </View>
      </View>

      <View className="border-t border-gray-100 pt-8">
        <Text className="text-[10px] leading-tight text-gray-300">
          Bookok은 아동의 건강한 독서 문화를 위해 기술을 활용합니다. 분석 결과는 AI 모델에 의해 생성되며, 실제 교육 전문가의 조언과 함께 참고용으로 활용하시길 권장합니다. 본 서비스는 대한민국 개인정보보호법을 준수합니다.
        </Text>
      </View>
    </View>
  );
}
