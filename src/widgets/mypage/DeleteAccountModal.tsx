import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { AlertTriangle, X } from "lucide-react-native";

interface DeleteAccountModalProps {
  isOpen: boolean;
  isDeleting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const DELETED_ITEMS = ["아이 프로필 및 독서 기록", "독서 목표 및 분석 리포트", "계정 정보 및 로그인 이력"];

/** 계정 탈퇴 확인 모달(앱스토어 필수: 앱 안에서 계정 삭제) */
export default function DeleteAccountModal({ isOpen, isDeleting, onConfirm, onClose }: DeleteAccountModalProps) {
  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={() => {
        if (!isDeleting) onClose();
      }} statusBarTranslucent>
      <View className="flex-1 items-center justify-center px-4 py-8">
        <Pressable className="absolute inset-0 bg-black/50" onPress={() => !isDeleting && onClose()} accessibilityLabel="닫기" />
        <View className="w-full max-w-sm overflow-hidden rounded-3xl bg-white" style={{ maxHeight: "100%", elevation: 16 }}>
          <ScrollView>
            {/* 헤더 */}
            <View className="items-center bg-red-50 px-6 pb-6 pt-8">
              <View className="mb-4 h-14 w-14 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle size={28} color="#EF4444" />
              </View>
              <Text className="text-xl font-black text-gray-900">정말 탈퇴하시겠어요?</Text>
              <Text className="mt-2 text-center text-sm leading-relaxed text-gray-500">
                7일 안에 다시 로그인하면 복구할 수 있습니다.{"\n"}이후에는 모든 데이터가 <Text className="font-bold text-red-600">영구 삭제</Text>됩니다.
              </Text>
            </View>
            {/* 삭제되는 데이터 */}
            <View className="px-6 py-5">
              <Text className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">삭제되는 데이터</Text>
              <View className="gap-2">
                {DELETED_ITEMS.map((item) => (
                  <View key={item} className="flex-row items-center gap-2">
                    <X size={14} color="#F87171" />
                    <Text className="text-sm text-gray-600">{item}</Text>
                  </View>
                ))}
              </View>
            </View>
            {/* 버튼 */}
            <View className="gap-2 px-6 pb-6">
              <Pressable
                onPress={onConfirm}
                disabled={isDeleting}
                accessibilityRole="button"
                className={`w-full flex-row items-center justify-center gap-2 rounded-2xl bg-red-500 py-3.5 active:bg-red-600 ${isDeleting ? "opacity-60" : ""}`}
              >
                {isDeleting ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text className="font-black text-white">삭제 중...</Text>
                  </>
                ) : (
                  <Text className="font-black text-white">네, 탈퇴합니다</Text>
                )}
              </Pressable>
              <Pressable onPress={onClose} disabled={isDeleting} accessibilityRole="button" className="w-full items-center rounded-2xl bg-gray-100 py-3.5 active:bg-gray-200">
                <Text className="font-bold text-gray-700">취소</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
