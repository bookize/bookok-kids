import { Pressable, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View className="items-center justify-center p-12">
      <View className="w-20 h-20 bg-gray-50 rounded-full items-center justify-center mb-6">
        <Icon size={40} strokeWidth={1.5} color="#D1D5DB" />
      </View>
      <Text className="text-xl font-bold text-gray-900 mb-2 text-center">{title}</Text>
      <Text className="text-gray-500 max-w-xs text-center mb-8">{description}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          className="bg-green-600 px-8 py-3 min-h-12 rounded-xl items-center justify-center active:opacity-80"
          style={{ shadowColor: "#16A34A", shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}
        >
          <Text className="text-white font-bold">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
