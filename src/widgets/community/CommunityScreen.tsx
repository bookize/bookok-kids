import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Edit3, Heart, MessageSquare } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import type { Post } from "@shared/types";
import Screen from "@shared/ui/Screen";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import OptimizedImage from "@shared/ui/OptimizedImage";
import { useToast } from "@shared/ui/Toast";
import EulaModal from "./EulaModal";
import { getBlockedUsers, getRelativeTime } from "./utils";

const POSTS_PER_PAGE = 10;

const CATEGORY_TABS = [
  { label: "전체", key: "전체 게시글" },
  { label: "🔥 인기", key: "인기 게시판" },
  { label: "교육 고민", key: "유아동 교육 고민" },
  { label: "독서 고민", key: "유아동 독서 고민" },
];

/** 커뮤니티 목록(기존 웹 모바일 화면 이식) */
export default function CommunityScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user, userProfile, isInitialized, loading: authLoading } = useAuth();

  const [activeSubMenu, setActiveSubMenu] = useState("전체 게시글");
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEulaModal, setShowEulaModal] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [forceReady, setForceReady] = useState(false);

  useEffect(() => {
    if (user && userProfile && isInitialized && !authLoading) {
      const hasAgreedInProfile = !!userProfile.eula_agreed_at;
      const hasAgreedInLocal = storage.getItemSync(`bookok_eula_agreed_${user.id}`) === "true";
      if (!hasAgreedInProfile && !hasAgreedInLocal) setShowEulaModal(true);
    }
  }, [user, userProfile, isInitialized, authLoading]);

  const fetchPosts = async (filterCategory: string, pageNum: number, isInitial: boolean = false, cancelledCheck?: () => boolean, silent = false) => {
    if (isInitial && !silent) setLoading(true);

    try {
      let query = supabase.from("posts").select("*, comments(count)", { count: "exact" });

      // 숨김(삭제) 게시글 제외
      query = query.eq("is_deleted", false);

      if (filterCategory === "인기 게시판") {
        query = query.order("is_notice", { ascending: false }).order("views", { ascending: false });
      } else if (filterCategory && filterCategory !== "전체 게시글") {
        query = query.eq("category", filterCategory).order("is_notice", { ascending: false }).order("created_at", { ascending: false });
      } else {
        query = query.order("is_notice", { ascending: false }).order("created_at", { ascending: false });
      }

      // 페이지 범위
      const from = pageNum * POSTS_PER_PAGE;
      const to = from + POSTS_PER_PAGE - 1;

      const { data, error, count } = await query.range(from, to);

      if (cancelledCheck && cancelledCheck()) return;
      if (error) throw error;

      if (data) {
        const blockedUsers = getBlockedUsers();
        const filteredData = (data as Post[]).filter((post) => !blockedUsers.includes(post.user_id));

        if (isInitial) {
          setPosts(filteredData);
          setHasMore(true);
        } else {
          setPosts((prev) => [...prev, ...filteredData]);
        }

        // 더 불러올 글이 있는지
        if (count !== null && from + data.length >= count) {
          setHasMore(false);
        } else if (data.length < POSTS_PER_PAGE) {
          setHasMore(false);
        }
      }
    } catch (err) {
      if (!cancelledCheck || !cancelledCheck()) {
        console.error("Error fetching posts:", err);
        toast.error("게시글을 불러오는데 실패했습니다.");
      }
    } finally {
      if (isInitial && !silent) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setForceReady(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  // 카테고리 변경 또는 인증 초기화 시 목록 초기화
  useEffect(() => {
    if ((!isInitialized || authLoading) && !forceReady) return;

    let cancelled = false;
    setPosts([]);
    setPage(0);
    setHasMore(true);

    fetchPosts(activeSubMenu, 0, true, () => cancelled);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubMenu, isInitialized, authLoading, forceReady]);

  // 탭으로 다시 돌아오면(글쓰기·차단 후 등) 웹처럼 첫 페이지를 다시 불러온다
  const subMenuRef = useRef(activeSubMenu);
  subMenuRef.current = activeSubMenu;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      let cancelled = false;
      setPage(0);
      fetchPosts(subMenuRef.current, 0, true, () => cancelled, true);
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchPosts(activeSubMenu, nextPage, false);
  };

  const openPost = (id: number) => router.push(`/community/post?id=${id}`);

  const notices = posts.filter((p) => p.is_notice);
  const regularPosts = posts.filter((p) => !p.is_notice);

  const header = (
    <View className="border-b border-gray-100 bg-white" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 pb-2 pt-2">
        <View className="flex-row items-center gap-1">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.navigate("/"))}
            accessibilityRole="button"
            accessibilityLabel="뒤로 가기"
            className="h-11 w-11 -ml-2 items-center justify-center rounded-full active:bg-gray-100"
          >
            <ChevronLeft size={22} color="#374151" />
          </Pressable>
          <Text className="text-[17px] font-black tracking-tight text-gray-900">커뮤니티</Text>
        </View>
        <Pressable
          onPress={() => router.push("/community/write")}
          accessibilityRole="button"
          accessibilityLabel="글쓰기"
          className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100"
        >
          <Edit3 size={20} color="#1F2937" />
        </Pressable>
      </View>

      {/* 카테고리 탭 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="border-t border-gray-100" contentContainerClassName="gap-2 px-4 py-3">
        {CATEGORY_TABS.map((tab) => {
          const isTabActive = activeSubMenu === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveSubMenu(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isTabActive }}
              hitSlop={{ top: 6, bottom: 6 }}
              className={`rounded-full border px-4 py-1.5 ${isTabActive ? "border-ink bg-ink" : "border-gray-200 bg-white"}`}
            >
              <Text className={`text-[12px] ${isTabActive ? "font-black text-white" : "font-bold text-gray-400"}`}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <Screen header={header} className="bg-[#F8F9FA]" contentClassName="p-4 pb-8">
      {loading ? (
        <SkeletonLoader count={4} type="list" />
      ) : (
        <View className="gap-4">
          {/* 공지 상단 고정 */}
          {notices.length > 0 && (
            <View className="gap-2 rounded-3xl border border-emerald-100/50 bg-emerald-50/20 p-4">
              {notices.map((notice) => (
                <Pressable
                  key={notice.id}
                  onPress={() => openPost(notice.id)}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between gap-3 rounded-xl border border-emerald-100/40 bg-white px-4 py-3 active:scale-[0.99]"
                >
                  <View className="flex-1 flex-row items-center gap-2.5">
                    <View className="rounded-md bg-emerald-100 px-1.5 py-0.5">
                      <Text className="text-[9.5px] font-black text-emerald-800">공지</Text>
                    </View>
                    <Text numberOfLines={1} className="flex-1 text-[13px] font-extrabold leading-tight tracking-tight text-gray-900">
                      {notice.title}
                    </Text>
                  </View>
                  <Text className="text-[10px] font-bold text-gray-400">{getRelativeTime(notice.created_at)}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* 일반 게시글 */}
          {regularPosts.map((post) => {
            const isPopular = post.views > 20 || activeSubMenu === "인기 게시판";
            return (
              <Pressable
                key={post.id}
                onPress={() => openPost(post.id)}
                accessibilityRole="button"
                className="rounded-[28px] border border-gray-100 bg-white p-5 active:scale-[0.99]"
                style={{ shadowColor: "#000", shadowOpacity: 0.02, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 }}
              >
                {/* 작성자·시간 */}
                <View className="mb-3 flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-emerald-100">
                      <Text className="text-xs font-black text-emerald-600">{(post.author_nickname?.charAt(0) || "익").toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text className="text-[12px] font-black text-gray-800">{post.author_nickname || "익명"}</Text>
                      <Text className="text-[9.5px] font-bold text-gray-400">{getRelativeTime(post.created_at)}</Text>
                    </View>
                  </View>

                  {/* 태그 */}
                  {isPopular ? (
                    <View className="rounded-full bg-red-50 px-2 py-0.5">
                      <Text className="text-[9.5px] font-black text-[#EF4444]">🔥 인기</Text>
                    </View>
                  ) : (
                    <View className="rounded-full bg-sky-50 px-2 py-0.5">
                      <Text className="text-[9.5px] font-black text-sky-700">{post.category}</Text>
                    </View>
                  )}
                </View>

                {/* 제목 */}
                <Text className="mb-2 text-[15px] font-extrabold leading-tight tracking-tight text-gray-900">{post.title}</Text>

                {/* 첨부 이미지 */}
                {post.image_url ? (
                  <View className="mb-3 h-[140px] w-full overflow-hidden rounded-[16px] border border-gray-50">
                    <OptimizedImage src={post.image_url} sizePreset="card" alt="" style={{ width: "100%", height: "100%" }} />
                  </View>
                ) : null}

                {/* 본문 요약 */}
                <Text numberOfLines={2} className="mb-4 text-[12.5px] font-medium leading-relaxed text-gray-500">
                  {post.content.replace(/<[^>]*>?/gm, "")}
                </Text>

                {/* 좋아요·댓글 */}
                <View className="flex-row items-center gap-4 border-t border-gray-50 pt-3">
                  <View className="flex-row items-center gap-1.5">
                    <Heart size={14} color="#F87171" fill="#FEF2F2" />
                    <Text className="text-[11px] font-bold text-gray-400">{post.likes}</Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <MessageSquare size={14} color="#9CA3AF" />
                    <Text className="text-[11px] font-bold text-gray-400">{post.comments?.[0]?.count || 0}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}

          {posts.length === 0 && (
            <View className="py-20">
              <Text className="text-center text-sm font-extrabold text-gray-400">게시글이 없습니다.</Text>
            </View>
          )}

          {hasMore && posts.length > 0 && (
            <View className="items-center pt-4">
              <Pressable onPress={handleLoadMore} accessibilityRole="button" className="min-h-11 justify-center rounded-full border border-gray-200 bg-white px-5 py-2 active:bg-gray-50">
                <Text className="text-xs font-black text-gray-500">더 보기 +</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* EULA 동의 모달 */}
      <EulaModal
        open={showEulaModal}
        onDecline={() => {
          toast.error("이용 규약에 동의하셔야 커뮤니티를 이용하실 수 있습니다.");
          setShowEulaModal(false);
          router.navigate("/");
        }}
        onAgree={async () => {
          if (user) {
            storage.setItem(`bookok_eula_agreed_${user.id}`, "true");
            const now = new Date().toISOString();
            await supabase.from("profiles").update({ eula_agreed_at: now }).eq("id", user.id);
          }
          setShowEulaModal(false);
          toast.success("이용 규약에 동의하셨습니다. 환영합니다! 🎉");
        }}
      />
    </Screen>
  );
}
