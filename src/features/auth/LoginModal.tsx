import { useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { ArrowLeft, Check, Eye, EyeOff, Lock, Mail, X } from "lucide-react-native";
import type { FirebaseUser } from "@shared/lib/firebase";
import { useToast } from "@shared/ui/Toast";
import { haptic } from "@shared/lib/native";
import { storage } from "@shared/lib/storage";
import { trackEvent, type LoginMethod } from "@shared/lib/analytics";
import { useAuth } from "./AuthContext";
import { signInWithApple, signInWithEmail, signInWithGoogle, signInWithKakao } from "./oauth";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function GoogleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </Svg>
  );
}

function KakaoIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M12 3c-4.97 0-9 3.185-9 7.115 0 2.557 1.707 4.8 4.27 6.054-.188.702-.682 2.545-.78 2.94-.122.49.178.483.376.352.155-.102 2.469-1.68 3.473-2.364.534.078 1.087.118 1.661.118 4.97 0 9-3.185 9-7.115S16.97 3 12 3z"
        fill="#000000"
      />
    </Svg>
  );
}

function AppleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M17.05 20.28c-.96.95-2.12 1.72-3.48 1.72-1.33 0-1.85-.83-3.47-.83-1.64 0-2.22.81-3.46.83-1.34.02-2.61-.85-3.6-2.16C1.02 17.26.11 13.91.95 10.7c.41-1.57 1.39-2.88 2.76-3.71 1.1-.67 2.37-1.07 3.59-1.07.82 0 1.9.3 2.6.59.5.21 1.05.44 1.54.44.43 0 .93-.2 1.4-.41.87-.39 2.06-.82 3.19-.82 1.48 0 2.87.5 3.86 1.44-.06.05-2.65 1.53-2.62 4.67.03 3.73 3.09 4.97 3.12 4.98-.02.05-.49 1.67-1.35 2.53zM13.2 2.76c.72-.88 1.2-2.11 1.07-3.32-1.04.04-2.3.69-3.04 1.56-.67.76-1.25 1.98-1.12 3.17 1.15.09 2.33-.53 3.09-1.41z"
        fill="#FFFFFF"
      />
    </Svg>
  );
}

/** 로그인/회원가입 모달(기존 웹 LoginModal 이식). 소셜 로그인 + 관리자용 이메일 로그인. */
export default function LoginModal({ isOpen, onClose }: Props) {
  const router = useRouter();
  const toast = useToast();
  const { syncUser } = useAuth();
  const [isEmailMode, setIsEmailMode] = useState(false);
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<LoginMethod | null>(null);
  // 기존 앱과 같은 옵션. 앱에서는 항상 로그인이 유지되며, 선택값만 저장한다(웹과 동작 맞춤)
  const [keepLoggedIn, setKeepLoggedIn] = useState(() => storage.getItemSync("bookok_keep_logged_in") !== "false");

  const close = () => {
    setIsEmailMode(false);
    setPassword("");
    onClose();
  };

  const finish = async (method: LoginMethod, fbUser: FirebaseUser | null) => {
    if (!fbUser) return; // 사용자가 취소
    await syncUser(fbUser);
    trackEvent("login", { method });
    toast.show("로그인되었습니다.", "success");
    close();
  };

  const run = async (method: LoginMethod, fn: () => Promise<FirebaseUser | null>) => {
    if (busy) return;
    haptic("light");
    trackEvent("login_attempt", { method });
    storage.setItem("bookok_keep_logged_in", keepLoggedIn ? "true" : "false");
    setBusy(method);
    try {
      await finish(method, await fn());
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "로그인 중 오류가 발생했습니다.", "error");
    } finally {
      setBusy(null);
    }
  };

  const emailLogin = () => {
    if (!userId.trim()) return toast.show("아이디 또는 이메일을 입력해주세요.", "error");
    if (!password.trim()) return toast.show("비밀번호를 입력해주세요.", "error");
    void run("email", () => signInWithEmail(userId, password));
  };

  const goLegal = (path: "/terms" | "/privacy") => {
    close();
    router.push(path);
  };

  const socialButton = (method: LoginMethod, label: string, icon: React.ReactNode, bg: string, fg: string, border?: string) => (
    <Pressable
      key={method}
      onPress={() =>
        void run(method, method === "google" ? signInWithGoogle : method === "kakao" ? signInWithKakao : signInWithApple)
      }
      disabled={!!busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-full flex-row items-center justify-center rounded-xl active:opacity-80"
      style={{ backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }}
    >
      <View className="absolute left-4">{busy === method ? <ActivityIndicator size="small" color={fg} /> : icon}</View>
      <Text className="text-[15px] font-bold" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center bg-black/40 px-5">
        <Pressable className="absolute inset-0" onPress={close} accessibilityLabel="닫기" />
        <View className="w-full max-w-sm rounded-[32px] bg-white p-8" accessibilityViewIsModal>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="닫기" className="absolute right-4 top-4 h-11 w-11 items-center justify-center">
            <X size={24} color="#9CA3AF" />
          </Pressable>
          {isEmailMode ? (
            <Pressable onPress={() => setIsEmailMode(false)} accessibilityRole="button" accessibilityLabel="뒤로" className="absolute left-4 top-4 h-11 w-11 items-center justify-center">
              <ArrowLeft size={24} color="#9CA3AF" />
            </Pressable>
          ) : (
            <Pressable onPress={() => setIsEmailMode(true)} accessibilityRole="button" accessibilityLabel="관리자 로그인" className="absolute left-5 top-5 rounded-lg bg-gray-50 px-2.5 py-1">
              <Text className="text-[11px] font-black text-gray-300">관리자</Text>
            </Pressable>
          )}

          <View className="mt-4 mb-5 items-center">
            <View className="mb-4 h-14 w-14 items-center justify-center rounded-2xl border border-gray-100 bg-white p-2">
              <Image source={require("../../../assets/images/logo_transparent_v2.png")} style={{ width: 40, height: 40 }} resizeMode="contain" accessibilityLabel="Book,ok 로고" />
            </View>
            <Text className="mb-2 text-2xl font-black tracking-tight text-[#1e2939]">{isEmailMode ? "이메일 로그인" : "로그인/회원가입"}</Text>
            <Text className="text-center text-[13px] leading-5 text-gray-500">북콕 키즈(Book,ok Kids)에서 아이들의{"\n"}지속가능한 독서를 형성해보세요.</Text>
          </View>

          <Pressable
            onPress={() => setKeepLoggedIn((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: keepLoggedIn }}
            className="mb-6 min-h-[32px] flex-row items-center justify-center gap-2.5 self-center"
          >
            <View className={`h-[18px] w-[18px] items-center justify-center rounded ${keepLoggedIn ? "bg-cta" : "border border-gray-300 bg-white"}`}>
              {keepLoggedIn ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
            </View>
            <Text className="text-xs font-bold text-gray-500">로그인 상태 유지하기</Text>
          </Pressable>

          {isEmailMode ? (
            <View className="gap-4">
              <View className="justify-center">
                <View className="absolute left-4 z-10">
                  <Mail size={18} color="#9CA3AF" />
                </View>
                <TextInput
                  value={userId}
                  onChangeText={setUserId}
                  placeholder="아이디 또는 이메일"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  editable={!busy}
                  className="h-14 rounded-2xl bg-gray-50 pl-12 pr-4 text-[15px] text-ink"
                />
              </View>
              <View className="justify-center">
                <View className="absolute left-4 z-10">
                  <Lock size={18} color="#9CA3AF" />
                </View>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="비밀번호"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  onSubmitEditing={emailLogin}
                  editable={!busy}
                  className="h-14 rounded-2xl bg-gray-50 pl-12 pr-12 text-[15px] text-ink"
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button" accessibilityLabel={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute right-2 h-11 w-11 items-center justify-center">
                  {showPassword ? <EyeOff size={18} color="#9CA3AF" /> : <Eye size={18} color="#9CA3AF" />}
                </Pressable>
              </View>
              <Pressable onPress={emailLogin} disabled={!!busy} accessibilityRole="button" className="h-14 items-center justify-center rounded-2xl bg-cta active:opacity-80">
                <Text className="text-[15px] font-bold text-white">{busy === "email" ? "로그인 중..." : "로그인하기"}</Text>
              </Pressable>
              <Pressable onPress={() => setIsEmailMode(false)} accessibilityRole="button" className="min-h-[44px] items-center justify-center">
                <Text className="text-[13px] font-bold text-gray-400">소셜 로그인으로 돌아가기</Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-3">
              {socialButton("google", "구글 계정으로 계속하기", <GoogleIcon />, "#FFFFFF", "#1e2939", "#E5E7EB")}
              {socialButton("kakao", "카카오 계정으로 계속하기", <KakaoIcon />, "#FEE500", "#191919")}
              {Platform.OS === "ios" && socialButton("apple", "Apple로 계속하기", <AppleIcon />, "#000000", "#FFFFFF")}
            </View>
          )}

          <Text className="mt-6 text-center text-[11px] leading-4 text-gray-400">
            진행하시면 북콕(Book,ok)의{"\n"}
            <Text onPress={() => goLegal("/terms")} className="underline">
              이용약관
            </Text>{" "}
            및{" "}
            <Text onPress={() => goLegal("/privacy")} className="underline">
              개인정보처리방침
            </Text>
            에 동의하게 됩니다.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
