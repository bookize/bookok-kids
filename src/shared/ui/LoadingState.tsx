import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Sparkles } from "lucide-react-native";

interface Props {
  messages?: string[];
}

/** AI 분석 등 오래 걸리는 작업의 대기 화면. 안내 문구를 2초마다 바꾼다. */
export default function LoadingState({ messages = ["AI가 분석 중입니다...", "잠시만 기다려주세요..."] }: Props) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((p) => (p + 1) % messages.length), 2000);
    return () => clearInterval(t);
  }, [messages]);
  return (
    <View className="items-center justify-center p-8" accessibilityLiveRegion="polite">
      <View className="mb-6 h-16 w-16 items-center justify-center rounded-full bg-white" style={{ shadowColor: "#16A34A", shadowOpacity: 0.25, shadowRadius: 16, elevation: 4 }}>
        <ActivityIndicator size="large" color="#16A34A" />
        <View className="absolute -right-1 -top-1">
          <Sparkles size={16} color="#FACC15" fill="#FACC15" />
        </View>
      </View>
      <Text className="mb-2 min-h-7 text-center text-lg font-bold text-gray-900">{messages[i]}</Text>
      <Text className="text-sm text-gray-400">최대 30초 정도 소요될 수 있습니다</Text>
    </View>
  );
}
