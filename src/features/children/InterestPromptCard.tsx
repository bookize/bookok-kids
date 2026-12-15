import { Pressable, Text, View } from "react-native";
import { Smile } from "lucide-react-native";

interface InterestPromptCardProps {
  childName: string;
  onStart: () => void;
  onLater: () => void;
}

/** 관심사 미설정 자녀에게 보여주는 안내 카드 */
export default function InterestPromptCard({ childName, onStart, onLater }: InterestPromptCardProps) {
  return (
    <View
      className="mx-4 mt-1 rounded-[10px] border border-[#16A34A]/60 bg-white p-4"
      style={{ shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
    >
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-50">
          <Smile size={22} color="#16A34A" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-[15px] font-bold text-[#2A2A2A]">{childName}의 관심사는 무엇인가요?</Text>
          <Text className="mt-0.5 text-[11px] font-medium text-gray-500">좋아하는 주제 2-3개만 알려주시면 바로 추천해 드려요</Text>
        </View>
      </View>
      <Pressable onPress={onStart} accessibilityRole="button" className="mt-3 h-11 w-full items-center justify-center rounded-[4px] bg-[#16A34A] active:opacity-90">
        <Text className="text-[13px] font-bold text-white">관심사 설정하고 추천받기</Text>
      </Pressable>
      <Pressable onPress={onLater} accessibilityRole="button" className="mt-1 min-h-11 w-full items-center justify-center">
        <Text className="text-[11px] font-medium text-gray-500 underline">나중에 설정할게요</Text>
      </Pressable>
    </View>
  );
}
