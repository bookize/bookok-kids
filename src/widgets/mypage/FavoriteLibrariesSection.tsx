import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MapPin, X } from "lucide-react-native";
import { haptic } from "@shared/lib/native";
import { trackEvent } from "@shared/lib/analytics";
import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import { useToast } from "@shared/ui/Toast";
import { SelectField } from "@shared/ui/KoreanDatePicker";
import { makeLibraryRegion, useLibraryRegion } from "@features/books/libraryRegion";
import { cardShadow } from "./styles";

const selectClass = "w-full p-3 bg-white border border-gray-200 rounded-xl";
const selectText = "text-sm font-bold text-gray-700";

/**
 * 우리 동네 도서관: 시/도·시/군/구를 고르면 도서 상세에서 그 동네의 소장 도서관(최대 5곳)과 대출 가능 여부를 보여 준다.
 * 동네는 기기에 저장한다(bookok-api 에 관심 도서관 저장 API 가 생기면 옮긴다).
 */
export default function FavoriteLibrariesSection() {
  const toast = useToast();
  const [region, setRegion] = useLibraryRegion();
  const [isEditing, setIsEditing] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState("");
  const [selectedSubRegion, setSelectedSubRegion] = useState("");

  const openForm = () => {
    setSelectedRegion(region?.regionCode ?? "");
    setSelectedSubRegion(region?.subRegionCode ?? "");
    setIsEditing(true);
  };

  const closeForm = () => {
    setIsEditing(false);
    setSelectedRegion("");
    setSelectedSubRegion("");
  };

  const handleSave = () => {
    const next = makeLibraryRegion(selectedRegion, selectedSubRegion);
    if (!next) {
      toast.error("시/도와 시/군/구를 모두 골라 주세요.");
      return;
    }
    haptic("light");
    setRegion(next);
    trackEvent("favorite_library_add", { library_count: 1, region_code: selectedRegion });
    toast.success(`우리 동네를 ${next.label}(으)로 설정했어요.`);
    closeForm();
  };

  const handleClear = () => {
    haptic("light");
    setRegion(null);
    toast.success("우리 동네 설정을 지웠어요.");
  };

  return (
    <View className="rounded-[32px] border border-gray-100 bg-white p-6" style={cardShadow}>
      <View className="mb-6 flex-row items-center gap-3">
        <View className="rounded-xl bg-green-100 p-2.5">
          <MapPin size={20} color="#16A34A" />
        </View>
        <Text className="text-lg font-bold text-gray-900">우리 동네 도서관</Text>
      </View>

      {region && !isEditing ? (
        <View className="mb-4 flex-row items-center justify-between rounded-2xl bg-gray-50 p-4">
          <Text numberOfLines={1} className="flex-1 text-sm font-bold text-gray-900">
            {region.label}
          </Text>
          <Pressable
            onPress={handleClear}
            accessibilityRole="button"
            accessibilityLabel={`${region.label} 설정 지우기`}
            className="h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-red-100"
          >
            <X size={18} color="#9CA3AF" />
          </Pressable>
        </View>
      ) : null}

      {!region && !isEditing ? (
        <Text className="mb-4 py-4 text-center text-sm leading-relaxed text-gray-400">{"우리 동네를 설정하면 책 상세에서\n가까운 도서관의 소장·대출 가능 여부를 볼 수 있어요."}</Text>
      ) : null}

      {!isEditing ? (
        <Pressable onPress={openForm} accessibilityRole="button" className="w-full items-center rounded-xl border border-dashed border-gray-200 py-3.5 active:border-green-300">
          <Text className="text-sm font-bold text-gray-400">{region ? "동네 바꾸기" : "+ 우리 동네 설정하기"}</Text>
        </Pressable>
      ) : (
        <View className="rounded-2xl bg-gray-50 p-5">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-sm font-bold text-gray-900">동네 선택</Text>
            <Pressable onPress={closeForm} accessibilityRole="button" accessibilityLabel="닫기" className="-mr-3 h-11 w-11 items-center justify-center rounded-lg active:bg-gray-200">
              <X size={16} color="#9CA3AF" />
            </Pressable>
          </View>
          <View className="gap-3">
            <SelectField
              value={selectedRegion}
              options={REGIONS.map((r) => ({ value: r.code, label: r.name }))}
              onChange={(v) => {
                setSelectedRegion(v);
                setSelectedSubRegion("");
              }}
              placeholder="시/도 선택"
              className={selectClass}
              textClassName={selectText}
            />
            {selectedRegion ? (
              <SelectField
                value={selectedSubRegion}
                options={(SUB_REGIONS[selectedRegion] ?? []).map((s) => ({ value: s.code, label: s.name }))}
                onChange={setSelectedSubRegion}
                placeholder="시/군/구 선택"
                className={selectClass}
                textClassName={selectText}
              />
            ) : null}
            <Pressable
              onPress={handleSave}
              disabled={!selectedRegion || !selectedSubRegion}
              accessibilityRole="button"
              className={`mt-2 min-h-11 items-center justify-center rounded-xl ${selectedRegion && selectedSubRegion ? "bg-green-600 active:bg-green-700" : "bg-gray-200"}`}
            >
              <Text className={`text-sm font-bold ${selectedRegion && selectedSubRegion ? "text-white" : "text-gray-400"}`}>저장</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
