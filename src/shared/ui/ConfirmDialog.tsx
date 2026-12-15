import { Modal, Pressable, Text, View } from "react-native";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** 진행 중이면 버튼을 잠그고 닫기를 막는다 */
  busy?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = "취소", busy = false, destructive = false, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => { if (!busy) onCancel(); }} statusBarTranslucent>
      <View className="flex-1 items-center justify-center px-6">
        <Pressable className="absolute inset-0 bg-black/50" onPress={() => !busy && onCancel()} accessibilityLabel="닫기" />
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          className="w-full max-w-sm rounded-[28px] bg-white p-6"
          style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
        >
          <Text className="text-lg font-black text-ink">{title}</Text>
          {description ? <Text className="mt-2 text-sm leading-relaxed text-gray-600">{description}</Text> : null}
          <View className="mt-6 flex-row gap-3">
            <Pressable onPress={onCancel} disabled={busy} accessibilityRole="button" className={`h-12 flex-1 items-center justify-center rounded-2xl bg-gray-50 active:opacity-70 ${busy ? "opacity-50" : ""}`}>
              <Text className="text-[15px] font-bold text-gray-700">{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={busy}
              accessibilityRole="button"
              className={`h-12 flex-1 items-center justify-center rounded-2xl active:opacity-80 ${destructive ? "bg-[#DC2626]" : "bg-[#16A34A]"} ${busy ? "opacity-60" : ""}`}
            >
              <Text className="text-[15px] font-bold text-white">{busy ? "처리 중..." : confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
