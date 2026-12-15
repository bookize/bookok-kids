/**
 * 기존 웹의 native-bridge(Capacitor) 대체: 햅틱·공유·외부 링크.
 * 화면 코드는 이 모듈만 쓴다(Expo 모듈을 직접 부르지 않는다).
 */
import { Platform, Share } from "react-native";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";

export type HapticType = "light" | "medium" | "heavy" | "success" | "warning" | "error";

export function haptic(type: HapticType = "light"): void {
  if (Platform.OS === "web") return;
  const run =
    type === "success" || type === "warning" || type === "error"
      ? Haptics.notificationAsync(
          type === "success" ? Haptics.NotificationFeedbackType.Success : type === "warning" ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Error,
        )
      : Haptics.impactAsync(type === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : type === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => undefined);
}

/** 앱 안 브라우저로 외부 링크 열기(예스24·도서관 홈페이지 등) */
export function openExternal(url: string): void {
  if (!url) return;
  WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

/** 시스템 공유 시트. 사용자가 취소해도 오류로 보지 않는다. */
export async function shareContent({ title, text, url }: { title?: string; text?: string; url?: string }): Promise<boolean> {
  try {
    const message = [text, url].filter(Boolean).join("\n");
    const res = await Share.share(Platform.OS === "ios" ? { title, message: text ?? "", url } : { title, message });
    return res.action === Share.sharedAction;
  } catch {
    return false;
  }
}
