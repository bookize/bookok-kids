import { useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";
import { usePathname, useRouter } from "expo-router";
import NetInfo from "@react-native-community/netinfo";
import { useToast } from "@shared/ui/Toast";

/**
 * 기존 MobileUXProvider 이식.
 * - 안드로이드 뒤로 가기: 첫 화면에서는 2초 안에 한 번 더 눌러야 종료
 * - 네트워크 끊김/복구 알림
 * (왼쪽 가장자리 스와이프 뒤로 가기는 네이티브 스택 제스처가 대신한다)
 */
export default function MobileUX() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const lastBack = useRef(0);
  const offline = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pathname !== "/" && router.canGoBack()) {
        router.back();
        return true;
      }
      const now = Date.now();
      if (now - lastBack.current < 2000) return false; // 기본 동작 = 종료
      lastBack.current = now;
      toast.info("뒤로 가기 버튼을 한 번 더 누르면 종료됩니다.");
      return true;
    });
    return () => sub.remove();
  }, [pathname, router, toast]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const connected = state.isConnected !== false;
      if (!connected && !offline.current) {
        offline.current = true;
        toast.error("네트워크 연결이 끊겼습니다. 인터넷 연결 상태를 확인해주세요.");
      } else if (connected && offline.current) {
        offline.current = false;
        toast.success("네트워크가 다시 연결되었습니다.");
      }
    });
    return unsub;
  }, [toast]);

  return null;
}
