import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ChevronRight, X } from "lucide-react-native";
import { getCurrentPopup } from "../api/community";
import type { PopupItem } from "../api/schema";
import { storage } from "../lib/storage";
import { openExternal } from "../lib/native";

interface Props {
  /** 팝업 API 는 로그인이 필요하다. 로그인했을 때만 불러온다 */
  enabled?: boolean;
}

/** 관리자가 등록한 활성 팝업(최신 1개). '오늘 하루 보지 않기' 지원 */
export default function MainPopup({ enabled = true }: Props) {
  const router = useRouter();
  const [activePopup, setActivePopup] = useState<PopupItem | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [anim] = useState(() => new Animated.Value(0));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let isMounted = true;
    const fetchActivePopups = async () => {
      // 사용 중이고 만료되지 않은 것 중 가장 최근 하나(없으면 null)
      const popup = await getCurrentPopup()
        .then((res) => res.popup)
        .catch(() => null);

      if (isMounted && popup) {

        // 하루 숨김 확인
        const hideUntil = storage.getItemSync(`popup_hide_${popup.id}`);
        if (hideUntil) {
          if (new Date().getTime() < parseInt(hideUntil, 10)) return;
          storage.removeItem(`popup_hide_${popup.id}`);
        }

        setActivePopup(popup);
        // 등장 애니메이션 전 약간의 지연
        timerRef.current = setTimeout(() => {
          if (isMounted) setIsVisible(true);
        }, 1000);
      }
    };

    fetchActivePopups();
    return () => {
      isMounted = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled]);

  useEffect(() => {
    Animated.timing(anim, { toValue: isVisible ? 1 : 0, duration: 500, useNativeDriver: true }).start();
  }, [isVisible, anim]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => setActivePopup(null), 500);
  };

  const handleHideForDay = () => {
    if (!activePopup) return;
    const tomorrow = new Date().getTime() + 24 * 60 * 60 * 1000;
    storage.setItem(`popup_hide_${activePopup.id}`, tomorrow.toString());
    handleClose();
  };

  const handleLink = () => {
    const url = activePopup?.linkUrl;
    if (!url) return;
    // 앱 내부 경로는 라우터로, 그 외는 외부 브라우저로
    if (url.startsWith("/")) {
      handleClose();
      router.push(url as never);
    } else {
      openExternal(url);
    }
  };

  if (!activePopup) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={handleClose} statusBarTranslucent>
      <Animated.View style={{ opacity: anim }} pointerEvents={isVisible ? "auto" : "none"} className="flex-1 items-center justify-center p-6 bg-black/40">
        <Animated.View
          accessibilityViewIsModal
          className="bg-white w-full max-w-sm rounded-[48px] overflow-hidden"
          style={{
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 24,
            elevation: 12,
            transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }, { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [32, 0] }) }],
          }}
        >
          {/* 이미지 영역 */}
          <View className="relative bg-gray-100" style={{ aspectRatio: 4 / 5 }}>
            {activePopup.imageUrl ? (
              <Image source={{ uri: activePopup.imageUrl }} accessibilityLabel={activePopup.title} contentFit="cover" style={{ width: "100%", height: "100%" }} />
            ) : (
              <View className="w-full h-full items-center justify-center bg-[#E8F5E9]">
                <Text className="text-6xl font-black italic opacity-20 text-brand">Book,ok</Text>
              </View>
            )}

            <Pressable onPress={handleClose} accessibilityRole="button" accessibilityLabel="닫기" className="absolute top-6 right-6 h-11 w-11 items-center justify-center bg-black/20 rounded-full">
              <X size={20} color="#FFFFFF" />
            </Pressable>

            <LinearGradient colors={["transparent", "rgba(0,0,0,0.4)", "rgba(0,0,0,0.8)"]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 32 }}>
              <View className="self-start px-3 py-1 bg-brand rounded-lg mb-3">
                <Text className="text-[10px] font-black tracking-widest text-white uppercase">Event</Text>
              </View>
              <Text className="text-2xl font-black leading-tight mb-2 text-white">{activePopup.title}</Text>
              <Text numberOfLines={2} className="text-sm font-medium text-gray-200">
                {activePopup.content}
              </Text>
            </LinearGradient>
          </View>

          {/* 액션 */}
          <View className="p-4 flex-row gap-3 bg-white">
            <Pressable onPress={handleHideForDay} accessibilityRole="button" className="flex-1 py-4 items-center justify-center">
              <Text className="text-xs font-bold text-gray-400">오늘 하루 보지 않기</Text>
            </Pressable>
            {activePopup.linkUrl ? (
              <Pressable onPress={handleLink} accessibilityRole="link" className="flex-1 py-4 bg-gray-900 rounded-2xl flex-row items-center justify-center gap-2 active:bg-black">
                <Text className="text-white font-black text-xs">자세히 보기</Text>
                <ChevronRight size={14} color="#FFFFFF" />
              </Pressable>
            ) : (
              <Pressable onPress={handleClose} accessibilityRole="button" className="flex-1 py-4 bg-gray-100 rounded-2xl items-center justify-center active:bg-gray-200">
                <Text className="text-gray-900 font-black text-xs">닫기</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
