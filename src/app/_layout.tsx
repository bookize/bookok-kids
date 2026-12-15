import "../global.css";
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { hydrateStorage } from "@shared/lib/storage";
import { ToastProvider } from "@shared/ui/Toast";
import { AuthProvider } from "@features/auth/AuthContext";
import { LoginModalProvider } from "@features/auth/LoginModalContext";
import ServiceStayTracker from "@widgets/layout/ServiceStayTracker";
import MobileUX from "@widgets/layout/MobileUX";
import SplashOverlay from "@widgets/layout/SplashOverlay";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** 기기 저장소를 메모리로 읽은 뒤(동기 조회용) 화면을 그린다. */
export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    hydrateStorage()
      .catch(() => undefined)
      .finally(() => {
        setReady(true);
        SplashScreen.hideAsync().catch(() => undefined);
      });
  }, []);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <LoginModalProvider>
            <StatusBar style="dark" />
            <ServiceStayTracker />
            <MobileUX />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#FDFDFD" } }}>
              <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
              <Stack.Screen name="chat" options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="solution/literacy" options={{ gestureEnabled: false }} />
            </Stack>
            <SplashOverlay />
          </LoginModalProvider>
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
