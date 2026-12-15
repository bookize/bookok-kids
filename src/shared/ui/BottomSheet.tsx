import { useEffect, useState, type ReactNode } from "react";
import { Animated, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** 접근성용 제목(스크린리더) */
  label: string;
  children: ReactNode;
}

/** Modal 기반 슬라이드 업 시트. 배경 터치/뒤로가기로 닫힘. 내용이 길면 스크롤. */
export default function BottomSheet({ open, onClose, label, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (open) {
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    }
  }, [open, slide]);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end items-center">
        <Pressable className="absolute inset-0 bg-black/50" onPress={onClose} accessibilityLabel="닫기" accessibilityRole="button" />
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={label}
          className="w-full max-w-md bg-white rounded-t-[20px] px-5 pt-3"
          style={{
            maxHeight: "90%",
            paddingBottom: 20 + insets.bottom,
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }) }],
          }}
        >
          <View className="self-center mb-5 h-1 w-10 rounded-full bg-gray-200" />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
