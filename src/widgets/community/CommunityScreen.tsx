import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Edit3, Heart, MessageSquare, Users } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { listPosts, postImageUrl, type PostCategory, type PostSort } from "@shared/api/community";
import { createConsent, hasConsent, KIDS_COMMUNITY_TERMS_VERSION, listConsents } from "@shared/api/me";
import type { PostSummary } from "@shared/api/schema";
import EmptyState from "@shared/ui/EmptyState";
import Screen from "@shared/ui/Screen";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import AuthImage from "@shared/ui/AuthImage";
import { useToast } from "@shared/ui/Toast";
import EulaModal from "./EulaModal";
import { getRelativeTime } from "./utils";

// 서버가 한 쪽에 20개씩 준다(공지가 먼저). 인기는 조회수순
const CATEGORY_TABS: { label: string; key: string; category?: PostCategory; sort: PostSort }[] = [
  { label: "전체", key: "전체 게시글", sort: "latest" },
  { label: "🔥 인기", key: "인기 게시판", sort: "popular" },
  { label: "교육 고민", key: "유아동 교육 고민", category: "유아동 교육 고민", sort: "latest" },
  { label: "독서 고민", key: "유아동 독서 고민", category: "유아동 독서 고민", sort: "latest" },
  { label: "자유게시판", key: "자유게시판", category: "자유게시판", sort: "latest" },
];

/** 커뮤니티 목록(기존 웹 모바일 화면 이식) */
export default function CommunityScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user, isInitialized, loading: authLoading } = useAuth();
  const { openLoginModal } = useLoginModal();

  const [activeSubMenu, setActiveSubMenu] = useState("전체 게시글");
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEulaModal, setShowEulaModal] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [forceReady, setForceReady] = useState(false);

  // 커뮤니티 이용 규약(kids_community) 동의 확인. 옛 profiles.eula_agreed_at 은 서버 동의 기록으로 옮겨졌다
  useEffect(() => {
    if (!user || !isInitialized || authLoading) return;
    let cancelled = false;
    listConsents()
      .then((consents) => {
        if (!cancelled && !hasConsent(consents, "kids_community")) setShowEulaModal(true);
      })
      .catch((e) => {
        if (!(e instanceof ApiError && e.status === 401)) console.warn("Consent check failed:", e instanceof ApiError ? `${e.status} ${e.code}` : e);
      });
    return () => {
      cancelled = true;
    };
  }, [user, isInitialized, authLoading]);

  // 목록 요청 순번. 가장 최근 요청의 응답만 반영한다(새로고침·카테고리 전환·더 보기가 겹칠 때)
  const requestSeq = useRef(0);
  const [requesting, setRequesting] = useState(false);

  const fetchPosts = async (filterCategory: string, pageNum: number, isInitial: boolean = false, cancelledCheck?: () => boolean, silent = false) => {
    const seq = ++requestSeq.current;
    const isStale = () => seq !== requestSeq.current || !!cancelledCheck?.();
    setRequesting(true);
    if (isInitial && !silent) setLoading(true);

    try {
      // 목록은 로그인이 필요하다(지운 글·차단한 회원의 글은 서버가 뺀다)
      if (!user) {
        setPosts([]);
        setHasMore(false);
        return;
      }
      const tab = CATEGORY_TABS.find((t) => t.key === filterCategory) ?? CATEGORY_TABS[0];
      const res = await listPosts({ category: tab.category, sort: tab.sort, page: pageNum });

      if (isStale()) return;

      if (isInitial) {
        setPosts(res.items);
      } else {
        // 쪽 사이에 새 글이 올라오면 같은 글이 다시 올 수 있어 id 로 거른다
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.items.filter((p) => !seen.has(p.id))];
        });
      }
      setPage(pageNum);
      setHasMore(res.hasNext);
    } catch (err) {
      if (!isStale()) {
        if (!(err instanceof ApiError && err.status === 401)) console.warn("Error fetching posts:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
        toast.error(apiErrorMessage(err, "게시글을 불러오는데 실패했습니다."));
      }
    } finally {
      if (seq === requestSeq.current) {
        setRequesting(false);
        setLoading(false);
      }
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
    setPage(1);
    setHasMore(true);

    fetchPosts(activeSubMenu, 1, true, () => cancelled);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubMenu, isInitialized, authLoading, forceReady, user?.id]);

  // 탭으로 다시 돌아오면(글쓰기·차단 후 등) 웹처럼 첫 페이지를 다시 불러온다
  const subMenuRef = useRef(activeSubMenu);
  subMenuRef.current = activeSubMenu;
  // 포커스 콜백은 처음 만든 것을 계속 쓰므로, 로그인 상태가 바뀐 뒤에도 최신 함수를 부르게 한다
  const fetchPostsRef = useRef(fetchPosts);
  fetchPostsRef.current = fetchPosts;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      let cancelled = false;
      fetchPostsRef.current(subMenuRef.current, 1, true, () => cancelled, true);
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const handleLoadMore = () => {
    if (requesting) return;
    fetchPosts(activeSubMenu, page + 1, false);
  };

  const openPost = (id: number) => router.push(`/community/post?id=${id}`);

  const notices = posts.filter((p) => p.isNotice);
  const regularPosts = posts.filter((p) => !p.isNotice);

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
          onPress={() => (user ? router.push("/community/write") : openLoginModal())}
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
      ) : !user ? (
        <View className="rounded-[28px] border border-gray-100 bg-white">
          <EmptyState
            icon={Users}
            title="로그인하고 함께 이야기해요"
            description="다른 부모님들의 독서·교육 고민과 이야기를 로그인 후 볼 수 있어요."
            actionLabel="로그인하기"
            onAction={openLoginModal}
          />
        </View>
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
                  <Text className="text-[10px] font-bold text-gray-400">{getRelativeTime(notice.createdAt)}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* 일반 게시글 */}
          {regularPosts.map((post) => {
            const isPopular = post.viewCount > 20 || activeSubMenu === "인기 게시판";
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
                      <Text className="text-xs font-black text-emerald-600">{(post.authorNickname?.charAt(0) || "익").toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text className="text-[12px] font-black text-gray-800">{post.authorNickname || "익명"}</Text>
                      <Text className="text-[9.5px] font-bold text-gray-400">{getRelativeTime(post.createdAt)}</Text>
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
                {post.hasImage ? (
                  <View className="mb-3 h-[140px] w-full overflow-hidden rounded-[16px] border border-gray-50">
                    <AuthImage uri={postImageUrl(post.id)} alt="" style={{ width: "100%", height: "100%" }} />
                  </View>
                ) : null}

                {/* 본문 요약 */}
                <Text numberOfLines={2} className="mb-4 text-[12.5px] font-medium leading-relaxed text-gray-500">
                  {post.preview.replace(/<[^>]*>?/gm, "")}
                </Text>

                {/* 좋아요·댓글 */}
                <View className="flex-row items-center gap-4 border-t border-gray-50 pt-3">
                  <View className="flex-row items-center gap-1.5">
                    <Heart size={14} color="#F87171" fill="#FEF2F2" />
                    <Text className="text-[11px] font-bold text-gray-400">{post.likeCount}</Text>
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    <MessageSquare size={14} color="#9CA3AF" />
                    <Text className="text-[11px] font-bold text-gray-400">{post.commentCount}</Text>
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
              <Pressable
                onPress={handleLoadMore}
                disabled={requesting}
                accessibilityRole="button"
                accessibilityState={{ disabled: requesting }}
                className={`min-h-11 justify-center rounded-full border border-gray-200 bg-white px-5 py-2 active:bg-gray-50 ${requesting ? "opacity-50" : ""}`}
              >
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
            try {
              await createConsent({ consentType: "kids_community", version: KIDS_COMMUNITY_TERMS_VERSION, app: "kids" });
            } catch (e) {
              toast.error(apiErrorMessage(e, "동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요."));
              return;
            }
          }
          setShowEulaModal(false);
          toast.success("이용 규약에 동의하셨습니다. 환영합니다! 🎉");
        }}
      />
    </Screen>
  );
}
