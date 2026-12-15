import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import Screen from "@shared/ui/Screen";
import Footer from "./Footer";

/** 약관·방침 공통 레이아웃 */
export function LegalLayout({ title, date, children }: { title: string; date: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <Screen constrain={false}>
      <View className="w-full max-w-4xl self-center px-6 py-12">
        <Pressable onPress={() => router.navigate("/")} accessibilityRole="link" className="mb-8 min-h-11 flex-row items-center gap-2 self-start">
          <ChevronLeft size={20} color="#9CA3AF" />
          <Text className="font-bold text-gray-400">홈으로 돌아가기</Text>
        </Pressable>
        <Text className="mb-2 text-3xl font-black text-gray-900">{title}</Text>
        <Text className="mb-12 text-gray-400">{date}</Text>
        <View className="gap-10">{children}</View>
      </View>
      <Footer />
    </Screen>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Text className="mb-4 text-xl font-bold text-brand" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function P({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <Text className={`leading-relaxed text-gray-600 ${className}`}>{children}</Text>;
}

/** 글머리 목록. 항목은 문자열 또는 [굵은 머리말, 본문] */
export function Bullets({ items, className = "mt-4" }: { items: (string | [string, string])[]; className?: string }) {
  return (
    <View className={`gap-2 pl-1 ${className}`}>
      {items.map((item, i) => (
        <View key={i} className="flex-row gap-2">
          <Text className="text-gray-600">•</Text>
          <Text className="flex-1 leading-relaxed text-gray-600">
            {Array.isArray(item) ? (
              <>
                <Text className="font-bold">{item[0]}</Text> {item[1]}
              </>
            ) : (
              item
            )}
          </Text>
        </View>
      ))}
    </View>
  );
}
