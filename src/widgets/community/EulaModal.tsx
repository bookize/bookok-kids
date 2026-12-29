import { Modal, Pressable, ScrollView, Text, View } from "react-native";

interface Props {
  open: boolean;
  onDecline: () => void;
  onAgree: () => void;
}

/** 커뮤니티 이용 규약(EULA) 동의 모달 */
export default function EulaModal({ open, onDecline, onAgree }: Props) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onDecline} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/60 p-4">
        <View
          accessibilityViewIsModal
          className="w-full max-w-md rounded-[32px] bg-white p-8"
          style={{ shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
        >
          <Text className="mb-3 text-xl font-black text-gray-900">📜 커뮤니티 이용 규약 동의 (EULA)</Text>
          <Text className="mb-4 text-xs font-medium leading-relaxed text-gray-500">
            북콕 커뮤니티는 청정하고 건강한 교육·독서 정보 교류를 지향합니다. 깨끗한 서비스 이용을 위해 다음 이용 규약(EULA) 동의가 필요합니다.
          </Text>

          <ScrollView className="mb-5 max-h-[200px] rounded-2xl border border-gray-100 bg-gray-50" contentContainerClassName="gap-2.5 p-4">
            <Text className="mb-1 text-xs font-extrabold text-amber-700">🛡️ 커뮤니티 아동 안전 및 이용 가이드라인 (Google Play 규정)</Text>
            <Text className="text-[11px] leading-relaxed text-gray-600">
              1. <Text className="font-bold">아동 온라인 안전 지침:</Text> 게시글 작성 시 실명, 전화번호, 주소, 학교 등 개인 식별 정보를 절대로 공유하지 마세요. 온라인 낯선 사람과의 오프라인 만남은 심각한 위험을 초래할 수 있습니다.
            </Text>
            <Text className="text-[11px] leading-relaxed text-gray-600">
              2. <Text className="font-bold">1:1 개인 메시지(DM) 미제공:</Text> 본 서비스는 모든 사용자가 함께 이용하는 <Text className="font-bold">전체 공개 게시판</Text>입니다. 알 수 없는 사용자와의 1:1 비공개 대화 기능은 제공되지 않습니다.
            </Text>
            <Text className="text-[11px] leading-relaxed text-gray-600">
              3. <Text className="font-bold">유해 콘텐츠 게시 금지:</Text> 타인에 대한 비방, 욕설, 음란물, 불법 홍보물 등 유해 콘텐츠를 금지합니다.
            </Text>
            <Text className="text-[11px] leading-relaxed text-gray-600">
              4. <Text className="font-bold">무관용 원칙 (No Tolerance Policy):</Text> 부적절한 게시글은 회원 신고 시 24시간 이내 즉시 삭제 처리되며 해당 계정은 경고 없이 영구 제재(추방)됩니다.
            </Text>
          </ScrollView>

          <View className="flex-row gap-3">
            <Pressable onPress={onDecline} accessibilityRole="button" className="h-12 flex-1 items-center justify-center rounded-xl bg-gray-100 active:scale-95">
              <Text className="text-sm font-bold text-gray-500">동의 안 함 (나가기)</Text>
            </Pressable>
            <Pressable onPress={onAgree} accessibilityRole="button" className="h-12 flex-1 items-center justify-center rounded-xl bg-gray-900 active:scale-95">
              <Text className="text-sm font-black text-white">동의하고 계속하기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
