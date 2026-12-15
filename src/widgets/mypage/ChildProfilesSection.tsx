import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Edit2, Plus, Trash2, X } from "lucide-react-native";
import { supabase } from "@shared/lib/supabase";
import { trackEvent, mapChildAgeGroup } from "@shared/lib/analytics";
import { useToast } from "@shared/ui/Toast";
import ConfirmDialog from "@shared/ui/ConfirmDialog";
import KoreanDatePicker, { SelectField } from "@shared/ui/KoreanDatePicker";
import type { Child } from "@shared/types";
import { useAuth } from "@features/auth/AuthContext";
import { cardShadow } from "./styles";

interface ChildProfilesSectionProps {
  activeChild: Child | null;
  setActiveChild: (child: Child | null) => void;
}

const TYPE_OPTIONS = [
  { value: "영아", label: "영아 (0-4세)" },
  { value: "유아", label: "유아 (5-7세)" },
  { value: "초등저학년", label: "초등 저학년 (8-10세)" },
  { value: "초등고학년", label: "초등 고학년 (11-13세)" },
];

/** 아이 프로필 목록 + 추가/수정/삭제 */
export default function ChildProfilesSection({ activeChild, setActiveChild }: ChildProfilesSectionProps) {
  const { user, children, refreshChildren } = useAuth();
  const toast = useToast();

  const [newChildNickname, setNewChildNickname] = useState("");
  const [newChildBirthdate, setNewChildBirthdate] = useState("");
  const [newChildType, setNewChildType] = useState("유아");
  const [isAddingChild, setIsAddingChild] = useState(false);
  const [editingChild, setEditingChild] = useState<Child | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const resetForm = () => {
    setIsAddingChild(false);
    setEditingChild(null);
    setNewChildNickname("");
    setNewChildBirthdate("");
    setNewChildType("유아");
  };

  const handleChildProfileSubmit = async () => {
    if (!newChildNickname || !newChildBirthdate || !user) {
      toast.error("이름과 생년월일을 모두 입력해주세요.");
      return;
    }
    setIsLoading(true);
    try {
      if (editingChild) {
        const { data, error } = await supabase
          .from("children")
          .update({ name: newChildNickname, birthdate: newChildBirthdate, type: newChildType })
          .eq("id", editingChild.id)
          .select()
          .single();

        if (error) {
          toast.error("아이 프로필 수정 실패: " + error.message);
        } else {
          toast.success("아이 프로필이 수정되었습니다.");
          setNewChildNickname("");
          setNewChildBirthdate("");
          setIsAddingChild(false);
          setEditingChild(null);
          await refreshChildren();
          if (data) {
            const age = new Date().getFullYear() - new Date(data.birthdate).getFullYear();
            setActiveChild({ ...data, age });
          }
        }
      } else {
        const { data, error } = await supabase
          .from("children")
          .insert({ name: newChildNickname, birthdate: newChildBirthdate, type: newChildType, parent_id: user.id })
          .select()
          .single();

        if (error) {
          toast.error("아이 프로필 추가 실패: " + error.message);
        } else {
          toast.success("아이 프로필이 추가되었습니다.");
          setNewChildNickname("");
          setNewChildBirthdate("");
          setIsAddingChild(false);
          await refreshChildren();
          if (data) {
            const age = new Date().getFullYear() - new Date(data.birthdate).getFullYear();
            trackEvent("child_profile_create", {
              child_age_group: mapChildAgeGroup({ age, type: newChildType }),
              topic_count: 0,
              source: "mypage",
            });
            setActiveChild({ ...data, age });
          }
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
      toast.error("오류가 발생했습니다: " + errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChildDelete = async (childId: string) => {
    setDeleteTargetId(null);
    setIsLoading(true);
    try {
      const { error } = await supabase.from("children").delete().eq("id", childId);
      if (error) {
        toast.error("아이 프로필 삭제 실패: " + error.message);
      } else {
        toast.success("아이 프로필이 삭제되었습니다.");
        await refreshChildren();
        if (activeChild?.id === childId) setActiveChild(null);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "오류";
      toast.error("삭제 중 오류가 발생했습니다: " + errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // 생년월일 선택 시 연령 구분 자동 지정
  const handleBirthdateChange = (dateStr: string) => {
    setNewChildBirthdate(dateStr);
    if (!dateStr) return;
    const age = new Date().getFullYear() - new Date(dateStr).getFullYear();
    if (age <= 4) setNewChildType("영아");
    else if (age <= 7) setNewChildType("유아");
    else if (age <= 10) setNewChildType("초등저학년");
    else setNewChildType("초등고학년");
  };

  return (
    <View className="rounded-[32px] border border-gray-100 bg-white p-6" style={cardShadow}>
      <View className="mb-6 flex-row items-center gap-3">
        <View className="rounded-xl bg-green-100 p-2.5">
          <Plus size={20} color="#16A34A" />
        </View>
        <Text className="text-lg font-bold text-gray-900">아이 프로필</Text>
      </View>

      {/* 아이 목록 */}
      <View className="mb-4 gap-3">
        {children.map((child) => {
          const selected = activeChild?.id === child.id;
          return (
            <Pressable
              key={child.id}
              onPress={() => setActiveChild(child)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`w-full flex-row items-center justify-between rounded-2xl p-4 ${selected ? "border-2 border-green-100 bg-green-50" : "border border-transparent bg-gray-50"}`}
            >
              <View className="flex-1 flex-row items-center gap-3">
                <View className={`h-10 w-10 items-center justify-center rounded-full ${selected ? "bg-green-500" : "bg-white"}`} style={{ shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 }}>
                  <Text className={`font-black ${selected ? "text-white" : "text-green-600"}`}>{child.name[0]}</Text>
                </View>
                <View className="flex-1">
                  <Text className={`text-sm font-bold ${selected ? "text-green-900" : "text-gray-900"}`}>{child.name}</Text>
                  <Text className="text-xs text-gray-400">
                    {child.age}세 · {child.type}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-1">
                {selected ? (
                  <View className="mr-1 rounded-lg bg-white px-2 py-1">
                    <Text className="text-xs font-bold text-green-600">선택됨</Text>
                  </View>
                ) : null}
                <Pressable
                  onPress={() => {
                    setEditingChild(child);
                    setNewChildNickname(child.name);
                    setNewChildBirthdate(child.birthdate);
                    setNewChildType(child.type);
                    setIsAddingChild(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${child.name} 수정`}
                  className="h-11 w-9 items-center justify-center rounded-lg active:bg-white"
                >
                  <Edit2 size={14} color="#9CA3AF" />
                </Pressable>
                <Pressable
                  onPress={() => setDeleteTargetId(child.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${child.name} 삭제`}
                  className="h-11 w-9 items-center justify-center rounded-lg active:bg-white"
                >
                  <Trash2 size={14} color="#9CA3AF" />
                </Pressable>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* 추가 버튼 / 입력 폼 */}
      {!isAddingChild ? (
        <Pressable
          onPress={() => {
            resetForm();
            setIsAddingChild(true);
          }}
          accessibilityRole="button"
          className="w-full items-center rounded-xl border border-dashed border-gray-200 py-3 active:border-green-300"
        >
          <Text className="text-sm font-bold text-gray-400">+ 아이 프로필 추가하기</Text>
        </Pressable>
      ) : (
        <View className="rounded-2xl bg-gray-50 p-5">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-sm font-bold text-gray-900">{editingChild ? "프로필 수정" : "새 프로필 입력"}</Text>
            <Pressable onPress={resetForm} accessibilityRole="button" accessibilityLabel="닫기" className="-mr-3 h-11 w-11 items-center justify-center">
              <X size={16} color="#9CA3AF" />
            </Pressable>
          </View>
          <View className="gap-4">
            <View>
              <Text className="mb-1 ml-1 text-xs font-bold text-gray-500">아이 이름 (닉네임)</Text>
              <TextInput
                nativeID="childNickname"
                placeholder="이름 (닉네임)"
                placeholderTextColor="#9CA3AF"
                value={newChildNickname}
                onChangeText={setNewChildNickname}
                editable={!isLoading}
                className={`w-full rounded-xl border border-gray-200 bg-white p-3 text-sm font-bold text-gray-900 ${isLoading ? "opacity-50" : ""}`}
              />
            </View>
            <View>
              <Text className="mb-1 ml-1 text-xs font-bold text-gray-500">자녀 출생일 (연 / 월 / 일)</Text>
              <KoreanDatePicker id="childBirthdate" name="childBirthdate" value={newChildBirthdate} onChange={handleBirthdateChange} disabled={isLoading} />
            </View>
            <View>
              <Text className="mb-1 ml-1 text-xs font-bold text-gray-500">연령 구분</Text>
              <SelectField value={newChildType} options={TYPE_OPTIONS} onChange={setNewChildType} title="연령 구분" disabled={isLoading} />
            </View>
            <Pressable
              onPress={handleChildProfileSubmit}
              disabled={isLoading}
              accessibilityRole="button"
              className={`w-full items-center justify-center rounded-xl bg-green-600 py-3 active:bg-green-700 ${isLoading ? "opacity-70" : ""}`}
              style={{ shadowColor: "#16A34A", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
            >
              {isLoading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text className="text-sm font-bold text-white">{editingChild ? "수정 완료" : "등록 완료"}</Text>}
            </Pressable>
          </View>
        </View>
      )}

      <ConfirmDialog
        open={deleteTargetId !== null}
        title="아이 프로필 삭제"
        description="정말 이 아이 프로필을 삭제하시겠습니까? 관련 데이터가 모두 삭제됩니다."
        confirmLabel="삭제"
        destructive
        onConfirm={() => deleteTargetId && handleChildDelete(deleteTargetId)}
        onCancel={() => setDeleteTargetId(null)}
      />
    </View>
  );
}
