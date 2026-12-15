import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, Eye, Heart, Megaphone, MessageSquare, MoreVertical } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import type { Comment, Post } from "@shared/types";
import Screen from "@shared/ui/Screen";
import ConfirmDialog from "@shared/ui/ConfirmDialog";
import { useToast } from "@shared/ui/Toast";
import ReportReasonDialog from "./ReportReasonDialog";
import { addBlockedUser, formatKoreanDate, getBlockedUsers } from "./utils";

const REPORT_POST_MSG = "이 게시글을 신고하시겠습니까? 신고 사유를 적어주세요 (스팸, 욕설, 부적절한 홍보 등):";
const REPORT_COMMENT_MSG = "이 댓글을 신고하시겠습니까? 신고 사유를 적어주세요 (스팸, 욕설, 부적절한 홍보 등):";
const BLOCK_MSG = "이 사용자를 차단하시겠습니까? 차단하면 이 사용자의 모든 글과 댓글이 숨겨집니다.";

type ReportTarget = { kind: "post" } | { kind: "comment"; commentId: number | string };
type BlockTarget = { kind: "post" } | { kind: "comment"; userId: string; commentId?: number | string };

/** 게시글 상세 + 댓글 */
export default function PostDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const postId = (Array.isArray(params.id) ? params.id[0] : params.id) as string;
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [imageRatio, setImageRatio] = useState<number | null>(null);

  const goCommunity = () => router.navigate("/community");

  const fetchPost = async () => {
    try {
      const { data, error } = await supabase.from("posts").select("*").eq("id", postId).single();
      if (error) {
        console.error("Error fetching post:", error);
        return;
      }
      if (data) {
        if (data.is_deleted && !userProfile?.is_admin) {
          toast.error("삭제된 게시글입니다.");
          goCommunity();
          return;
        }
        setPost(data);
        supabase
          .from("posts")
          .update({ views: data.views + 1 })
          .eq("id", postId)
          .then(() => {});
      }
    } catch (err) {
      console.error("Unexpected error fetching post:", err);
    }
  };

  const fetchComments = async () => {
    try {
      const { data, error } = await supabase.from("comments").select("*").eq("post_id", postId).eq("is_deleted", false).order("created_at", { ascending: true });
      if (error) {
        console.error("Error fetching comments:", error);
        return;
      }
      if (data) {
        const blockedUsers = getBlockedUsers();
        const filtered = (data as Comment[]).filter((comment) => !blockedUsers.includes(comment.author_id || comment.user_id || ""));
        setComments(filtered);
      }
    } catch (err) {
      console.error("Unexpected error fetching comments:", err);
    }
  };

  useEffect(() => {
    if (postId) {
      const loadData = async () => {
        await fetchPost();
        await fetchComments();
      };
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  const handleAddComment = async () => {
    if (!newComment.trim() || !user) return;

    const { error } = await supabase.from("comments").insert({
      post_id: postId,
      author_id: user.id,
      author_nickname: userProfile?.nickname || "사용자",
      content: newComment,
    });

    if (!error) {
      setNewComment("");
      fetchComments();
    } else {
      toast.error("댓글 작성에 실패했습니다.");
    }
  };

  const handleLike = async () => {
    if (!post) return;
    if (!user) {
      toast.error("로그인이 필요한 기능입니다.");
      return;
    }
    const likedKey = `bookok_liked_posts_${user.id}`;
    let likedPosts: string[] = [];
    try {
      likedPosts = JSON.parse(storage.getItemSync(likedKey) || "[]");
    } catch {
      likedPosts = [];
    }
    if (likedPosts.includes(String(postId))) {
      toast.info("이미 좋아요를 누른 게시글입니다.");
      return;
    }
    storage.setItem(likedKey, JSON.stringify([...likedPosts, String(postId)]));
    setPost({ ...post, likes: post.likes + 1 });
    await supabase
      .from("posts")
      .update({ likes: post.likes + 1 })
      .eq("id", postId);
  };

  // 신고 사유 입력 후 접수(웹 prompt() 흐름)
  const submitReport = async (reason: string) => {
    const target = reportTarget;
    setReportTarget(null);
    if (!user || !target) return;
    if (!reason.trim()) {
      toast.error("신고 사유를 입력해 주세요.");
      return;
    }

    const { error } = await supabase.from("reports").insert(
      target.kind === "post"
        ? { user_id: user.id, type: "report", title: "게시글 신고", content: reason, target_type: "post", target_id: String(postId), status: "pending" }
        : { user_id: user.id, type: "report", title: "댓글 신고", content: reason, target_type: "comment", target_id: String(target.commentId), status: "pending" },
    );

    if (!error) {
      toast.success("신고가 접수되었습니다. 관리자 검토 후 24시간 내에 조치됩니다.");
    } else {
      toast.error("신고 접수 중 오류가 발생했습니다.");
    }
  };

  const handleBlockPostAuthor = async () => {
    if (!post || !user) return;

    // 부적절 콘텐츠 자동 신고
    await supabase.from("reports").insert({
      user_id: user.id,
      type: "report",
      title: "사용자 차단으로 인한 자동 신고",
      content: `게시글 작성자(ID: ${post.user_id}) 차단에 따른 자동 신고 접수. 관련 게시글 ID: ${postId}`,
      target_type: "post",
      target_id: String(postId),
      status: "pending",
    });

    addBlockedUser(post.user_id);
    toast.success("차단되었습니다.");
    goCommunity();
  };

  const handleBlockUser = async (targetUserId: string, commentId?: number | string) => {
    if (!user) return;

    // 부적절 콘텐츠 자동 신고
    await supabase.from("reports").insert({
      user_id: user.id,
      type: "report",
      title: "사용자 차단으로 인한 자동 신고",
      content: `댓글 작성자(ID: ${targetUserId}) 차단에 따른 자동 신고 접수.`,
      target_type: "comment",
      target_id: commentId ? String(commentId) : "unknown",
      status: "pending",
    });

    addBlockedUser(targetUserId);
    toast.success("차단되었습니다.");
    setComments((prev) => prev.filter((c) => (c.author_id || c.user_id) !== targetUserId));
  };

  const confirmBlock = () => {
    const target = blockTarget;
    setBlockTarget(null);
    if (!target) return;
    if (target.kind === "post") handleBlockPostAuthor();
    else handleBlockUser(target.userId, target.commentId);
  };

  const canModerate = !!(user && post && post.user_id !== user.id);

  const header = (
    <View className="border-b border-gray-100 bg-white/90" style={{ paddingTop: insets.top }}>
      <View className="w-full max-w-[640px] flex-row items-center justify-between self-center px-4 py-1.5">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : goCommunity())}
          accessibilityRole="button"
          accessibilityLabel="목록으로"
          className="-ml-1 min-h-11 flex-row items-center gap-1.5"
        >
          <ChevronLeft size={22} color="#6B7280" />
          <Text className="text-sm font-bold text-gray-500">목록</Text>
        </Pressable>
        {/* 신고·차단 메뉴 */}
        {canModerate && (
          <Pressable onPress={() => setShowMenu(!showMenu)} accessibilityRole="button" accessibilityLabel="더보기" className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
            <MoreVertical size={20} color="#6B7280" />
          </Pressable>
        )}
      </View>
    </View>
  );

  if (!post) {
    return (
      <Screen header={header} scroll={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      </Screen>
    );
  }

  const footer = (
    <View className="border-t border-gray-100 bg-white px-4 py-3">
      <View className="w-full max-w-[640px] flex-row gap-2 self-center">
        <TextInput
          value={newComment}
          onChangeText={setNewComment}
          placeholder="댓글을 작성하세요..."
          placeholderTextColor="#9CA3AF"
          onSubmitEditing={handleAddComment}
          returnKeyType="send"
          accessibilityLabel="댓글 입력"
          className="flex-1 rounded-xl bg-gray-50 px-4 py-3 text-sm font-medium text-gray-900"
        />
        <Pressable onPress={handleAddComment} accessibilityRole="button" className="min-h-11 items-center justify-center rounded-xl bg-gray-900 px-4 active:scale-95">
          <Text className="text-sm font-black text-white">등록</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-surface">
      <Screen header={header} footer={footer} contentClassName="px-4 py-6">
        {/* 공지 배지 */}
        {post.is_notice && (
          <View className="mb-4 flex-row items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
            <Megaphone color="#059669" size={18} />
            <Text className="text-sm font-black tracking-tight text-emerald-800">서비스 공지사항입니다.</Text>
          </View>
        )}

        {/* 카테고리·날짜 */}
        <View className="mb-3 flex-row items-center gap-2.5">
          <View className="rounded-full bg-green-100 px-2.5 py-0.5">
            <Text className="text-xs font-black text-green-700">{post.category}</Text>
          </View>
          <Text className="text-xs text-gray-400">{formatKoreanDate(post.created_at)}</Text>
        </View>

        {/* 제목 */}
        <Text className="mb-4 text-2xl font-black leading-tight text-gray-900">{post.title}</Text>

        {/* 작성자·통계 */}
        <View className="mb-5 flex-row items-center justify-between border-b border-gray-100 pb-4">
          <View className="flex-row items-center gap-2.5">
            <LinearGradient colors={["#DCFCE7", "#BBF7D0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
              <Text className="text-xs font-black text-green-700">{post.author_nickname?.[0]}</Text>
            </LinearGradient>
            <Text className="text-sm font-bold text-gray-700">{post.author_nickname}</Text>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-row items-center gap-1">
              <Eye size={14} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-400">{post.views}</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Heart size={14} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-400">{post.likes}</Text>
            </View>
          </View>
        </View>

        {/* 이미지 */}
        {post.image_url ? (
          <View className="mb-6 overflow-hidden rounded-2xl">
            <Image
              source={{ uri: post.image_url }}
              contentFit="cover"
              cachePolicy="memory-disk"
              accessibilityLabel=""
              onLoad={(e) => {
                const { width, height } = e.source;
                if (width && height) setImageRatio(width / height);
              }}
              style={{ width: "100%", aspectRatio: imageRatio ?? 4 / 3, backgroundColor: "#F3F4F6" }}
            />
          </View>
        ) : null}

        {/* 본문 */}
        <Text selectable className="mb-8 text-[15px] leading-relaxed text-gray-700">
          {post.content}
        </Text>

        {/* 좋아요 */}
        <View className="mb-8 items-center">
          <Pressable onPress={handleLike} accessibilityRole="button" className="min-h-11 flex-row items-center gap-2 rounded-full border-2 border-green-100 px-5 py-2.5 active:scale-95 active:bg-green-50">
            <Heart size={18} color="#16A34A" />
            <Text className="text-sm font-bold text-green-600">좋아요 {post.likes}</Text>
          </Pressable>
        </View>

        <View className="mb-6 border-t border-gray-100" />

        {/* 댓글 */}
        <View>
          <View className="mb-4 flex-row items-center gap-2">
            <MessageSquare size={18} color="#111827" />
            <Text className="text-base font-black text-gray-900">댓글 {comments.length}</Text>
          </View>

          <View className="mb-6 gap-3">
            {comments.map((comment) => (
              <View key={comment.id} className="rounded-2xl bg-gray-50 p-4">
                <View className="mb-1.5 flex-row items-center justify-between">
                  <View className="flex-1 flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-gray-800">{comment.author_nickname || comment.author_name || "익명"}</Text>
                    <Text className="text-[10px] text-gray-400">{formatKoreanDate(comment.created_at)}</Text>
                  </View>
                  {user && (comment.author_id || comment.user_id) !== user.id && (
                    <View className="flex-row gap-1.5">
                      <Pressable onPress={() => setReportTarget({ kind: "comment", commentId: comment.id })} accessibilityRole="button" accessibilityLabel="댓글 신고" hitSlop={12}>
                        <Text className="text-[10px] font-bold text-red-400">신고</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setBlockTarget({ kind: "comment", userId: comment.author_id || comment.user_id || "", commentId: comment.id })}
                        accessibilityRole="button"
                        accessibilityLabel="댓글 작성자 차단"
                        hitSlop={12}
                      >
                        <Text className="text-[10px] font-bold text-gray-400">차단</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
                <Text className="text-sm text-gray-600">{comment.content}</Text>
              </View>
            ))}
          </View>
        </View>
      </Screen>

      {/* 더보기 메뉴(웹 드롭다운) */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)} statusBarTranslucent>
        <Pressable className="flex-1" onPress={() => setShowMenu(false)} accessibilityLabel="메뉴 닫기">
          <View
            className="absolute right-4 min-w-[140px] rounded-xl border border-gray-100 bg-white py-1"
            style={{ top: insets.top + 52, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
          >
            <Pressable
              onPress={() => {
                setShowMenu(false);
                setReportTarget({ kind: "post" });
              }}
              accessibilityRole="button"
              className="min-h-11 justify-center px-4 py-2.5 active:bg-red-50"
            >
              <Text className="text-sm font-bold text-red-500">게시글 신고</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setShowMenu(false);
                setBlockTarget({ kind: "post" });
              }}
              accessibilityRole="button"
              className="min-h-11 justify-center px-4 py-2.5 active:bg-gray-50"
            >
              <Text className="text-sm font-bold text-gray-600">작성자 차단</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <ReportReasonDialog
        open={reportTarget !== null}
        message={reportTarget?.kind === "comment" ? REPORT_COMMENT_MSG : REPORT_POST_MSG}
        onCancel={() => setReportTarget(null)}
        onSubmit={submitReport}
      />

      <ConfirmDialog open={blockTarget !== null} title={BLOCK_MSG} confirmLabel="확인" destructive onConfirm={confirmBlock} onCancel={() => setBlockTarget(null)} />
    </KeyboardAvoidingView>
  );
}
