import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { supabase } from "@shared/lib/supabase";
import BottomSheet from "@shared/ui/BottomSheet";
import { useToast } from "@shared/ui/Toast";
import { useAuth } from "@features/auth/AuthContext";
import { INTEREST_TOPICS, MAX_INTERESTS, parseInterestIds } from "@features/books/interestTopics";
import type { Child } from "@shared/types";

interface InterestSheetProps {
  open: boolean;
  onClose: () => void;
  child: Child;
}

export default function InterestSheet({ open, onClose, child }: InterestSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} label="관심사 선택">
      {/* 시트가 열릴 때마다 마운트되어 저장된 관심사로 초기화됩니다 */}
      {open ? <InterestSheetBody onClose={onClose} child={child} /> : null}
    </BottomSheet>
  );
}

function InterestSheetBody({ onClose, child }: Omit<InterestSheetProps, "open">) {
  const { user, refreshChildren } = useAuth();
  const toast = useToast();
  const [selected, setSelected] = useState(() => parseInterestIds(child.preferred_topics));
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      setSelected((prev) => prev.filter((t) => t !== id));
    } else if (selected.length >= MAX_INTERESTS) {
      toast.info(`관심사는 최대 ${MAX_INTERESTS}개까지 선택할 수 있어요`);
    } else {
      setSelected((prev) => [...prev, id]);
    }
  };

  const handleSave = async () => {
    if (!user || selected.length === 0 || saving) return;
    setSaving(true);
    const { error } = await supabase.from("children").update({ preferred_topics: selected }).eq("id", child.id).eq("parent_id", user.id);

    if (error) {
      console.error("Interest save error:", error);
      toast.error("관심사를 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
      setSaving(false);
      return;
    }
    await refreshChildren();
    toast.success(`${child.name}의 관심사를 저장했어요`);
    setSaving(false);
    onClose();
  };

  const disabled = selected.length === 0 || saving;

  return (
    <View>
      <Text className="text-center text-[17px] font-bold tracking-tight text-[#2A2A2A]">{child.name}가 요즘 좋아하는 주제를 골라보세요</Text>
      <Text className="mb-6 mt-2 text-center text-[13px] font-medium text-gray-500">최대 {MAX_INTERESTS}개까지 선택할 수 있어요</Text>

      <View className="mb-8 flex-row flex-wrap" style={{ marginHorizontal: -6 }}>
        {INTEREST_TOPICS.map(({ id, label, Icon }) => {
          const isSelected = selected.includes(id);
          return (
            <View key={id} style={{ width: "33.333%", padding: 6 }}>
              <Pressable
                onPress={() => toggle(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                className={`h-11 flex-row items-center justify-center gap-1.5 rounded-full border active:opacity-80 ${
                  isSelected ? "border-[#16A34A] bg-[#F0FDF4]" : "border-gray-300 bg-white"
                }`}
              >
                <Icon size={16} color={isSelected ? "#16A34A" : "#4B5563"} />
                <Text className={`text-[13px] font-semibold ${isSelected ? "text-[#16A34A]" : "text-gray-600"}`}>{label}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={handleSave}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        className={`h-12 w-full items-center justify-center rounded-[4px] active:opacity-90 ${disabled ? "bg-gray-200" : "bg-[#16A34A]"}`}
      >
        <Text className={`text-[15px] font-bold ${disabled ? "text-gray-400" : "text-white"}`}>{saving ? "저장 중..." : "관심사 저장"}</Text>
      </Pressable>
      <Pressable onPress={onClose} accessibilityRole="button" className="mt-3 min-h-11 w-full items-center justify-center">
        <Text className="text-[14px] font-medium text-gray-500">닫기</Text>
      </Pressable>
    </View>
  );
}
