import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Calculator, KeyRound, X } from "lucide-react-native";
import { storage } from "../lib/storage";

interface ParentalGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

/** 보호자 PIN 저장 키(기존 앱과 같음) */
export const PARENTAL_PIN_KEY = "bookok_parental_pin";

type MathProblem = { num1: number; num2: number; op: string; answer: number };

const makeMathProblem = (): MathProblem => {
  const isMul = Math.random() > 0.5;
  if (isMul) {
    const a = Math.floor(Math.random() * 6) + 4; // 4~9
    const b = Math.floor(Math.random() * 6) + 4; // 4~9
    return { num1: a, num2: b, op: "×", answer: a * b };
  }
  const a = Math.floor(Math.random() * 40) + 25; // 25~64
  const b = Math.floor(Math.random() * 30) + 15; // 15~44
  return { num1: a, num2: b, op: "+", answer: a + b };
};

/** 보호자(성인) 확인 게이트: 저장된 보호자 PIN 또는 연산 문제 정답 */
export default function ParentalGateModal({
  isOpen,
  onClose,
  onSuccess,
  title = "보호자(성인) 확인",
  description = "어린이 보호 기준 및 앱스토어 정책에 따라 외부 이동 및 민감 기능 이용 시 보호자(성인) 확인이 필요합니다.",
}: ParentalGateModalProps) {
  const [pinInput, setPinInput] = useState("");
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  // 보호자 연산 챌린지 (PIN 미설정 시 또는 대안 인증용)
  const [mathProblem, setMathProblem] = useState<MathProblem>({ num1: 17, num2: 24, op: "+", answer: 41 });

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      const stored = storage.getItemSync(PARENTAL_PIN_KEY);
      setSavedPin(stored && stored !== "0000" ? stored : null);
      setMathProblem(makeMathProblem());
      setPinInput("");
      setErrorMsg("");
    }, 0);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleSubmit = () => {
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setErrorMsg("정답 또는 비밀번호를 입력해주세요.");
      return;
    }
    // 1. PIN이 설정되어 있는 경우 PIN 매칭
    if (savedPin && trimmed === savedPin) {
      setErrorMsg("");
      onSuccess();
      onClose();
      return;
    }
    // 2. 연산 문제 정답 매칭
    if (Number(trimmed) === mathProblem.answer) {
      setErrorMsg("");
      onSuccess();
      onClose();
      return;
    }
    setErrorMsg("확인에 실패했습니다. 다시 시도해 주세요.");
    setPinInput("");
    setMathProblem(makeMathProblem());
  };

  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center p-4">
        <Pressable className="absolute inset-0 bg-black/60" onPress={onClose} accessibilityLabel="닫기" accessibilityRole="button" />
        <View accessibilityViewIsModal className="bg-white rounded-[32px] p-6 max-w-md w-full border border-gray-100" style={{ shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 24, elevation: 12 }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="absolute top-3 right-3 h-11 w-11 items-center justify-center rounded-full z-10">
            <X size={20} color="#9CA3AF" />
          </Pressable>

          <View className="flex-row items-center gap-3 mb-3">
            <View className="w-10 h-10 rounded-2xl bg-green-50 border border-green-100 items-center justify-center">
              {savedPin ? <KeyRound size={22} color="#2E5A44" /> : <Calculator size={22} color="#2E5A44" />}
            </View>
            <View className="items-start">
              <Text className="text-lg font-black text-gray-900">{title}</Text>
              <View className="px-2 py-0.5 bg-green-100 rounded-md">
                <Text className="text-[10px] font-extrabold text-brand">Parental Gate</Text>
              </View>
            </View>
          </View>

          <Text className="text-xs text-gray-500 font-medium mb-5 leading-relaxed">{description}</Text>

          <View className="gap-4">
            <View className="bg-gray-50 border border-gray-100 rounded-2xl p-4 items-center">
              {savedPin ? (
                <>
                  <Text className="text-xs font-bold text-gray-600 mb-1 text-center">설정하신 보호자 비밀번호를 입력해주세요</Text>
                  <Text className="text-[11px] text-gray-400 text-center">
                    (또는 문제 풀기: {mathProblem.num1} {mathProblem.op} {mathProblem.num2} = ?)
                  </Text>
                </>
              ) : (
                <>
                  <Text className="text-xs font-bold text-gray-600 mb-2 text-center">보호자 확인을 위해 아래 계산의 정답을 입력하세요</Text>
                  <Text className="text-xl font-black text-brand tracking-wide py-1">
                    {mathProblem.num1} {mathProblem.op} {mathProblem.num2} = ?
                  </Text>
                </>
              )}
            </View>

            <View>
              <TextInput
                value={pinInput}
                onChangeText={setPinInput}
                onSubmitEditing={handleSubmit}
                secureTextEntry={!!savedPin}
                keyboardType="number-pad"
                maxLength={8}
                placeholder={savedPin ? "비밀번호 또는 정답" : "정답 입력"}
                placeholderTextColor="#9CA3AF"
                autoFocus
                accessibilityLabel={savedPin ? "비밀번호 또는 정답" : "정답 입력"}
                className="w-full text-center py-3.5 px-4 bg-gray-50 border border-gray-200 rounded-xl font-black text-xl tracking-widest text-gray-900"
              />
              {errorMsg ? <Text className="text-xs font-bold text-red-500 mt-2 text-center">{errorMsg}</Text> : null}
            </View>

            <View className="flex-row gap-2 pt-2">
              <Pressable onPress={onClose} accessibilityRole="button" className="flex-1 min-h-11 py-3 bg-gray-100 rounded-xl items-center justify-center active:bg-gray-200">
                <Text className="text-gray-600 font-bold text-sm">취소</Text>
              </Pressable>
              <Pressable onPress={handleSubmit} accessibilityRole="button" className="flex-1 min-h-11 py-3 bg-brand rounded-xl items-center justify-center active:opacity-80">
                <Text className="text-white font-black text-sm">확인</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
