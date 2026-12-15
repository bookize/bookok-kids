import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ArrowLeft, Calendar, ShieldCheck, Sparkles, User, X } from "lucide-react-native";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import { trackEvent, mapChildAgeGroup } from "@shared/lib/analytics";
import { useToast } from "@shared/ui/Toast";
import KoreanDatePicker from "@shared/ui/KoreanDatePicker";
import type { Child } from "@shared/types";
import { useAuth } from "@features/auth/AuthContext";
import { INTEREST_TOPICS, MAX_INTERESTS } from "@features/books/interestTopics";

interface ChildOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (child: Child) => void;
}

type OnboardingStep = "prompt" | "info" | "preferences";

// AuthContext 와 같은 저장 키(활성 자녀)
const ACTIVE_CHILD_KEY = "active_child_id";

// 생년월일 → 나이·연령 단계
const calculateAgeAndType = (bDate: string) => {
  if (!bDate) return { age: 0, typeText: "연령 미지정", typeCode: "유아" };
  const birthYear = new Date(bDate).getFullYear();
  const age = Math.max(0, new Date().getFullYear() - birthYear);
  let typeText = "유아 (0~6세)";
  let typeCode = "유아";
  if (age >= 7 && age <= 9) {
    typeText = "초등 저학년 (7~9세)";
    typeCode = "초등저학년";
  } else if (age >= 10) {
    typeText = "초등 고학년 (10세 이상)";
    typeCode = "초등고학년";
  }
  return { age, typeText, typeCode };
};

const shadowGreen = { shadowColor: "#16A34A", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 };

/** 자녀 프로필 만들기(안내 → 기본 정보 → 관심 주제) */
export default function ChildOnboardingModal({ isOpen, onClose, onSuccess }: ChildOnboardingModalProps) {
  const { user, refreshChildren } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<OnboardingStep>("prompt");
  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [gender, setGender] = useState<string>("선택안함");
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 열릴 때마다 초기화
  useEffect(() => {
    if (!isOpen) return;
    setStep("prompt");
    setName("");
    setBirthdate("");
    setGender("선택안함");
    setSelectedTopics([]);
    setIsSubmitting(false);
  }, [isOpen]);

  const handleTopicToggle = (topicId: string) => {
    if (selectedTopics.includes(topicId)) {
      setSelectedTopics((prev) => prev.filter((t) => t !== topicId));
    } else {
      if (selectedTopics.length >= MAX_INTERESTS) {
        toast.info(`관심사는 최대 ${MAX_INTERESTS}개까지 선택할 수 있어요!`);
        return;
      }
      setSelectedTopics((prev) => [...prev, topicId]);
    }
  };

  const handleSaveChildProfile = async (skipTopics = false) => {
    if (!name.trim()) {
      toast.error("아이의 이름 또는 애칭을 입력해주세요.");
      setStep("info");
      return;
    }
    if (!birthdate) {
      toast.error("아이의 생년월일을 선택해주세요.");
      setStep("info");
      return;
    }
    if (!user) {
      toast.error("로그인이 필요합니다.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { age, typeCode } = calculateAgeAndType(birthdate);
      const topicsToSave = skipTopics ? [] : selectedTopics;

      const { data, error } = await supabase
        .from("children")
        .insert({
          parent_id: user.id,
          name: name.trim(),
          birthdate,
          gender: gender === "선택안함" ? null : gender,
          type: typeCode,
          preferred_topics: topicsToSave,
        })
        .select()
        .single();

      if (error) {
        console.error("Child insertion error:", error);
        toast.error("자녀 프로필 저장 실패: " + error.message);
        return;
      }

      if (data) {
        const newChild: Child = { ...data, age, gender: data.gender || undefined, preferred_topics: data.preferred_topics || [] };
        // 활성 자녀로 저장
        storage.setItem(ACTIVE_CHILD_KEY, String(data.id));

        await refreshChildren();
        trackEvent("child_profile_create", {
          child_age_group: mapChildAgeGroup({ age, type: typeCode }),
          topic_count: topicsToSave.length,
          source: "onboarding_modal",
        });
        toast.success(`${name}의 프로필이 등록되었습니다! 🎉 맞춤 추천을 시작합니다.`);
        onSuccess?.(newChild);
        onClose();
      }
    } catch (err: unknown) {
      console.error("Unexpected error saving child:", err);
      const errMsg = err instanceof Error ? err.message : "다시 시도해주세요.";
      toast.error("오류가 발생했습니다: " + errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const preview = birthdate ? calculateAgeAndType(birthdate) : null;
  const canNext = !!name.trim() && !!birthdate;

  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center p-4">
        <View className="absolute inset-0 bg-black/60" />
        <View
          className="w-full max-w-md rounded-[36px] border border-gray-100 bg-white"
          style={{ maxHeight: "92%", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 30, shadowOffset: { width: 0, height: 16 }, elevation: 16 }}
        >
          <ScrollView contentContainerClassName="p-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* STEP 0: 안내 */}
            {step === "prompt" ? (
              <View className="items-center py-2">
                <Image
                  source={require("../../../assets/images/hero_child_reading_3d.png")}
                  accessibilityLabel="아이 독서 일러스트"
                  style={{ width: 128, height: 112, marginBottom: 16 }}
                  resizeMode="contain"
                />

                <View className="mb-2 rounded-full border border-green-200/60 bg-green-50 px-3.5 py-1">
                  <Text className="text-[11px] font-black uppercase tracking-wider text-[#16A34A]">Welcome to Book,ok</Text>
                </View>

                <Text className="mb-2 text-center text-xl font-black leading-snug tracking-tight text-gray-900">{"우리 아이를 위한\n맞춤 독서 여정을 시작할까요?"}</Text>

                <Text className="mb-6 max-w-xs text-center text-xs font-medium leading-relaxed text-gray-500">
                  {"아이의 연령과 관심 주제에 딱 맞는\n"}
                  <Text className="font-bold">도서관 인기 도서 추천</Text>과 <Text className="font-bold">독서 솔루션</Text>을 제공해드려요.
                </Text>

                <View className="mb-6 w-full gap-2 rounded-2xl border border-gray-100 bg-[#F8FAF9] p-3.5">
                  <View className="flex-row items-center gap-2.5">
                    <View className="h-5 w-5 items-center justify-center rounded-full bg-green-100">
                      <Sparkles size={12} color="#16A34A" />
                    </View>
                    <Text className="text-xs font-bold text-gray-700">연령별 & 성향별 실시간 도서 큐레이션</Text>
                  </View>
                  <View className="flex-row items-center gap-2.5">
                    <View className="h-5 w-5 items-center justify-center rounded-full bg-green-100">
                      <ShieldCheck size={12} color="#16A34A" />
                    </View>
                    <Text className="text-xs font-bold text-gray-700">국립중앙도서관 빅데이터 인기 대출 도서 연동</Text>
                  </View>
                </View>

                <View className="w-full gap-2.5">
                  <Pressable onPress={() => setStep("info")} accessibilityRole="button" className="w-full flex-row items-center justify-center gap-2 rounded-2xl bg-[#16A34A] py-4 active:bg-green-700" style={shadowGreen}>
                    <Text className="text-sm font-black text-white">네, 자녀 프로필 만들게요</Text>
                    <Text className="text-base">🚀</Text>
                  </Pressable>
                  <Pressable onPress={onClose} accessibilityRole="button" className="min-h-11 w-full items-center justify-center py-3">
                    <Text className="text-xs font-bold text-gray-400">다음에 만들게요</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* STEP 1: 기본 정보 */}
            {step === "info" ? (
              <View className="py-1">
                <View className="mb-4 flex-row items-center justify-between pr-12">
                  <Pressable onPress={() => setStep("prompt")} accessibilityRole="button" accessibilityLabel="이전 단계" className="-ml-2 h-11 w-11 items-center justify-center">
                    <ArrowLeft size={20} color="#9CA3AF" />
                  </Pressable>
                  <View className="rounded-full bg-green-50 px-2.5 py-0.5">
                    <Text className="text-xs font-black text-[#16A34A]">Step 1 / 2</Text>
                  </View>
                </View>

                <Text className="mb-1 text-lg font-black tracking-tight text-gray-900">아이의 기본 정보를 알려주세요 👶</Text>
                <Text className="mb-5 text-xs font-medium text-gray-400">연령대에 꼭 맞는 맞춤 추천을 위해 필요한 정보예요.</Text>

                <View className="mb-6 gap-4">
                  {/* 이름 */}
                  <View>
                    <Text className="mb-1.5 ml-0.5 text-xs font-black text-gray-700">
                      아이 이름 또는 애칭 <Text className="text-red-500">*</Text>
                    </Text>
                    <View className="justify-center">
                      <View className="absolute left-4 z-10">
                        <User size={18} color="#9CA3AF" />
                      </View>
                      <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="예: 민준이, 별이"
                        placeholderTextColor="#9CA3AF"
                        className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-3.5 pl-11 pr-4 text-sm font-bold text-gray-900"
                      />
                    </View>
                  </View>

                  {/* 생년월일 (웹의 date 입력 → 연/월/일 선택기) */}
                  <View>
                    <View className="mb-1.5 ml-0.5 flex-row items-center gap-1">
                      <Calendar size={14} color="#9CA3AF" />
                      <Text className="text-xs font-black text-gray-700">
                        생년월일 <Text className="text-red-500">*</Text>
                      </Text>
                    </View>
                    <KoreanDatePicker value={birthdate} onChange={setBirthdate} />
                    {preview ? (
                      <Text className="ml-1 mt-2 text-xs font-bold text-[#16A34A]">
                        ✨ {preview.age}세 / {preview.typeText} 단계로 매칭됩니다.
                      </Text>
                    ) : null}
                  </View>

                  {/* 성별 */}
                  <View>
                    <Text className="mb-1.5 ml-0.5 text-xs font-black text-gray-700">성별 (선택)</Text>
                    <View className="flex-row gap-2">
                      {["남아", "여아", "선택안함"].map((g) => {
                        const active = gender === g;
                        return (
                          <Pressable
                            key={g}
                            onPress={() => setGender(g)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            className={`flex-1 items-center rounded-2xl border py-3 ${active ? "border-[#1A1A1A] bg-[#1A1A1A]" : "border-gray-200 bg-gray-50 active:bg-gray-100"}`}
                          >
                            <Text className={`text-xs ${active ? "font-black text-white" : "font-bold text-gray-500"}`}>{g === "남아" ? "👦 남아" : g === "여아" ? "👧 여아" : "선택안함"}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    if (!name.trim()) {
                      toast.error("아이 이름을 입력해주세요.");
                      return;
                    }
                    if (!birthdate) {
                      toast.error("아이 생년월일을 선택해주세요.");
                      return;
                    }
                    setStep("preferences");
                  }}
                  disabled={!canNext}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canNext }}
                  className={`w-full items-center rounded-2xl py-4 ${canNext ? "bg-[#16A34A] active:bg-green-700" : "bg-gray-200"}`}
                  style={canNext ? shadowGreen : undefined}
                >
                  <Text className={`text-sm font-black ${canNext ? "text-white" : "text-gray-400"}`}>다음 (선호 주제 선택) ➔</Text>
                </Pressable>
              </View>
            ) : null}

            {/* STEP 2: 관심 주제 */}
            {step === "preferences" ? (
              <View className="py-1">
                <View className="mb-3 flex-row items-center justify-between pr-12">
                  <Pressable onPress={() => setStep("info")} accessibilityRole="button" accessibilityLabel="이전 단계" className="-ml-2 h-11 w-11 items-center justify-center">
                    <ArrowLeft size={20} color="#9CA3AF" />
                  </Pressable>
                  <View className="rounded-full bg-green-50 px-2.5 py-0.5">
                    <Text className="text-xs font-black text-[#16A34A]">Step 2 / 2</Text>
                  </View>
                </View>

                <View className="mb-1 flex-row items-start justify-between gap-2">
                  <Text className="flex-1 text-lg font-black leading-snug tracking-tight text-gray-900">{`${name || "아이"}가 어떤 주제의\n책을 좋아하나요? 📚`}</Text>
                  <View className={`mt-1 rounded-full px-2.5 py-1 ${selectedTopics.length > 0 ? "bg-green-100" : "bg-gray-100"}`}>
                    <Text className={`text-[11px] font-black ${selectedTopics.length > 0 ? "text-green-800" : "text-gray-400"}`}>
                      {selectedTopics.length} / {MAX_INTERESTS}개 선택됨
                    </Text>
                  </View>
                </View>

                <Text className="mb-4 text-xs font-medium text-gray-400">좋아하는 주제를 최대 3개까지 골라주세요.</Text>

                <View className="mb-5 flex-row flex-wrap" style={{ marginHorizontal: -5 }}>
                  {INTEREST_TOPICS.map(({ id, label, Icon }) => {
                    const isSelected = selectedTopics.includes(id);
                    return (
                      <View key={id} style={{ width: "33.333%", padding: 5 }}>
                        <Pressable
                          onPress={() => handleTopicToggle(id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          className={`h-11 flex-row items-center justify-center gap-1.5 rounded-full border active:opacity-80 ${isSelected ? "border-[#16A34A] bg-green-50" : "border-gray-200 bg-white"}`}
                        >
                          <Icon size={14} color={isSelected ? "#16A34A" : "#6B7280"} />
                          <Text className={`text-xs font-bold ${isSelected ? "text-[#16A34A]" : "text-gray-500"}`}>{label}</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>

                <View className="gap-2">
                  <Pressable
                    onPress={() => handleSaveChildProfile(false)}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    className={`w-full flex-row items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] py-4 active:bg-green-700 ${isSubmitting ? "opacity-50" : ""}`}
                    style={shadowGreen}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="text-sm font-black text-white">맞춤 추천 시작하기</Text>
                        <Sparkles size={16} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>
                  <Pressable onPress={() => handleSaveChildProfile(true)} disabled={isSubmitting} accessibilityRole="button" className="min-h-11 w-full items-center justify-center py-2.5">
                    <Text className="text-xs font-bold text-gray-400">나중에 선택할게요</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* 닫기 */}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            className="absolute right-4 top-4 z-10 h-11 w-11 items-center justify-center rounded-full bg-gray-100 active:bg-gray-200"
          >
            <X size={18} color="#9CA3AF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
