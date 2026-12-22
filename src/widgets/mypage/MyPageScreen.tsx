import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { BarChart2, BookOpen, Bookmark, Check, ChevronRight, Edit2, User, X } from "lucide-react-native";
import { supabase } from "@shared/lib/supabase";
import { authFetch } from "@shared/lib/api";
import { hasAppleProvider, isRecentFirebaseAuth } from "@shared/lib/firebase";
import { haptic } from "@shared/lib/native";
import type { BookScrap, Child, ReadBook } from "@shared/types";
import Screen from "@shared/ui/Screen";
import Skeleton from "@shared/ui/Skeleton";
import { useToast } from "@shared/ui/Toast";
import { useAuth } from "@features/auth/AuthContext";
import { reauthenticateForWithdrawal } from "@features/auth/oauth";
import { useLoginModal } from "@features/auth/LoginModalContext";
import AppHeader from "@widgets/layout/AppHeader";
import ChildProfilesSection from "./ChildProfilesSection";
import FavoriteLibrariesSection from "./FavoriteLibrariesSection";
import ParentalControlsSection from "./ParentalControlsSection";
import ReadBooksSheet from "./ReadBooksSheet";
import ScrapBooksModal from "./ScrapBooksModal";
import DeleteAccountModal from "./DeleteAccountModal";
import { cardShadow } from "./styles";

/** MY 탭(웹 app/(main)/mypage 이식) */
export default function MyPageScreen() {
  const router = useRouter();
  const toast = useToast();
  const { openLoginModal } = useLoginModal();
  const { user, userProfile, signOut, loading: authLoading, isInitialized, children, refreshProfile, activeChild: contextActiveChild, selectChild } = useAuth();

  // 닉네임 수정
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [editedNickname, setEditedNickname] = useState("");
  const [isSavingNickname, setIsSavingNickname] = useState(false);

  const handleEditNicknameClick = () => {
    setEditedNickname(userProfile?.nickname || user?.email?.split("@")[0] || "");
    setIsEditingNickname(true);
  };

  const handleSaveNickname = async () => {
    if (!editedNickname.trim() || !user) return;
    setIsSavingNickname(true);
    try {
      const { error } = await supabase.from("profiles").update({ nickname: editedNickname.trim() }).eq("id", user.id);
      if (error) throw error;
      await refreshProfile();
      setIsEditingNickname(false);
      toast.success("닉네임이 변경되었습니다.");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "알 수 없는 오류";
      toast.error("닉네임 변경 실패: " + errorMessage);
    } finally {
      setIsSavingNickname(false);
    }
  };

  // 선택된 자녀(전역 AuthContext 와 동기화)
  const [activeChild, setLocalActiveChild] = useState<Child | null>(null);
  const setActiveChild = (child: Child | null) => {
    setLocalActiveChild(child);
    selectChild(child);
  };
  useEffect(() => {
    if (contextActiveChild) setLocalActiveChild(contextActiveChild);
    else if (children.length > 0) setLocalActiveChild(children[0]);
  }, [contextActiveChild, children]);

  // 읽은 책
  const [readBookCount, setReadBookCount] = useState(0);
  const [readBooks, setReadBooks] = useState<ReadBook[]>([]);
  const [isBooksLoading, setIsBooksLoading] = useState(false);
  const [showReadBooksModal, setShowReadBooksModal] = useState(false);

  useEffect(() => {
    if (!activeChild) {
      setReadBookCount(0);
      setReadBooks([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setIsBooksLoading(true);
      try {
        const { data, error, count } = await supabase
          .from("read_books")
          .select("*, books(*)", { count: "exact" })
          .eq("child_id", activeChild.id)
          .order("read_date", { ascending: false });
        if (error) throw error;
        if (cancelled) return;
        setReadBookCount(count || 0);
        if (data) setReadBooks(data as ReadBook[]);
      } catch (error) {
        console.error("Error fetching read books:", error);
        if (cancelled) return;
        const errorMessage = error instanceof Error ? error.message : "알 수 없는 오류";
        toast.error("읽은 책 목록을 불러오는데 실패했습니다: " + errorMessage);
        setReadBookCount(0);
        setReadBooks([]);
      } finally {
        if (!cancelled) setIsBooksLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChild]);

  // 스크랩한 책
  const [scrapBooks, setScrapBooks] = useState<BookScrap[]>([]);
  const [isScrapLoading, setIsScrapLoading] = useState(false);
  const [showScrapBooksModal, setShowScrapBooksModal] = useState(false);

  const fetchScrapBooks = async () => {
    if (!user) return;
    setIsScrapLoading(true);
    try {
      const { data, error } = await supabase.from("book_scraps").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      setScrapBooks((data as BookScrap[]) || []);
    } catch (err) {
      console.error("Fetch scrap books error:", err);
      toast.error("스크랩 도서 목록을 불러오지 못했습니다.");
    } finally {
      setIsScrapLoading(false);
    }
  };

  const handleDeleteScrap = async (isbn: string) => {
    if (!user) return;
    haptic("light");
    setScrapBooks((prev) => prev.filter((b) => b.isbn !== isbn));
    try {
      const { error } = await supabase.from("book_scraps").delete().eq("user_id", user.id).eq("isbn", isbn);
      if (error) throw error;
      toast.success("스크랩을 취소했습니다.");
    } catch (err) {
      console.error("Delete scrap error:", err);
      toast.error("스크랩 취소 중 오류가 발생했습니다.");
      fetchScrapBooks();
    }
  };

  // 인증 초기화가 늦어도 3초 뒤에는 화면을 보여준다
  const [forceReady, setForceReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setForceReady(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  const ready = (isInitialized || forceReady) && !authLoading;
  // 로그아웃·탈퇴로 떠나는 중에는 로그인 모달을 띄우지 않는다
  const leavingRef = useRef(false);

  // 비로그인: 로그인 모달 열기(웹은 /?login=true 로 이동)
  useFocusEffect(
    useCallback(() => {
      if (ready && !user && !leavingRef.current) openLoginModal();
    }, [ready, user, openLoginModal]),
  );

  // 프로필이 계속 비어 있으면 한 번 더 불러오기
  useEffect(() => {
    if (!(ready && user && !userProfile)) return;
    const timer = setTimeout(() => {
      console.log("UserProfile missing after initialization, triggering fallback profile refresh.");
      refreshProfile?.().catch(console.error);
    }, 2000);
    return () => clearTimeout(timer);
  }, [ready, user, userProfile, refreshProfile]);

  // 로그아웃·탈퇴
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const goHome = () => {
    router.replace("/");
    // 다음에 MY 탭으로 돌아오면 다시 로그인 안내
    setTimeout(() => {
      leavingRef.current = false;
    }, 500);
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    leavingRef.current = true;
    toast.info("로그아웃 중...");
    try {
      await signOut();
      toast.success("로그아웃되었습니다.");
    } catch (e) {
      console.error(e);
      toast.error("로그아웃 중 오류가 발생했습니다.");
    } finally {
      setIsLoggingOut(false);
      goHome();
    }
  };

  const handleDeleteAccount = async () => {
    if (isDeletingAccount) return;
    setIsDeletingAccount(true);
    toast.info("계정 삭제를 준비 중...");
    try {
      let body: { app?: "kids"; appleAuthorizationCode?: string } | undefined;

      if (hasAppleProvider()) {
        const reauth = await reauthenticateForWithdrawal();
        if (!reauth) {
          setIsDeletingAccount(false);
          return;
        }
        if (reauth.appleAuthorizationCode) {
          body = { app: "kids", appleAuthorizationCode: reauth.appleAuthorizationCode };
        }
      } else {
        const recent = await isRecentFirebaseAuth(300);
        if (!recent) {
          const reauth = await reauthenticateForWithdrawal();
          if (!reauth) {
            setIsDeletingAccount(false);
            return;
          }
        }
      }

      const res = await authFetch("/api/v1/me", {
        method: "DELETE",
        requireAuth: true,
        retryOn401: false,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { message?: string; detail?: string };
        throw new Error(errData.message || errData.detail || `탈퇴 처리에 실패했어요. (${res.status})`);
      }

      leavingRef.current = true;
      toast.success("탈퇴가 접수되었습니다. 7일 이내 복구할 수 있습니다.");
      setTimeout(async () => {
        await signOut().catch(() => undefined);
        setShowDeleteModal(false);
        setIsDeletingAccount(false);
        goHome();
      }, 2000);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "알 수 없는 오류";
      toast.error("계정 삭제 중 오류: " + message);
      setIsDeletingAccount(false);
      setShowDeleteModal(false);
    }
  };

  const displayName = userProfile?.nickname || user?.user_metadata?.name || user?.user_metadata?.nickname || user?.email?.split("@")[0] || "사용자";

  const menuCard = "w-full flex-row items-center justify-between rounded-[32px] border border-gray-100 bg-white p-6 active:bg-gray-50";

  return (
    <Screen header={<AppHeader />} contentClassName="px-6 py-8 pb-24">
      {!ready && !forceReady ? (
        // 로딩 자리표시
        <View className="gap-8">
          <View className="mb-2 flex-row items-center gap-5">
            <Skeleton className="h-20 w-20 rounded-full bg-gray-200" />
            <View className="gap-2">
              <Skeleton className="h-6 w-32 rounded bg-gray-200" />
              <Skeleton className="h-4 w-24 rounded bg-gray-200" />
            </View>
          </View>
          <Skeleton className="h-40 rounded-[32px] bg-gray-200" />
          <View className="gap-4">
            <Skeleton className="h-24 rounded-[32px] bg-gray-200" />
            <Skeleton className="h-24 rounded-[32px] bg-gray-200" />
          </View>
        </View>
      ) : !user ? (
        <View className="items-center p-12">
          <Text className="mb-2 text-center text-lg font-medium text-gray-500">로그인이 필요한 서비스입니다.</Text>
          <Pressable onPress={openLoginModal} accessibilityRole="button" className="mt-4 min-h-11 justify-center rounded-xl bg-green-600 px-8 py-3 active:opacity-80">
            <Text className="font-bold text-white">로그인하기</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* 프로필 */}
          <View className="mb-10 flex-row items-center gap-5">
            <View className="h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200">
              <User size={40} color="#6B7280" />
            </View>
            <View className="min-w-0 flex-1">
              {isEditingNickname ? (
                <View className="flex-row items-center gap-2">
                  <TextInput
                    value={editedNickname}
                    onChangeText={setEditedNickname}
                    autoFocus
                    editable={!isSavingNickname}
                    onSubmitEditing={handleSaveNickname}
                    returnKeyType="done"
                    className="flex-1 rounded-xl border border-gray-200 bg-white p-2 text-lg font-black text-gray-900"
                    style={{ maxWidth: 200 }}
                  />
                  <Pressable
                    onPress={handleSaveNickname}
                    disabled={isSavingNickname}
                    accessibilityRole="button"
                    accessibilityLabel="닉네임 저장"
                    className={`h-11 w-11 items-center justify-center rounded-xl bg-green-500 active:bg-green-600 ${isSavingNickname ? "opacity-50" : ""}`}
                  >
                    {isSavingNickname ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Check size={20} color="#FFFFFF" />}
                  </Pressable>
                  <Pressable
                    onPress={() => setIsEditingNickname(false)}
                    disabled={isSavingNickname}
                    accessibilityRole="button"
                    accessibilityLabel="닉네임 수정 취소"
                    className={`h-11 w-11 items-center justify-center rounded-xl bg-gray-100 active:bg-gray-200 ${isSavingNickname ? "opacity-50" : ""}`}
                  >
                    <X size={20} color="#6B7280" />
                  </Pressable>
                </View>
              ) : (
                <View className="flex-row items-center gap-1">
                  <Text numberOfLines={1} className="text-2xl font-black text-gray-900" style={{ maxWidth: 200 }}>
                    {displayName}
                  </Text>
                  <Pressable onPress={handleEditNicknameClick} accessibilityRole="button" accessibilityLabel="닉네임 수정" className="h-11 w-11 items-center justify-center rounded-lg active:bg-green-50">
                    <Edit2 size={16} color="#9CA3AF" />
                  </Pressable>
                </View>
              )}
              <Text numberOfLines={1} className="mt-1 text-sm text-gray-400">
                {user.email}
              </Text>
            </View>
          </View>

          {/* 메뉴 */}
          <View className="gap-4">
            <ChildProfilesSection activeChild={activeChild} setActiveChild={setActiveChild} />
            <FavoriteLibrariesSection />
            <ParentalControlsSection />

            <Pressable onPress={() => setShowReadBooksModal(true)} disabled={!activeChild} accessibilityRole="button" className={`${menuCard} ${activeChild ? "" : "opacity-50"}`} style={cardShadow}>
              <View className="flex-1 flex-row items-center gap-4">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                  <BookOpen size={20} strokeWidth={2.5} color="#3B82F6" />
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-gray-900">읽은 책 기록</Text>
                  <Text className="mt-0.5 text-xs text-gray-400">{activeChild ? `${activeChild.name} 어린이가 읽은 ${readBookCount}권의 책` : "아이를 선택해주세요"}</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#D1D5DB" />
            </Pressable>

            <Pressable
              onPress={() => {
                if (!user) {
                  toast.error("로그인이 필요합니다.");
                  return;
                }
                fetchScrapBooks();
                setShowScrapBooksModal(true);
              }}
              accessibilityRole="button"
              className={menuCard}
              style={cardShadow}
            >
              <View className="flex-1 flex-row items-center gap-4">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-yellow-50">
                  <Bookmark size={20} strokeWidth={2.5} color="#EAB308" />
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-gray-900">스크랩한 책</Text>
                  <Text className="mt-0.5 text-xs text-gray-400">나중에 읽으려고 저장한 책</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#D1D5DB" />
            </Pressable>

            <Pressable onPress={() => router.push("/solution")} accessibilityRole="button" className={menuCard} style={cardShadow}>
              <View className="flex-1 flex-row items-center gap-4">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
                  <BarChart2 size={20} strokeWidth={2.5} color="#A855F7" />
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-gray-900">독서 성향 분석</Text>
                  <Text className="mt-0.5 text-xs text-gray-400">AI가 분석한 우리 아이 맞춤 리포트</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#D1D5DB" />
            </Pressable>
          </View>

          {/* 로그아웃 · 탈퇴 · 약관 */}
          <View className="mt-8 items-center gap-1">
            <Pressable onPress={handleLogout} disabled={isLoggingOut} accessibilityRole="button" className={`min-h-11 justify-center px-4 ${isLoggingOut ? "opacity-50" : ""}`}>
              <Text className="text-xs font-bold text-gray-400 underline">{isLoggingOut ? "로그아웃 중..." : "로그아웃"}</Text>
            </Pressable>
            <Pressable onPress={() => setShowDeleteModal(true)} disabled={isDeletingAccount} accessibilityRole="button" className="min-h-11 justify-center px-4">
              <Text className="text-xs text-gray-300">계정 탈퇴</Text>
            </Pressable>
            <View className="mb-2 mt-2 flex-row items-center justify-center gap-2">
              <Pressable onPress={() => router.push("/terms")} accessibilityRole="link" className="min-h-11 justify-center px-2">
                <Text className="text-[11px] text-gray-400 underline">이용약관</Text>
              </Pressable>
              <Text className="text-[10px] text-gray-300">|</Text>
              <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link" className="min-h-11 justify-center px-2">
                <Text className="text-[11px] text-gray-400 underline">개인정보처리방침</Text>
              </Pressable>
            </View>
          </View>
        </>
      )}

      <ReadBooksSheet
        open={showReadBooksModal}
        onClose={() => setShowReadBooksModal(false)}
        childName={activeChild?.name}
        count={readBookCount}
        loading={isBooksLoading}
        books={readBooks}
      />
      <DeleteAccountModal isOpen={showDeleteModal} isDeleting={isDeletingAccount} onConfirm={handleDeleteAccount} onClose={() => setShowDeleteModal(false)} />
      <ScrapBooksModal
        isOpen={showScrapBooksModal}
        onClose={() => setShowScrapBooksModal(false)}
        loading={isScrapLoading}
        books={scrapBooks}
        onOpenBook={(isbn) => {
          setShowScrapBooksModal(false);
          router.push({ pathname: "/book", params: { id: isbn } });
        }}
        onDelete={handleDeleteScrap}
      />
    </Screen>
  );
}
