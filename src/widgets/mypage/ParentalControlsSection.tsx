import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import { useToast } from "@shared/ui/Toast";
import { useAuth } from "@features/auth/AuthContext";
import ParentalGateModal, { PARENTAL_PIN_KEY } from "@shared/ui/ParentalGateModal";
import PinChangeModal from "./PinChangeModal";
import { cardShadow } from "./styles";

// 웹과 같은 저장 키(소셜 기능 허용 여부)
export const PARENTAL_SOCIAL_KEY = "bookok_parental_social_enabled";

/** 자녀 보호 기능 설정(Google Play 가족 정책): 소셜 기능 토글 + 보호자 PIN */
export default function ParentalControlsSection() {
  const { user } = useAuth();
  const toast = useToast();
  const metaSocial = (user?.user_metadata?.is_social_enabled as boolean | undefined) ?? null;
  const [isSocialEnabled, setIsSocialEnabled] = useState(() => (typeof metaSocial === "boolean" ? metaSocial : storage.getItemSync(PARENTAL_SOCIAL_KEY) !== "false"));
  const [showParentalGate, setShowParentalGate] = useState(false);
  const [showPinChangeModal, setShowPinChangeModal] = useState(false);
  const [newPinInput, setNewPinInput] = useState("");

  // 계정(user_metadata)에 저장된 값이 바뀌면 화면에 반영(렌더 중 이전 값 비교)
  const [prevMetaSocial, setPrevMetaSocial] = useState(metaSocial);
  if (metaSocial !== prevMetaSocial) {
    setPrevMetaSocial(metaSocial);
    if (typeof metaSocial === "boolean") setIsSocialEnabled(metaSocial);
  }

  // 계정 값을 기기 저장소에도 맞춘다
  useEffect(() => {
    const meta = user?.user_metadata;
    if (!meta) return;
    if (meta.parental_pin) storage.setItem(PARENTAL_PIN_KEY, String(meta.parental_pin));
    if (typeof meta.is_social_enabled === "boolean") storage.setItem(PARENTAL_SOCIAL_KEY, String(meta.is_social_enabled));
  }, [user]);

  const handleParentalGateSuccess = async () => {
    const nextValue = !isSocialEnabled;
    setIsSocialEnabled(nextValue);
    storage.setItem(PARENTAL_SOCIAL_KEY, String(nextValue));
    if (user) {
      await supabase.auth.updateUser({ data: { is_social_enabled: nextValue } }).catch((e) => console.warn("Supabase user_metadata sync error:", e));
    }
    toast.success(nextValue ? "자녀의 커뮤니티 소셜 기능이 활성화되었습니다." : "자녀의 커뮤니티 소셜 기능이 제한(차단)되었습니다.");
  };

  const handleSaveNewPin = async () => {
    if (!newPinInput.trim() || newPinInput.trim().length < 4) {
      toast.error("비밀번호는 최소 4자리 이상 입력해주세요.");
      return;
    }
    const pin = newPinInput.trim();
    storage.setItem(PARENTAL_PIN_KEY, pin);
    if (user) {
      await supabase.auth.updateUser({ data: { parental_pin: pin } }).catch((e) => console.warn("Supabase user_metadata sync error:", e));
    }
    toast.success("보호자 비밀번호가 Supabase 계정에 저장되었습니다.");
    setShowPinChangeModal(false);
    setNewPinInput("");
  };

  return (
    <View className="rounded-[32px] border border-gray-100 bg-white p-6" style={cardShadow}>
      <View className="mb-4 flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="rounded-xl bg-indigo-100 p-2.5">
            <ShieldCheck size={20} color="#4F46E5" />
          </View>
          <View className="flex-1">
            <Text className="text-lg font-bold text-gray-900">자녀 보호 기능 설정</Text>
            <Text className="text-xs text-gray-400">Google Play 가족 정책 준수 - 소셜 기능 제어</Text>
          </View>
        </View>
        <View className="rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1">
          <Text className="text-xs font-black text-indigo-700">Parental Controls</Text>
        </View>
      </View>

      <View className="mb-3 flex-row items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-4">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-sm font-extrabold text-gray-900">커뮤니티 소셜 기능 허용</Text>
            {isSocialEnabled ? (
              <View className="rounded-md border border-green-200 bg-green-50 px-2 py-0.5">
                <Text className="text-[10px] font-bold text-green-600">사용 중</Text>
              </View>
            ) : (
              <View className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5">
                <Text className="text-[10px] font-bold text-red-600">차단됨</Text>
              </View>
            )}
          </View>
          <Text className="mt-1 text-xs leading-relaxed text-gray-400">비활성화 시 자녀의 게시글/댓글 작성이 제한됩니다. (성인 확인 필요)</Text>
        </View>
        <Pressable
          onPress={() => setShowParentalGate(true)}
          accessibilityRole="switch"
          accessibilityLabel="커뮤니티 소셜 기능 허용"
          accessibilityState={{ checked: isSocialEnabled }}
          className={`h-8 w-14 flex-row items-center rounded-full p-1 ${isSocialEnabled ? "justify-end bg-indigo-600" : "justify-start bg-gray-300"}`}
          hitSlop={8}
        >
          <View className="h-6 w-6 items-center justify-center rounded-full bg-white" style={{ shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 3, elevation: 2 }}>
            <Text className="text-[9px] font-bold text-gray-700">{isSocialEnabled ? "ON" : "OFF"}</Text>
          </View>
        </Pressable>
      </View>

      <View className="flex-row items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
        <View className="flex-1">
          <Text className="text-sm font-extrabold text-indigo-950">🔑 보호자 비밀번호(PIN) 설정</Text>
          <Text className="mt-1 text-xs leading-relaxed text-indigo-700/80">아동 보호 성인 인증 및 커뮤니티 진입 시 사용할 4자리 비밀번호를 설정합니다.</Text>
        </View>
        <Pressable onPress={() => setShowPinChangeModal(true)} accessibilityRole="button" className="min-h-11 shrink-0 justify-center rounded-xl bg-indigo-600 px-3.5 py-2 active:bg-indigo-700">
          <Text className="text-xs font-black text-white">비밀번호 변경</Text>
        </Pressable>
      </View>

      <ParentalGateModal
        isOpen={showParentalGate}
        onClose={() => setShowParentalGate(false)}
        onSuccess={handleParentalGateSuccess}
        title="보호자(성인) 확인"
        description="자녀 보호 기능 설정(소셜 기능 사용 토글)을 변경하기 위해 성인 확인을 진행합니다."
      />
      <PinChangeModal isOpen={showPinChangeModal} value={newPinInput} onChange={setNewPinInput} onClose={() => setShowPinChangeModal(false)} onSave={handleSaveNewPin} />
    </View>
  );
}
