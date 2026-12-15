import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Building, MapPin, X } from "lucide-react-native";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import { haptic } from "@shared/lib/native";
import { trackEvent } from "@shared/lib/analytics";
import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import { useToast } from "@shared/ui/Toast";
import { SelectField } from "@shared/ui/KoreanDatePicker";
import { useAuth } from "@features/auth/AuthContext";
import { cardShadow } from "./styles";

type FavLib = { libCode: string; libName: string };
type FoundLib = FavLib & { address: string };

const selectClass = "w-full p-3 bg-white border border-gray-200 rounded-xl";
const selectText = "text-sm font-bold text-gray-700";

/** 자주가는 도서관(최대 3곳) 등록·삭제 */
export default function FavoriteLibrariesSection() {
  const { user, userProfile, refreshProfile } = useAuth();
  const toast = useToast();

  const [isAddingLibrary, setIsAddingLibrary] = useState(false);
  const [favoriteLibs, setFavoriteLibs] = useState<FavLib[]>([]);
  const [selectedRegion, setSelectedRegion] = useState("");
  const [selectedSubRegion, setSelectedSubRegion] = useState("");
  const [foundLibraries, setFoundLibraries] = useState<FoundLib[]>([]);
  const [isSearchingLibraries, setIsSearchingLibraries] = useState(false);
  const [isSavingLibrary, setIsSavingLibrary] = useState(false);

  // 프로필의 즐겨찾기와 동기화
  useEffect(() => {
    setFavoriteLibs(Array.isArray(userProfile?.favorite_libraries) ? userProfile.favorite_libraries : []);
  }, [userProfile?.favorite_libraries]);

  // 시/군/구 선택 시 도서관 검색(Edge Function)
  useEffect(() => {
    let cancelled = false;
    const fetchLibraries = async () => {
      if (!selectedRegion || !selectedSubRegion) {
        setFoundLibraries([]);
        return;
      }
      setIsSearchingLibraries(true);
      try {
        const response = await safeFetch(`${supabaseUrl}/functions/v1/library`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
          body: JSON.stringify({ apiType: "search", region: selectedRegion, dtl_region: selectedSubRegion }),
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        if (!cancelled) setFoundLibraries(data.libraries || []);
      } catch (err) {
        console.error(err);
        if (!cancelled) toast.error("도서관 목록을 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsSearchingLibraries(false);
      }
    };
    fetchLibraries();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegion, selectedSubRegion]);

  const currentLibs = () => (favoriteLibs.length > 0 ? favoriteLibs : Array.isArray(userProfile?.favorite_libraries) ? userProfile.favorite_libraries : []);

  const closeForm = () => {
    setIsAddingLibrary(false);
    setSelectedRegion("");
    setSelectedSubRegion("");
    setFoundLibraries([]);
  };

  const handleAddLibrary = async (lib: FavLib) => {
    if (!user) {
      toast.error("로그인이 필요합니다.");
      return;
    }
    haptic("light");
    const libs = currentLibs();
    if (libs.length >= 3) {
      toast.error("자주가는 도서관은 최대 3곳까지만 등록할 수 있습니다.");
      return;
    }
    if (libs.some((l) => String(l.libCode) === String(lib.libCode))) {
      toast.error("이미 등록된 도서관입니다.");
      return;
    }

    setIsSavingLibrary(true);
    const updatedLibs = [...libs, { libCode: String(lib.libCode), libName: lib.libName }];
    setFavoriteLibs(updatedLibs); // 낙관적 반영
    try {
      const { error } = await supabase.from("profiles").update({ favorite_libraries: updatedLibs }).eq("id", user.id);
      if (error) throw error;
      trackEvent("favorite_library_add", { library_count: updatedLibs.length, region_code: selectedRegion || "unknown" });
      await refreshProfile();
      toast.success(`${lib.libName}이(가) 등록되었습니다.`);
      closeForm();
    } catch (err) {
      console.error("Supabase update error:", err);
      const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
      toast.error("도서관 등록 실패: " + errorMessage);
      if (userProfile?.favorite_libraries) setFavoriteLibs(userProfile.favorite_libraries);
    } finally {
      setIsSavingLibrary(false);
    }
  };

  const handleDeleteLibrary = async (libCode: string) => {
    if (!user) return;
    haptic("light");
    const updatedLibs = currentLibs().filter((l) => String(l.libCode) !== String(libCode));
    setFavoriteLibs(updatedLibs); // 낙관적 반영
    try {
      const { error } = await supabase.from("profiles").update({ favorite_libraries: updatedLibs }).eq("id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast.success("도서관이 삭제되었습니다.");
    } catch (err) {
      console.error("Supabase delete error:", err);
      const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
      toast.error("도서관 삭제 실패: " + errorMessage);
      if (userProfile?.favorite_libraries) setFavoriteLibs(userProfile.favorite_libraries);
    }
  };

  return (
    <View className="rounded-[32px] border border-gray-100 bg-white p-6" style={cardShadow}>
      <View className="mb-6 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <View className="rounded-xl bg-green-100 p-2.5">
            <MapPin size={20} color="#16A34A" />
          </View>
          <Text className="text-lg font-bold text-gray-900">자주가는 도서관</Text>
        </View>
        <Text className="text-xs font-bold text-gray-400">{favoriteLibs.length} / 3</Text>
      </View>

      {/* 등록된 도서관 */}
      <View className="mb-4 gap-3">
        {favoriteLibs.map((lib) => (
          <View key={lib.libCode} className="flex-row items-center justify-between rounded-2xl border border-transparent bg-gray-50 p-4">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white">
                <Building size={18} color="#16A34A" />
              </View>
              <Text numberOfLines={1} className="flex-1 text-sm font-bold text-gray-900">
                {lib.libName}
              </Text>
            </View>
            <Pressable
              onPress={() => handleDeleteLibrary(lib.libCode)}
              accessibilityRole="button"
              accessibilityLabel={`${lib.libName} 삭제`}
              className="h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-red-100"
            >
              <X size={18} color="#9CA3AF" />
            </Pressable>
          </View>
        ))}

        {favoriteLibs.length === 0 && !isAddingLibrary ? (
          <Text className="py-6 text-center text-sm leading-relaxed text-gray-400">{"자주가는 도서관을 등록하고\n도서 소장 및 대출 가능 여부를 확인해 보세요."}</Text>
        ) : null}
      </View>

      {/* 추가 버튼 / 검색 폼 */}
      {!isAddingLibrary ? (
        favoriteLibs.length < 3 ? (
          <Pressable onPress={() => setIsAddingLibrary(true)} accessibilityRole="button" className="w-full items-center rounded-xl border border-dashed border-gray-200 py-3.5 active:border-green-300">
            <Text className="text-sm font-bold text-gray-400">+ 자주가는 도서관 추가하기</Text>
          </Pressable>
        ) : null
      ) : (
        <View className="rounded-2xl bg-gray-50 p-5">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-sm font-bold text-gray-900">도서관 검색 및 추가</Text>
            <Pressable onPress={closeForm} accessibilityRole="button" accessibilityLabel="닫기" className="-mr-3 h-11 w-11 items-center justify-center rounded-lg active:bg-gray-200">
              <X size={16} color="#9CA3AF" />
            </Pressable>
          </View>
          <View className="gap-3">
            {/* 시/도 */}
            <SelectField
              value={selectedRegion}
              options={REGIONS.map((r) => ({ value: r.code, label: r.name }))}
              onChange={(v) => {
                setSelectedRegion(v);
                setSelectedSubRegion("");
                setFoundLibraries([]);
              }}
              placeholder="시/도 선택"
              className={selectClass}
              textClassName={selectText}
            />

            {/* 시/군/구 */}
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

            {/* 검색 결과 */}
            {selectedSubRegion ? (
              <View className="mt-4 border-t border-gray-200/50 pt-3">
                <Text className="mb-2 text-xs font-bold text-gray-400">검색 결과</Text>
                {isSearchingLibraries ? (
                  <View className="items-center py-6">
                    <ActivityIndicator color="#16A34A" />
                  </View>
                ) : foundLibraries.length > 0 ? (
                  <ScrollView style={{ maxHeight: 192 }} nestedScrollEnabled contentContainerClassName="gap-2">
                    {foundLibraries.map((lib) => {
                      const isAlreadyAdded = favoriteLibs.some((l) => String(l.libCode) === String(lib.libCode));
                      const disabled = isAlreadyAdded || isSavingLibrary;
                      return (
                        <View key={lib.libCode} className="flex-row items-center justify-between rounded-xl border border-gray-100 bg-white p-3">
                          <View className="min-w-0 flex-1 pr-2">
                            <Text numberOfLines={1} className="text-xs font-bold text-gray-900">
                              {lib.libName}
                            </Text>
                            <Text numberOfLines={1} className="mt-0.5 text-[10px] text-gray-400">
                              {lib.address}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => handleAddLibrary(lib)}
                            disabled={disabled}
                            accessibilityRole="button"
                            accessibilityLabel={`${lib.libName} ${isAlreadyAdded ? "등록됨" : "추가"}`}
                            className={`min-h-9 shrink-0 justify-center rounded-lg px-3 py-1.5 ${isAlreadyAdded ? "bg-gray-100" : "bg-green-600 active:scale-95 active:bg-green-700"} ${!isAlreadyAdded && isSavingLibrary ? "opacity-50" : ""}`}
                          >
                            <Text className={`text-[10px] font-bold ${isAlreadyAdded ? "text-gray-400" : "text-white"}`}>{isAlreadyAdded ? "등록됨" : "추가"}</Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <Text className="py-4 text-center text-xs text-gray-400">해당 지역에 검색된 도서관이 없습니다.</Text>
                )}
              </View>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}
