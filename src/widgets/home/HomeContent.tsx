import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Image, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Bell, ChevronLeft, Plus, Search, SlidersHorizontal, X } from "lucide-react-native";
import type { Book, Child } from "@shared/types";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import RecommendationSection from "@features/books/RecommendationSection";
import Yes24Attribution from "@features/books/Yes24Attribution";
import { getChildRecommendationParams } from "@features/books/recommendationEngine";
import { getInterestTopic, parseInterestIds } from "@features/books/interestTopics";
import { fetchInterestPicks, type InterestPick } from "@features/books/interestPicks";
import ChildOnboardingModal from "@features/children/ChildOnboardingModal";
import InterestSheet from "@features/children/InterestSheet";
import InterestPromptCard from "@features/children/InterestPromptCard";
import { supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import { toBook, type BookApiItem } from "@shared/lib/book-mapper";
import { storage } from "@shared/lib/storage";
import MainPopup from "@shared/ui/MainPopup";
import LibrarianTooltip from "@shared/ui/LibrarianTooltip";
import { useToast } from "@shared/ui/Toast";
import HomeBookRow, { SortPills } from "./HomeBookRow";
import ReadingChallengeModal from "./ReadingChallengeModal";
import { READING_KING_DAYS, useReadingChallenge } from "./useReadingChallenge";

// AuthContext 와 같은 활성 자녀 저장 키
const ACTIVE_CHILD_KEY = "active_child_id";

const SECTION_TO_MENU: Record<string, string> = {
  custom: "아이 맞춤 추천 도서",
  librarian: "사서 추천",
  age: "연령별 추천 도서",
  awards: "수상 도서작",
};

const firstParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const recommendationsFetch = (body: Record<string, unknown>) =>
  safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
    },
    body: JSON.stringify(body),
  });

/** 홈 화면(웹 HomeContent 모바일 뷰 이식). `?section=` 더보기 목록, `?onboarding=child` 자녀 등록 */
export default function HomeContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ section?: string | string[]; onboarding?: string | string[] }>();
  const sectionParam = firstParam(params.section);
  const onboardingParam = firstParam(params.onboarding);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [activeSubMenu, setActiveSubMenu] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const [activeChild, setActiveChild] = useState<Child | null>(null);
  const { user, children, userProfile, isOnboardingModalOpen, closeOnboardingModal, openOnboardingModal } = useAuth();
  const { openLoginModal } = useLoginModal();

  const isChildOnboardingOpen = isOnboardingModalOpen || onboardingParam === "child";

  // 아이 맞춤 추천
  const [customBooks, setCustomBooks] = useState<Book[]>([]);
  const [customLoading, setCustomLoading] = useState(false);
  const [customSort, setCustomSort] = useState<"latest" | "popular">("popular");

  // 관심사 기반 추천 (관심사가 설정된 자녀 전용)
  const [interestSheetOpen, setInterestSheetOpen] = useState(false);
  const [interestPicks, setInterestPicks] = useState<InterestPick[]>([]);
  const [interestTab, setInterestTab] = useState("");
  const [promptDismissed, setPromptDismissed] = useState(false);

  const [librarianBooks, setLibrarianBooks] = useState<Book[]>([]);
  const [awardBooks, setAwardBooks] = useState<Book[]>([]);
  const [librarianLoading, setLibrarianLoading] = useState(false);
  const [awardLoading, setAwardLoading] = useState(false);
  const [librarianSort, setLibrarianSort] = useState<"latest" | "popular">("popular");
  const [awardSort, setAwardSort] = useState<"latest" | "popular">("popular");

  const challenge = useReadingChallenge(user, activeChild);
  const { consecutiveDays, hasReadBooks } = challenge;

  // ?section= 파라미터와 상세 목록 동기화
  useEffect(() => {
    if (sectionParam && SECTION_TO_MENU[sectionParam]) {
      setActiveSubMenu(SECTION_TO_MENU[sectionParam]);
    } else if (!sectionParam) {
      setActiveSubMenu("");
    }
  }, [sectionParam]);

  const handleOpenSection = (menuName: string, sectionKey: string) => {
    setActiveSubMenu(menuName);
    router.setParams({ section: sectionKey });
  };

  const handleCloseSection = () => {
    setActiveSubMenu("");
    router.setParams({ section: undefined });
  };

  // 안드로이드 뒤로가기: 상세 목록이면 홈 목록으로
  useEffect(() => {
    if (!activeSubMenu) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleCloseSection();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubMenu]);

  useEffect(() => {
    if (children.length > 0) {
      const savedChildId = storage.getItemSync(ACTIVE_CHILD_KEY);
      const matched = savedChildId ? children.find((c) => String(c.id) === savedChildId) : null;

      if (matched) {
        if (matched !== activeChild) setActiveChild(matched);
      } else if (!activeChild || !children.some((c) => c.id === activeChild.id)) {
        setActiveChild(children[0]);
        storage.setItem(ACTIVE_CHILD_KEY, String(children[0].id));
      }
    } else if (activeChild) {
      setActiveChild(null);
    }
  }, [children, activeChild]);

  const interestIds = useMemo(() => parseInterestIds(activeChild?.preferred_topics), [activeChild?.preferred_topics]);
  const interestKey = interestIds.join(",");
  const activeInterestTab = interestIds.includes(interestTab) ? interestTab : (interestIds[0] ?? "");
  const promptStorageKey = activeChild ? `bookok_interest_prompt_dismissed_${activeChild.id}` : "";

  useEffect(() => {
    setPromptDismissed(!!promptStorageKey && storage.getItemSync(promptStorageKey) === "1");
  }, [promptStorageKey]);

  const dismissInterestPrompt = () => {
    setPromptDismissed(true);
    if (promptStorageKey) storage.setItem(promptStorageKey, "1");
  };

  const handleSelectChild = (child: Child) => {
    setActiveChild(child);
    storage.setItem(ACTIVE_CHILD_KEY, String(child.id));
    toast.success(`${child.name}의 프로필로 전환되었습니다.`);
  };

  // 아이 맞춤 추천 (관심사가 없을 때)
  useEffect(() => {
    if (interestKey) return; // 관심사가 있으면 아래 interest 추천이 대신 노출됨
    const fetchCustomPicks = async () => {
      setCustomLoading(true);
      try {
        const config = getChildRecommendationParams(activeChild, customSort);
        const response = await recommendationsFetch({
          query: config.query,
          categoryId: config.categoryId,
          sort: config.sort,
          apiType: config.apiType,
        });
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data) {
          const items: BookApiItem[] = data.item?.slice(0, 8) || [];
          setCustomBooks(items.map(toBook));
        }
      } catch (e) {
        console.error("Custom books fetch error:", e);
      } finally {
        setCustomLoading(false);
      }
    };
    fetchCustomPicks();
  }, [activeChild, customSort, interestKey]);

  // 관심사 기반 추천: 관심사/연령이 바뀔 때만 1회 호출하고, 탭 전환은 클라이언트에서 필터링
  useEffect(() => {
    if (!interestKey) {
      setInterestPicks([]);
      return;
    }
    let cancelled = false;
    setCustomLoading(true);
    fetchInterestPicks(interestKey.split(","), activeChild?.age ?? 6)
      .then((picks) => {
        if (!cancelled) setInterestPicks(picks);
      })
      .catch((e) => console.error("Interest picks fetch error:", e))
      .finally(() => {
        if (!cancelled) setCustomLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [interestKey, activeChild?.age, activeChild?.type]);

  const customDisplayBooks = useMemo(
    () => (interestKey ? interestPicks.filter((p) => p.interestId === activeInterestTab).slice(0, 8).map((p) => p.book) : customBooks),
    [interestKey, interestPicks, activeInterestTab, customBooks],
  );

  // 사서 추천
  useEffect(() => {
    const fetchLibrarianPicks = async () => {
      setLibrarianLoading(true);
      try {
        const response = await recommendationsFetch({ apiType: "ItemList", queryType: "ItemEditorChoice", categoryId: "1108" });
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data) {
          const items: BookApiItem[] = data.item || [];
          // 인기순/최신순은 클라이언트에서 정렬
          const sortedItems = [...items].sort((a, b) => {
            if (librarianSort === "popular") {
              return (b.salesPoint || 0) - (a.salesPoint || 0);
            }
            const dateA = a.pubDate ? new Date(a.pubDate).getTime() : 0;
            const dateB = b.pubDate ? new Date(b.pubDate).getTime() : 0;
            return dateB - dateA;
          });
          setLibrarianBooks(sortedItems.slice(0, 8).map(toBook));
        }
      } catch (e) {
        console.error("Librarian books error:", e);
      } finally {
        setLibrarianLoading(false);
      }
    };
    fetchLibrarianPicks();
  }, [librarianSort]);

  // 수상작
  useEffect(() => {
    const fetchAwardPicks = async () => {
      setAwardLoading(true);
      try {
        const sortType = awardSort === "popular" ? "SalesPoint" : "PublishTime";
        const response = await recommendationsFetch({ query: "문학상", apiType: "ItemSearch", sort: sortType, categoryId: "1108" });
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data) {
          const items: BookApiItem[] = data.item?.slice(0, 8) || [];
          setAwardBooks(items.map(toBook));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setAwardLoading(false);
      }
    };
    fetchAwardPicks();
  }, [awardSort]);

  const submitSearch = () => {
    if (!searchQuery.trim()) return;
    router.push({ pathname: "/search", params: { q: searchQuery } });
    setIsMobileSearchOpen(false);
  };

  const parentName = userProfile?.nickname || (user?.user_metadata?.name as string | undefined) || "학부모";

  const onChallengePress = () => {
    if (!user) openLoginModal();
    else if (children.length === 0) router.push("/mypage");
    else challenge.openChallengeModal();
  };

  const customRecParams = getChildRecommendationParams(activeChild, "popular");

  return (
    <View className="flex-1 bg-[#F8F9FA]">
      {activeSubMenu !== "" ? (
        // 더보기 상세 목록
        <View className="flex-1 bg-surface">
          <View className="bg-white border-b border-gray-100 px-4 pb-3 flex-row items-center gap-3" style={{ paddingTop: 12 + insets.top }}>
            <Pressable onPress={handleCloseSection} accessibilityRole="button" accessibilityLabel="뒤로 가기" className="h-11 w-11 -ml-2 items-center justify-center rounded-full active:bg-gray-100">
              <ChevronLeft size={22} color="#374151" />
            </Pressable>
            <Text className="text-[17px] font-black tracking-tight text-gray-900">{activeSubMenu}</Text>
          </View>

          <ScrollView className="flex-1" contentContainerClassName="p-4 pb-24" showsVerticalScrollIndicator={false}>
            {activeSubMenu === "아이 맞춤 추천 도서" ? (
              <RecommendationSection
                title="아이 맞춤 추천 도서"
                subtitle={activeChild ? `${activeChild.name}의 연령과 선호 주제를 바탕으로 구성한 추천 도서` : "우리 아이를 위한 맞춤 추천 도서"}
                query={customRecParams.query}
                categoryId={customRecParams.categoryId}
              />
            ) : null}
            {activeSubMenu === "사서 추천" ? <RecommendationSection title="사서 추천" subtitle="전국 도서관 사서들이 엄선한 올해의 필독서" query="사서추천" categoryId="1108" /> : null}
            {activeSubMenu === "연령별 추천 도서" ? (
              <RecommendationSection title="연령별 매칭 도서" subtitle="우리 아이 발달 단계에 맞춘 연령별 추천 도서" query="베스트셀러" categoryId="1108" />
            ) : null}
            {activeSubMenu === "수상 도서작" ? <RecommendationSection title="수상 도서작" subtitle="문학상 수상으로 작품성을 인정받은 수작" query="수상작" categoryId="1108" /> : null}
          </ScrollView>
        </View>
      ) : (
        <>
          {/* 상단 헤더 */}
          <View className="bg-white border-b border-gray-100 z-40">
            <View className="px-4 pb-3.5 flex-row items-center justify-between" style={{ paddingTop: 14 + insets.top }}>
              <Pressable
                onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
                accessibilityRole="button"
                accessibilityLabel="맨 위로"
                className="flex-row items-center gap-2 min-h-11"
              >
                <View className="w-8 h-8 bg-white border border-gray-100 rounded-xl p-1.5 items-center justify-center shadow-sm">
                  <Image source={require("../../../assets/images/logo_transparent_v2.png")} style={{ width: 20, height: 20 }} resizeMode="contain" accessibilityLabel="Book,ok Logo" />
                </View>
                <Text className="text-[17px] font-extrabold tracking-tight text-[#101828]">Book,ok Kids</Text>
              </Pressable>

              <View className="flex-row items-center gap-3">
                <Pressable
                  onPress={() => setIsMobileSearchOpen((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={isMobileSearchOpen ? "검색 닫기" : "검색 열기"}
                  hitSlop={10}
                  className="p-1 active:scale-95"
                >
                  {isMobileSearchOpen ? <X size={20} color="#374151" /> : <Search size={20} color="#374151" />}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="알림" hitSlop={10} className="p-1 active:scale-95">
                  <Bell size={20} color="#374151" />
                </Pressable>
                {user && activeChild ? (
                  <Pressable
                    onPress={() => setInterestSheetOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`관심사 설정${interestIds.length > 0 ? ` (${interestIds.length}개)` : ""}`}
                    hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                    className="relative flex-row items-center gap-0.5 h-6 px-2 rounded-full border border-[#01C950] bg-[#EEFFF5] active:scale-95"
                  >
                    <SlidersHorizontal size={12} color="#01C950" />
                    <Text className="text-[#01C950] text-[12px] font-bold">관심사</Text>
                    {interestIds.length > 0 ? (
                      <View className="absolute -top-2 -right-1.5 h-4 w-4 items-center justify-center rounded-full bg-red-500">
                        <Text className="text-[10px] font-bold text-white">{interestIds.length}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                ) : null}
                {user ? (
                  <Pressable
                    onPress={() => router.push("/mypage")}
                    accessibilityRole="button"
                    accessibilityLabel="프로필"
                    hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                    className="rounded-full px-3 py-1 active:scale-95"
                    style={{ backgroundColor: "rgba(22,163,74,0.1)", borderWidth: 1, borderColor: "rgba(22,163,74,0.2)" }}
                  >
                    <Text className="text-cta text-[11px] font-black tracking-tight">프로필</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={openLoginModal} accessibilityRole="button" accessibilityLabel="로그인" hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }} className="bg-black rounded-full px-3 py-1 active:scale-95">
                    <Text className="text-white text-[11px] font-black tracking-tight">로그인</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* 검색 입력 */}
            {isMobileSearchOpen ? (
              <View className="p-4 bg-white border-t border-gray-100">
                <View className="justify-center">
                  <View className="absolute left-4 z-10">
                    <Search size={20} color="#9CA3AF" />
                  </View>
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={submitSearch}
                    returnKeyType="search"
                    placeholder="도서 검색..."
                    placeholderTextColor="#9CA3AF"
                    accessibilityLabel="도서 검색"
                    autoFocus
                    className="w-full bg-gray-50 rounded-xl py-2.5 pl-12 pr-4 font-medium text-sm text-gray-900"
                  />
                </View>
              </View>
            ) : null}
          </View>

          <ScrollView ref={scrollRef} className="flex-1" contentContainerClassName="pb-24" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* 인사 & 자녀 전환 */}
            <View className="p-5 bg-white border-b border-gray-50">
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="text-xs font-bold text-gray-400">{user ? `안녕하세요 ${parentName}님!` : "안녕하세요! 반가워요."}</Text>
                {user && children.length > 0 ? (
                  <View className="bg-green-50 border border-green-100 px-2.5 py-0.5 rounded-full">
                    <Text className="text-[10px] font-black text-cta">자녀 {children.length}명</Text>
                  </View>
                ) : null}
              </View>

              {activeChild ? (
                <Text className="text-xl font-black leading-tight text-gray-900 tracking-tight">
                  {activeChild.name}를 위한 오늘의 책,{"\n"}함께 골라볼까요?
                </Text>
              ) : (
                <Pressable
                  onPress={() => (user ? openOnboardingModal() : openLoginModal())}
                  accessibilityRole="button"
                  className="bg-[#E8F5E9] p-4 rounded-[20px] border mt-1 active:opacity-80"
                  style={{ borderColor: "rgba(22,163,74,0.1)" }}
                >
                  <Text className="text-xs font-black leading-tight text-cta tracking-tight">
                    {user ? `✨ ${parentName} 부모님, 자녀 프로필을 등록하고 맞춤 추천을 시작해보세요! 🚀` : "✨ 로그인하고 자녀를 등록하여 맞춤 독서 관리를 시작해 보세요!"}
                  </Text>
                </Pressable>
              )}

              {/* 자녀 빠른 전환 */}
              {user && children.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3.5" contentContainerClassName="items-center gap-2 py-1">
                  {children.map((child) => {
                    const isSelected = activeChild?.id === child.id;
                    return (
                      <Pressable
                        key={child.id}
                        onPress={() => handleSelectChild(child)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-full active:scale-95 ${isSelected ? "bg-cta" : "bg-gray-100"}`}
                      >
                        <View className={`w-4 h-4 rounded-full items-center justify-center ${isSelected ? "bg-white" : "bg-gray-200"}`}>
                          <Text className={`text-[9px] font-black ${isSelected ? "text-cta" : "text-gray-700"}`}>{child.name.charAt(0)}</Text>
                        </View>
                        <Text className={`text-xs font-black ${isSelected ? "text-white" : "text-gray-700"}`}>{child.name}</Text>
                        <Text className={`text-[10px] font-bold ${isSelected ? "text-green-100" : "text-gray-400"}`}>({child.age}세)</Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() => openOnboardingModal()}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-full bg-gray-50 border border-dashed border-gray-300 active:scale-95"
                  >
                    <Plus size={12} color="#6B7280" />
                    <Text className="text-[11px] font-bold text-gray-500">자녀 추가</Text>
                  </Pressable>
                </ScrollView>
              ) : null}
            </View>

            {user && activeChild && interestIds.length === 0 && !promptDismissed ? (
              <InterestPromptCard childName={activeChild.name} onStart={() => setInterestSheetOpen(true)} onLater={dismissInterestPrompt} />
            ) : null}

            {/* 독서 챌린지 배너 */}
            <View className="px-5 py-2">
              <Pressable onPress={onChallengePress} accessibilityRole="button" className="w-full bg-[#E1F2FF] rounded-[10px] pl-[22px] overflow-hidden flex-row items-center h-[88px] active:scale-[0.99]">
                <View className="gap-[5px] z-10 w-[142px]">
                  <Text className="text-[10px] font-semibold text-[#17A1FF]">이번 주 독서 챌린지</Text>
                  <Text className="text-base font-bold text-[#2A2A2A]">
                    {!user
                      ? "독서 챌린지 도전하기 🔥"
                      : children.length === 0
                        ? "독서 챌린지 준비 완료! 🎁"
                        : !hasReadBooks
                          ? "첫 책 읽기 도전! 📖"
                          : `${consecutiveDays}일 연속 책 읽기 🔥`}
                  </Text>
                  <Text className="text-[11px] font-medium text-[#6B6B66]">
                    {!user
                      ? "로그인하고 아이와 함께 매일 책 읽기 챌린지를 시작해보세요!"
                      : children.length === 0
                        ? "아이 프로필을 등록하면 연령별 맞춤 챌린지 혜택을 드려요."
                        : !hasReadBooks
                          ? "오늘 읽은 책을 서재에 등록하고 챌린지 불꽃을 피워보세요!"
                          : consecutiveDays >= READING_KING_DAYS
                            ? "🎉 챌린지 성공! '독서왕' 뱃지 획득 완료!"
                            : `${READING_KING_DAYS - consecutiveDays}일만 더 하면 '독서왕' 뱃지 획득!`}
                  </Text>
                </View>

                <View
                  className="absolute right-[29px] top-[10px] w-[122px] rounded-[6px] bg-white p-[4px]"
                  style={{ shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}
                >
                  <View className="h-[85px] overflow-hidden rounded-[4px]">
                    <LinearGradient colors={["#DCFCE7", "#EFF6FF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
                    <ExpoImage source={require("../../../assets/images/hero_child_reading_3d.png")} accessibilityLabel="Child reading 3D" contentFit="cover" style={{ width: "100%", height: "100%" }} />
                  </View>
                </View>
              </Pressable>
              {/* 캐러셀 인디케이터 */}
              <View className="flex-row justify-center items-center gap-1.5 mt-2" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <View className="w-1.5 h-1.5 rounded-full bg-cta" />
              </View>
            </View>

            {/* 1. 아이 맞춤 추천 */}
            <View className="py-4 gap-3.5">
              <View className="flex-row justify-between items-center px-5">
                <View className="flex-1">
                  <Text className="font-black text-base text-gray-900 tracking-tight">{activeChild ? `${activeChild.name}를 위한 맞춤 추천` : "우리 아이 맞춤 추천도서"}</Text>
                  {interestKey ? <Text className="mt-1 text-xs font-medium text-gray-500">관심사를 바탕으로 추천했어요</Text> : null}
                </View>
                <Pressable onPress={() => handleOpenSection("아이 맞춤 추천 도서", "custom")} accessibilityRole="button" hitSlop={12}>
                  <Text className="text-xs font-bold text-gray-400">더보기 &gt;</Text>
                </Pressable>
              </View>

              {interestKey ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1 px-5">
                  {interestIds.map((id) => {
                    const topic = getInterestTopic(id);
                    if (!topic) return null;
                    const isActive = id === activeInterestTab;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => setInterestTab(id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        hitSlop={{ top: 10, bottom: 10 }}
                        className={`flex-row items-center gap-0.5 h-[25px] px-2.5 rounded-full border ${isActive ? "bg-black border-black" : "bg-white border-[#F0F0F0]"}`}
                      >
                        <topic.Icon size={12} color={isActive ? "#FFFFFF" : "#9CA3AF"} />
                        <Text className={`text-[11px] ${isActive ? "text-white font-bold" : "text-gray-400 font-semibold"}`}>{topic.label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : (
                <SortPills value={customSort} onChange={setCustomSort} />
              )}

              <HomeBookRow books={customDisplayBooks} loading={customLoading} source="home_custom" borderClassName="border-green-100/40" />
            </View>

            {/* 2. 사서 추천 */}
            <View className="py-2 gap-3.5">
              <View className="flex-row justify-between items-center px-5">
                <Text className="font-black text-base text-gray-900 tracking-tight">사서가 추천하는 책</Text>
                <Pressable onPress={() => handleOpenSection("사서 추천", "librarian")} accessibilityRole="button" hitSlop={12}>
                  <Text className="text-xs font-bold text-gray-400">더보기 &gt;</Text>
                </Pressable>
              </View>
              <SortPills value={librarianSort} onChange={setLibrarianSort} />
              <HomeBookRow books={librarianBooks} loading={librarianLoading} source="home_librarian" />
            </View>

            {/* 3. 수상작 */}
            <View className="py-2 gap-3.5">
              <View className="flex-row justify-between items-center px-5">
                <Text className="font-black text-base text-gray-900 tracking-tight">수상작 도서</Text>
                <Pressable onPress={() => handleOpenSection("수상 도서작", "awards")} accessibilityRole="button" hitSlop={12}>
                  <Text className="text-xs font-bold text-gray-400">더보기 &gt;</Text>
                </Pressable>
              </View>
              <SortPills value={awardSort} onChange={setAwardSort} />
              <HomeBookRow books={awardBooks} loading={awardLoading} source="home_award" />
            </View>
            <Yes24Attribution className="pb-6" />
          </ScrollView>
        </>
      )}

      {/* 하단 탭바 AI 사서 버튼 위 안내 말풍선 (홈 전용) */}
      <LibrarianTooltip />

      <ReadingChallengeModal challenge={challenge} activeChild={activeChild} user={user} userProfile={userProfile} />

      {activeChild ? <InterestSheet open={interestSheetOpen} onClose={() => setInterestSheetOpen(false)} child={activeChild} /> : null}
      <ChildOnboardingModal
        isOpen={isChildOnboardingOpen}
        onClose={() => {
          closeOnboardingModal();
          if (onboardingParam) router.setParams({ onboarding: undefined });
        }}
        onSuccess={(newChild: Child) => {
          setActiveChild(newChild);
          storage.setItem(ACTIVE_CHILD_KEY, String(newChild.id));
          if (onboardingParam) router.setParams({ onboarding: undefined });
        }}
      />

      <MainPopup />
    </View>
  );
}
