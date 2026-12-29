/**
 * 키즈 커뮤니티·신고·차단·팝업 API (`/api/v1/kids/posts` 등).
 *
 * 작성자는 닉네임만 오고(회원 id 없음) 내 글·댓글은 `isMine`으로 구분한다.
 * 조회수는 상세를 열 때 서버가 세고, 좋아요는 PUT/DELETE 로 켜고 끈다(앱이 숫자를 올리지 않는다).
 * 차단은 서버에 저장되고, 차단한 회원의 글·댓글은 서버가 목록에서 뺀다.
 */
import type { ApiPaths, CommentItem, CommentListResponse, CreatePostRequest, CreateReportRequest } from "./schema";
import { api, apiPathUrl, type QueryOf } from "./client";

type PostListQuery = QueryOf<"/api/v1/kids/posts">;
export type PostCategory = CreatePostRequest["category"];
/** 글쓰기 카테고리 순서(값은 계약의 enum 으로 확인한다) */
export const POST_CATEGORIES = ["유아동 독서 고민", "유아동 교육 고민", "자유게시판"] as const satisfies readonly PostCategory[];
export type PostSort = NonNullable<PostListQuery["sort"]>;

type PostId = number | string;

/** 글 목록(공지가 먼저, 한 쪽 20개). page 는 1부터 */
export const listPosts = (params: { category?: PostCategory | null; sort?: PostSort; q?: string; page?: number } = {}) =>
  api.get("/api/v1/kids/posts", {
    query: { category: params.category ?? undefined, sort: params.sort ?? "latest", q: params.q?.trim() || undefined, page: params.page ?? 1 },
  });

/** 글 상세(열 때 서버가 조회수를 센다, 회원당 한 번) */
export const getPost = (postId: PostId) => api.get("/api/v1/kids/posts/{post_id}", { path: { post_id: postId } });

/** 글쓰기. kids_community 동의가 없으면 403 community_terms_required */
export const createPost = (body: CreatePostRequest) => api.post("/api/v1/kids/posts", { body });

export const deletePost = (postId: PostId) => api.delete("/api/v1/kids/posts/{post_id}", { path: { post_id: postId } });

/** 좋아요 켜기·끄기(이미 그 상태여도 성공) */
export const setPostLike = (postId: PostId, liked: boolean) =>
  liked ? api.put("/api/v1/kids/posts/{post_id}/like", { path: { post_id: postId } }) : api.delete("/api/v1/kids/posts/{post_id}/like", { path: { post_id: postId } });

/** 글 이미지 주소. 공개 URL 이 아니라 로그인 헤더(getAuthHeaders)를 붙여 받아야 한다 */
export const postImageUrl = (postId: PostId) => apiPathUrl("/api/v1/kids/posts/{post_id}/image", { post_id: postId });

/** 댓글(오래된 순 커서). 내가 차단한 회원의 댓글은 빠진다 */
export const listComments = (postId: PostId, query: QueryOf<"/api/v1/kids/posts/{post_id}/comments"> = {}) =>
  api.get("/api/v1/kids/posts/{post_id}/comments", { path: { post_id: postId }, query: { limit: 100, ...query } });

/** 댓글 전체(최대 maxPages 쪽) */
export async function listAllComments(postId: PostId, maxPages = 5): Promise<CommentItem[]> {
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

export const createComment = (postId: PostId, content: string, parentId?: number | null) =>
  api.post("/api/v1/kids/posts/{post_id}/comments", { path: { post_id: postId }, body: { content, parentId: parentId ?? null } });

export const deleteComment = (commentId: number | string) => api.delete("/api/v1/kids/comments/{comment_id}", { path: { comment_id: commentId } });

/** 서버가 받는 이미지 형식(계약의 요청 본문 종류) */
export type CommunityImageType = ApiPaths["/api/v1/kids/community/images"]["post"]["rawBody"]["contentType"];
/** 서버 한도(5MB) */
export const COMMUNITY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** 이미지 올리기(파일 바이트 그대로, 멀티파트 아님) → 글쓰기에 넣을 imageKey */
export async function uploadCommunityImage(bytes: ArrayBuffer | Uint8Array, contentType: CommunityImageType): Promise<string> {
  const res = await api.post("/api/v1/kids/community/images", { rawBody: bytes, contentType, timeoutMs: 60_000 });
  return res.imageKey;
}

/** 신고(글·댓글) 또는 문의 */
export const createReport = (body: CreateReportRequest) => api.post("/api/v1/kids/reports", { body });

/** 글·댓글 작성자 차단(그 글·댓글은 서버가 자동 신고한다) */
export const blockAuthor = (target: { postId: number } | { commentId: number }) => api.post("/api/v1/kids/blocks", { body: target });

export const listBlocks = () => api.get("/api/v1/kids/blocks");

export const unblock = (blockId: number | string) => api.delete("/api/v1/kids/blocks/{block_id}", { path: { block_id: blockId } });

/** 첫 화면 팝업(없으면 popup: null). "하루 동안 보지 않기"는 기기에 저장한다 */
export const getCurrentPopup = () => api.get("/api/v1/kids/popups/current");
