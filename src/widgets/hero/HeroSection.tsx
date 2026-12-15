import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ArrowRight } from "lucide-react-native";

/** 웹 데스크톱 홈 히어로 이식(앱 홈에서는 쓰지 않지만 같은 계약으로 유지) */
export default function HeroSection() {
  const router = useRouter();

  return (
    <View className="relative overflow-hidden bg-green-50 rounded-3xl mx-4 my-4 py-12">
      {/* 배경 장식 원 */}
      <View pointerEvents="none" className="absolute -top-40 -right-24 w-[320px] h-[320px] bg-green-100/50 rounded-full" />
      <View pointerEvents="none" className="absolute -bottom-12 -left-16 w-[200px] h-[200px] bg-yellow-100/50 rounded-full" />

      <View className="px-8 gap-12">
        {/* 문구 */}
        <View className="items-center gap-8">
          <View className="flex-row items-center gap-2 px-4 py-2 bg-white rounded-full">
            <View className="w-2 h-2 rounded-full bg-green-500" />
            <Text className="text-sm font-bold text-green-700">AI 기반 맞춤 도서 추천</Text>
          </View>

          <Text className="text-4xl font-black text-gray-900 leading-tight tracking-tight text-center">
            우리 아이를 위한{"\n"}
            <Text className="text-green-600">책 읽기 습관</Text>의 시작
          </Text>

          <Text className="text-lg text-gray-600 leading-relaxed text-center">
            Book,ok는 아이의 성향과 관심사를 분석하여 가장 적합한 도서를 추천하고 독서 관리까지 도와줍니다.
          </Text>

          <View className="w-full gap-3 pt-4">
            <Pressable onPress={() => router.push("/chat")} accessibilityRole="button" className="flex-row px-7 py-4 bg-gray-900 rounded-full items-center justify-center gap-2 active:bg-gray-800">
              <Text className="text-white font-bold text-base">지금 추천받기</Text>
              <ArrowRight size={20} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: "/solution", params: { tab: "literacy" } })}
              accessibilityRole="button"
              className="flex-row px-7 py-4 bg-cta rounded-full items-center justify-center gap-2 active:bg-green-700"
            >
              <Text className="text-white font-bold text-base">1분 문해력 진단하기</Text>
            </Pressable>
          </View>
        </View>

        {/* 일러스트 카드 */}
        <View className="bg-white p-6 rounded-[32px]" style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 30, elevation: 10 }}>
          <View className="rounded-3xl overflow-hidden items-center justify-center" style={{ aspectRatio: 4 / 3 }}>
            <LinearGradient colors={["#DCFCE7", "#EFF6FF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
            <Image source={require("../../../assets/images/hero_child_reading_3d.png")} accessibilityLabel="아이 독서 3D 일러스트" contentFit="cover" style={{ width: "100%", height: "100%" }} />

            {/* 떠 있는 카드 */}
            <View className="absolute bottom-6 left-6 right-6 bg-white/80 p-4 rounded-xl">
              <View className="flex-row items-center gap-4">
                <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center">
                  <Text className="text-2xl">🧒</Text>
                </View>
                <View>
                  <View className="h-2.5 bg-gray-200 rounded-full w-24 mb-2" />
                  <View className="h-2 bg-gray-100 rounded-full w-16" />
                </View>
                <Text className="ml-auto font-bold text-green-600">98% 일치</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
