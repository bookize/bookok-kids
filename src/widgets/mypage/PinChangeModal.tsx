import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Lock, X } from "lucide-react-native";

interface PinChangeModalProps {
  isOpen: boolean;
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
  onSave: () => void;
}

/** 보호자 비밀번호(PIN) 설정 모달 */
export default function PinChangeModal({ isOpen, value, onChange, onClose, onSave }: PinChangeModalProps) {
  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center px-4">
        <Pressable className="absolute inset-0 bg-black/60" onPress={onClose} accessibilityLabel="닫기" />
        <View className="w-full max-w-md rounded-[32px] bg-white p-6" style={{ shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 30, elevation: 16 }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="absolute right-3 top-3 z-10 h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
            <X size={20} color="#9CA3AF" />
          </Pressable>

          <View className="mb-3 flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50">
              <Lock size={22} color="#4F46E5" />
            </View>
            <View className="items-start">
              <Text className="text-lg font-black text-gray-900">보호자 비밀번호(PIN) 설정</Text>
              <View className="rounded-md bg-indigo-100 px-2 py-0.5">
                <Text className="text-[10px] font-extrabold text-indigo-700">Parental PIN</Text>
              </View>
            </View>
          </View>

          <Text className="mb-5 text-xs font-medium leading-relaxed text-gray-500">
            자녀가 커뮤니티에 작성 및 접근하거나 보호자 설정을 변경할 때 사용할 4자리 이상의 비밀번호를 입력해주세요.
          </Text>

          <View className="gap-4">
            <View>
              <Text className="mb-2 text-xs font-bold text-gray-400">새 보호자 비밀번호 (숫자/문자 4자리 이상)</Text>
              <TextInput
                value={value}
                onChangeText={onChange}
                secureTextEntry
                maxLength={8}
                placeholder="예: 1234"
                placeholderTextColor="#9CA3AF"
                autoFocus
                onSubmitEditing={onSave}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-center text-xl font-black tracking-widest text-gray-900"
              />
            </View>
            <View className="flex-row gap-2 pt-2">
              <Pressable onPress={onClose} accessibilityRole="button" className="flex-1 items-center rounded-xl bg-gray-100 py-3 active:bg-gray-200">
                <Text className="text-sm font-bold text-gray-600">취소</Text>
              </Pressable>
              <Pressable onPress={onSave} accessibilityRole="button" className="flex-1 items-center rounded-xl bg-indigo-600 py-3 active:scale-95 active:bg-indigo-700">
                <Text className="text-sm font-black text-white">저장 완료</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
