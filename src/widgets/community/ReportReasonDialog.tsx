import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";

interface Props {
  open: boolean;
  /** 웹 prompt() 문구 그대로 */
  message: string;
  onCancel: () => void;
  /** 입력값 그대로 전달(빈 값 검사는 호출 측에서) */
  onSubmit: (reason: string) => void;
}

/** 웹 prompt() 대체: 신고 사유 입력 창 */
export default function ReportReasonDialog({ open, message, onCancel, onSubmit }: Props) {
  const [reason, setReason] = useState("");

  // 닫을 때 입력값 비우기
  const close = (after: () => void) => {
    setReason("");
    after();
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => close(onCancel)} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center px-6">
        <Pressable className="absolute inset-0 bg-black/50" onPress={() => close(onCancel)} accessibilityLabel="닫기" />
        <View
          accessibilityViewIsModal
          className="w-full max-w-sm rounded-[28px] bg-white p-6"
          style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
        >
          <Text className="text-sm font-bold leading-relaxed text-gray-800">{message}</Text>
          <TextInput
            value={reason}
            maxLength={1000}
            onChangeText={setReason}
            autoFocus
            multiline
            placeholderTextColor="#9CA3AF"
            accessibilityLabel="신고 사유"
            className="mt-4 min-h-[88px] rounded-xl bg-gray-50 px-4 py-3 text-sm font-medium text-gray-900"
            style={{ textAlignVertical: "top" }}
          />
          <View className="mt-5 flex-row gap-3">
            <Pressable onPress={() => close(onCancel)} accessibilityRole="button" className="h-12 flex-1 items-center justify-center rounded-2xl bg-gray-50 active:opacity-70">
              <Text className="text-[15px] font-bold text-gray-700">취소</Text>
            </Pressable>
            <Pressable onPress={() => close(() => onSubmit(reason))} accessibilityRole="button" className="h-12 flex-1 items-center justify-center rounded-2xl bg-[#DC2626] active:opacity-80">
              <Text className="text-[15px] font-bold text-white">확인</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
