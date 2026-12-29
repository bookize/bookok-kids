import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, Eye, Heart, Megaphone, MessageSquare, MoreVertical } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { blockAuthor, createComment, createReport, getPost, listAllComments, postImageUrl, setPostLike } from "@shared/api/community";
import type { CommentItem, PostDetail } from "@shared/api/schema";
import AuthImage from "@shared/ui/AuthImage";
import Screen from "@shared/ui/Screen";
import ConfirmDialog from "@shared/ui/ConfirmDialog";
import { useToast } from "@shared/ui/Toast";
import ReportReasonDialog from "./ReportReasonDialog";
import { formatKoreanDate } from "./utils";

const REPORT_POST_MSG = "이 게시글을 신고하시겠습니까? 신고 사유를 적어주세요 (스팸, 욕설, 부적절한 홍보 등):";
const REPORT_COMMENT_MSG = "이 댓글을 신고하시겠습니까? 신고 사유를 적어주세요 (스팸, 욕설, 부적절한 홍보 등):";
const BLOCK_MSG = "이 사용자를 차단하시겠습니까? 차단하면 이 사용자의 모든 글과 댓글이 숨겨집니다.";

type ReportTarget = { kind: "post" } | { kind: "comment"; commentId: number };
type BlockTarget = { kind: "post" } | { kind: "comment"; commentId: number };

const logApiError = (label: string, e: unknown) => console.warn(label, e instanceof ApiError ? `${e.status} ${e.code}` : e);

/** 게시글 상세 + 댓글 */
export default function PostDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const postId = (Array.isArray(params.id) ? params.id[0] : params.id) as string;
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [imageRatio, setImageRatio] = useState<number | null>(null);

  const goCommunity = () => router.navigate("/community");

  // 상세를 열면 서버가 조회수를 센다(회원당 한 번). 지운 글·차단한 회원의 글은 404
  const fetchPost = async () => {
    try {
      setPost(await getPost(postId));
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) {
        toast.error("삭제되었거나 볼 수 없는 게시글입니다.");
        goCommunity();
        return;
      }
      logApiError("Error fetching post:", err);
      toast.error(apiErrorMessage(err, "게시글을 불러오지 못했어요."));
    }
  };

  const fetchComments = async () => {
    try {
      setComments(await listAllComments(postId));
    } catch (err) {
      logApiError("Error fetching comments:", err);
    }
  };

  useEffect(() => {
    if (postId && user) {
      const loadData = async () => {
        await fetchPost();
        await fetchComments();
      };
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, user?.id]);

  const handleAddComment = async () => {
    const content = newComment.trim();
    if (!content || !user || commentBusy) return;
    setCommentBusy(true);
    try {
      await createComment(postId, content);
      setNewComment("");
      fetchComments();
    } catch (err) {
      toast.error(apiErrorMessage(err, "댓글 작성에 실패했습니다."));
    } finally {
      setCommentBusy(false);
    }
  };

  // 좋아요 켜기·끄기(회원당 한 번, 숫자는 서버가 센다)
  const handleLike = async () => {
    if (!post || likeBusy) return;
    if (!user) {
      toast.error("로그인이 필요한 기능입니다.");
      return;
    }
    setLikeBusy(true);
    try {
      const res = await setPostLike(post.id, !post.likedByMe);
      setPost((prev) => (prev ? { ...prev, likedByMe: res.liked, likeCount: res.likeCount } : prev));
    } catch (err) {
      toast.error(apiErrorMessage(err, "좋아요를 반영하지 못했어요."));
    } finally {
      setLikeBusy(false);
    }
  };

  // 신고 사유 입력 후 접수(웹 prompt() 흐름)
  const submitReport = async (reason: string) => {
    const target = reportTarget;
    setReportTarget(null);
    if (!user || !target || !post) return;
    if (!reason.trim()) {
      toast.error("신고 사유를 입력해 주세요.");
      return;
    }

    try {
      await createReport(
        target.kind === "post"
          ? { type: "report", title: "게시글 신고", content: reason.trim(), targetType: "post", targetId: post.id }
          : { type: "report", title: "댓글 신고", content: reason.trim(), targetType: "comment", targetId: target.commentId },
      );
      toast.success("신고가 접수되었습니다. 관리자 검토 후 24시간 내에 조치됩니다.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "신고 접수 중 오류가 발생했습니다."));
    }
  };

  // 작성자 차단(서버가 그 글·댓글을 자동 신고하고, 이후 목록에서 그 회원의 글·댓글을 뺀다)
  const handleBlock = async (target: BlockTarget) => {
    if (!user || !post) return;
    try {
      await blockAuthor(target.kind === "post" ? { postId: post.id } : { commentId: target.commentId });
    } catch (err) {
      toast.error(err instanceof ApiError && err.code === "cannot_block_self" ? "내 글이나 댓글은 차단할 수 없어요." : apiErrorMessage(err, "차단하지 못했어요."));
      return;
    }
    toast.success("차단되었습니다.");
    if (target.kind === "post") goCommunity();
    else fetchComments();
  };

  const confirmBlock = () => {
    const target = blockTarget;
    setBlockTarget(null);
    if (!target) return;
    handleBlock(target);
  };

  const canModerate = !!(user && post && !post.isMine);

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
          {user ? <ActivityIndicator size="large" color="#16A34A" /> : <Text className="text-sm font-bold text-gray-400">로그인하면 커뮤니티 글을 볼 수 있어요.</Text>}
        </View>
      </Screen>
    );
  }

  const footer = (
    <View className="border-t border-gray-100 bg-white px-4 py-3">
      <View className="w-full max-w-[640px] flex-row gap-2 self-center">
        <TextInput
          value={newComment}
          maxLength={1000}
          onChangeText={setNewComment}
          placeholder="댓글을 작성하세요..."
          placeholderTextColor="#9CA3AF"
          onSubmitEditing={handleAddComment}
          returnKeyType="send"
          accessibilityLabel="댓글 입력"
          className="flex-1 rounded-xl bg-gray-50 px-4 py-3 text-sm font-medium text-gray-900"
        />
        <Pressable onPress={handleAddComment} disabled={commentBusy} accessibilityRole="button" accessibilityState={{ busy: commentBusy }} className="min-h-11 items-center justify-center rounded-xl bg-gray-900 px-4 active:scale-95">
          <Text className="text-sm font-black text-white">등록</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-surface">
      <Screen header={header} footer={footer} contentClassName="px-4 py-6">
        {/* 공지 배지 */}
        {post.isNotice && (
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
          <Text className="text-xs text-gray-400">{formatKoreanDate(post.createdAt)}</Text>
        </View>

        {/* 제목 */}
        <Text className="mb-4 text-2xl font-black leading-tight text-gray-900">{post.title}</Text>

        {/* 작성자·통계 */}
        <View className="mb-5 flex-row items-center justify-between border-b border-gray-100 pb-4">
          <View className="flex-row items-center gap-2.5">
            <LinearGradient colors={["#DCFCE7", "#BBF7D0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
              <Text className="text-xs font-black text-green-700">{post.authorNickname?.[0]}</Text>
            </LinearGradient>
            <Text className="text-sm font-bold text-gray-700">{post.authorNickname}</Text>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-row items-center gap-1">
              <Eye size={14} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-400">{post.viewCount}</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Heart size={14} color="#9CA3AF" />
              <Text className="text-xs font-bold text-gray-400">{post.likeCount}</Text>
            </View>
          </View>
        </View>

        {/* 이미지 */}
        {post.hasImage ? (
          <View className="mb-6 overflow-hidden rounded-2xl">
            {/* 비공개 버킷이라 공개 URL 이 없다. 로그인 헤더를 붙여 서버 경로로 받는다 */}
            <AuthImage
              uri={post.hasImage ? postImageUrl(post.id) : null}
              contentFit="cover"
              alt=""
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
          <Pressable
            onPress={handleLike}
            disabled={likeBusy}
            accessibilityRole="button"
            accessibilityState={{ selected: post.likedByMe, busy: likeBusy }}
            className={`min-h-11 flex-row items-center gap-2 rounded-full border-2 px-5 py-2.5 active:scale-95 ${post.likedByMe ? "border-green-500 bg-green-50" : "border-green-100 active:bg-green-50"}`}
          >
            <Heart size={18} color="#16A34A" fill={post.likedByMe ? "#16A34A" : "transparent"} />
            <Text className="text-sm font-bold text-green-600">좋아요 {post.likeCount}</Text>
          </Pressable>
        </View>

        <View className="mb-6 border-t border-gray-100" />

        {/* 댓글 */}
        <View>
          <View className="mb-4 flex-row items-center gap-2">
            <MessageSquare size={18} color="#111827" />
            <Text className="text-base font-black text-gray-900">댓글 {comments.filter((c) => !c.isDeleted).length}</Text>
          </View>

          <View className="mb-6 gap-3">
            {comments.map((comment) => (
              <View key={comment.id} className={`rounded-2xl bg-gray-50 p-4 ${comment.parentId ? "ml-6" : ""}`}>
                <View className="mb-1.5 flex-row items-center justify-between">
                  <View className="flex-1 flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-gray-800">{comment.isDeleted ? "" : comment.authorNickname || "익명"}</Text>
                    <Text className="text-[10px] text-gray-400">{formatKoreanDate(comment.createdAt)}</Text>
                  </View>
                  {user && !comment.isMine && !comment.isDeleted && (
                    <View className="flex-row gap-1.5">
                      <Pressable onPress={() => setReportTarget({ kind: "comment", commentId: comment.id })} accessibilityRole="button" accessibilityLabel="댓글 신고" hitSlop={12}>
                        <Text className="text-[10px] font-bold text-red-400">신고</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setBlockTarget({ kind: "comment", commentId: comment.id })}
                        accessibilityRole="button"
                        accessibilityLabel="댓글 작성자 차단"
                        hitSlop={12}
                      >
                        <Text className="text-[10px] font-bold text-gray-400">차단</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
                <Text className={`text-sm ${comment.isDeleted ? "text-gray-400" : "text-gray-600"}`}>{comment.isDeleted ? "삭제된 댓글입니다." : comment.content}</Text>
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
