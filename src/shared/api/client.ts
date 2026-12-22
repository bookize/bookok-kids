/**
 * openapi 계약(ApiPaths)으로 타입이 매겨진 bookok-api 호출.
 *
 *   api.get("/api/v1/kids/children/{child_id}/read-books", { path: { child_id }, query: { limit: 10 } })
 *
 * - 경로는 openapi 의 경로 템플릿 그대로만 쓸 수 있고(오타·없는 경로·없는 메서드는 타입 오류),
 *   경로 변수·쿼리·본문·응답 타입이 계약에서 정해진다. 문자열을 이어 붙여 주소를 만들지 않는다.
 * - 계약이 바뀌면 `node scripts/api/generate-types.mjs` 로 schema.ts 를 다시 만들면 어긋난 호출이 드러난다.
 * - 실제 전송·토큰·오류 처리는 apiRequest(@shared/lib/api)가 맡는다.
 */
import { apiRequest, apiUrl, fillPath, type ApiRequestOptions } from "@shared/lib/api";
import type { ApiPaths } from "./schema";

type Method = "get" | "post" | "put" | "patch" | "delete";
type ApiPath = keyof ApiPaths;

/** 그 메서드가 있는 경로만 */
export type PathsFor<M extends Method> = { [P in ApiPath]: M extends keyof ApiPaths[P] ? P : never }[ApiPath];

type Operation<P extends ApiPath, M extends Method> = M extends keyof ApiPaths[P] ? ApiPaths[P][M] : never;

/** 계약에서 오는 부분: 있는 것만 받는다(경로 변수·필수 본문은 필수) */
type ContractOptions<O> = (O extends { path: infer X } ? { path: X } : unknown) &
  (O extends { query: infer Q } ? { query: Q } : O extends { query?: infer Q } ? { query?: Q } : unknown) &
  (O extends { body: infer B } ? { body: B } : O extends { body?: infer B } ? { body?: B } : unknown) &
  (O extends { rawBody: { contentType: infer C } } ? { rawBody: Blob | ArrayBuffer | Uint8Array; contentType: C } : unknown);

/** 전송 옵션(로그인 여부·타임아웃 등). 메서드·주소·본문은 계약에서 정한다 */
type TransportOptions = Pick<ApiRequestOptions, "auth" | "signal" | "timeoutMs">;

export type CallOptions<O> = ContractOptions<O> & TransportOptions;

type ResponseOf<O> = O extends { response: infer R } ? R : void;

/** 계약의 쿼리 타입(함수 인자 타입을 손으로 적지 않도록) */
export type QueryOf<P extends ApiPath, M extends Method = "get"> = Operation<P, M> extends { query?: infer Q } ? NonNullable<Q> : never;
/** 계약의 본문 타입 */
export type BodyOf<P extends ApiPath, M extends Method = "post"> = Operation<P, M> extends { body?: infer B } ? NonNullable<B> : never;

/** 옵션이 꼭 필요한 호출(경로 변수·필수 본문·필수 쿼리)만 옵션을 필수로 받는다 */
type Args<O> = O extends { path: unknown } | { body: unknown } | { query: unknown } | { rawBody: unknown } ? [options: CallOptions<O>] : [options?: CallOptions<O>];

function call<M extends Method, P extends PathsFor<M>>(method: M, path: P, ...[options]: Args<Operation<P, M>>): Promise<ResponseOf<Operation<P, M>>> {
  const opts = (options ?? {}) as {
    path?: Record<string, string | number>;
    query?: ApiRequestOptions["query"];
    body?: unknown;
    rawBody?: ApiRequestOptions["rawBody"];
    contentType?: string;
  } & TransportOptions;
  return apiRequest<ResponseOf<Operation<P, M>>>(fillPath(path, opts.path), {
    method: method.toUpperCase() as ApiRequestOptions["method"],
    query: opts.query,
    body: opts.body,
    rawBody: opts.rawBody,
    contentType: opts.contentType,
    auth: opts.auth,
    signal: opts.signal,
    timeoutMs: opts.timeoutMs,
  });
}

/** 헤더를 붙여 따로 받는 주소(이미지 등). 경로는 계약의 GET 경로만 */
export function apiPathUrl<P extends PathsFor<"get">>(path: P, params: Operation<P, "get"> extends { path: infer X } ? X : never): string {
  return apiUrl(fillPath(path, params as Record<string, string | number>));
}

export const api = {
  get: <P extends PathsFor<"get">>(path: P, ...args: Args<Operation<P, "get">>) => call("get", path, ...args),
  post: <P extends PathsFor<"post">>(path: P, ...args: Args<Operation<P, "post">>) => call("post", path, ...args),
  put: <P extends PathsFor<"put">>(path: P, ...args: Args<Operation<P, "put">>) => call("put", path, ...args),
  patch: <P extends PathsFor<"patch">>(path: P, ...args: Args<Operation<P, "patch">>) => call("patch", path, ...args),
  delete: <P extends PathsFor<"delete">>(path: P, ...args: Args<Operation<P, "delete">>) => call("delete", path, ...args),
};
