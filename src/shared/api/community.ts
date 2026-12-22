/**
 * 키즈 커뮤니티·신고·차단·팝업 API (`/api/v1/kids/posts` 등).
 *
 * 작성자는 닉네임만 오고(회원 id 없음) 내 글·댓글은 `isMine`으로 구분한다.
 * 조회수는 상세를 열 때 서버가 세고, 좋아요는 PUT/DELETE 로 켜고 끈다(앱이 숫자를 올리지 않는다).
 * 차단은 서버에 저장되고, 차단한 회원의 글·댓글은 서버가 목록에서 뺀다.
 */
import { apiRequest, apiUrl } from "@shared/lib/api";
import type {
  BlockListResponse,
  CommentItem,
  CommentListResponse,
  CreatePostRequest,
  CreateReportRequest,
  CurrentPopupResponse,
  ImageUploadResponse,
  LikeResponse,
  PostDetail,
  PostListResponse,
  ReportItem,
} from "./schema";

export type PostCategory = CreatePostRequest["category"];
export const POST_CATEGORIES: PostCategory[] = ["유아동 독서 고민", "유아동 교육 고민", "자유게시판"];
export type PostSort = "latest" | "popular";

/** 글 목록(공지가 먼저, 한 쪽 20개). page 는 1부터 */
export function listPosts(params: { category?: PostCategory | null; sort?: PostSort; q?: string; page?: number } = {}): Promise<PostListResponse> {
  return apiRequest<PostListResponse>("/api/v1/kids/posts", {
    query: { category: params.category ?? undefined, sort: params.sort ?? "latest", q: params.q?.trim() || undefined, page: params.page ?? 1 },
  });
}

/** 글 상세(열 때 서버가 조회수를 센다, 회원당 한 번) */
export function getPost(postId: number | string): Promise<PostDetail> {
  return apiRequest<PostDetail>(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}`);
}

/** 글쓰기. kids_community 동의가 없으면 403 community_terms_required */
export function createPost(body: CreatePostRequest): Promise<PostDetail> {
  return apiRequest<PostDetail>("/api/v1/kids/posts", { method: "POST", body });
}

export function deletePost(postId: number | string): Promise<void> {
  return apiRequest<void>(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}`, { method: "DELETE" });
}

/** 좋아요 켜기·끄기(이미 그 상태여도 성공) */
export function setPostLike(postId: number | string, liked: boolean): Promise<LikeResponse> {
  return apiRequest<LikeResponse>(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}/like`, { method: liked ? "PUT" : "DELETE" });
}

/** 글 이미지 주소. 공개 URL 이 아니라 로그인 헤더(getAuthHeaders)를 붙여 받아야 한다 */
export function postImageUrl(postId: number | string): string {
  return apiUrl(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}/image`);
}

/** 댓글(오래된 순 커서). 내가 차단한 회원의 댓글은 빠진다 */
export function listComments(postId: number | string, params: { limit?: number; cursor?: number | null } = {}): Promise<CommentListResponse> {
  return apiRequest<CommentListResponse>(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}/comments`, {
    query: { limit: params.limit ?? 100, cursor: params.cursor ?? undefined },
  });
}

/** 댓글 전체(최대 maxPages 쪽) */
export async function listAllComments(postId: number | string, maxPages = 5): Promise<CommentItem[]> {
  const items: CommentItem[] = [];
  let cursor: number | null = null;
  for (let i = 0; i < maxPages; i++) {
    const res: CommentListResponse = await listComments(postId, { limit: 100, cursor });
    items.push(...res.items);
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }
  return items;
}

export function createComment(postId: number | string, content: string, parentId?: number | null): Promise<CommentItem> {
  return apiRequest<CommentItem>(`/api/v1/kids/posts/${encodeURIComponent(String(postId))}/comments`, {
    method: "POST",
    body: { content, parentId: parentId ?? null },
  });
}

export function deleteComment(commentId: number | string): Promise<void> {
  return apiRequest<void>(`/api/v1/kids/comments/${encodeURIComponent(String(commentId))}`, { method: "DELETE" });
}

export type CommunityImageType = "image/jpeg" | "image/png";
/** 서버 한도(5MB) */
export const COMMUNITY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** 이미지 올리기(파일 바이트 그대로, 멀티파트 아님) → 글쓰기에 넣을 imageKey */
export async function uploadCommunityImage(bytes: ArrayBuffer | Uint8Array, contentType: CommunityImageType): Promise<string> {
  const res = await apiRequest<ImageUploadResponse>("/api/v1/kids/community/images", { method: "POST", rawBody: bytes, contentType, timeoutMs: 60_000 });
  return res.imageKey;
}

/** 신고(글·댓글) 또는 문의 */
export function createReport(body: CreateReportRequest): Promise<ReportItem> {
  return apiRequest<ReportItem>("/api/v1/kids/reports", { method: "POST", body });
}

/** 글·댓글 작성자 차단(그 글·댓글은 서버가 자동 신고한다) */
export function blockAuthor(target: { postId: number } | { commentId: number }): Promise<void> {
  return apiRequest<void>("/api/v1/kids/blocks", { method: "POST", body: target });
}

export function listBlocks(): Promise<BlockListResponse> {
  return apiRequest<BlockListResponse>("/api/v1/kids/blocks");
}

export function unblock(blockId: number | string): Promise<void> {
  return apiRequest<void>(`/api/v1/kids/blocks/${encodeURIComponent(String(blockId))}`, { method: "DELETE" });
}

/** 첫 화면 팝업(없으면 popup: null). "하루 동안 보지 않기"는 기기에 저장한다 */
export function getCurrentPopup(): Promise<CurrentPopupResponse> {
  return apiRequest<CurrentPopupResponse>("/api/v1/kids/popups/current");
}
