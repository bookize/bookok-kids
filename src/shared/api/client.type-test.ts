// 타입만 확인하는 파일(앱에서 가져오지 않는다). 계약과 어긋난 호출이 타입 오류가 되는지 tsc 로 확인한다.
import { api } from "./client";
export async function probe() {
  const a = await api.get("/api/v1/kids/children/{child_id}/read-books", { path: { child_id: "3" }, query: { limit: 5 } });
  a.items.map((x) => x.id);
  const b = await api.get("/api/v1/kids/children");
  b.map((c) => c.name);
  await api.post("/api/v1/kids/posts", { body: { category: "자유게시판", title: "t", content: "c" } });
  await api.delete("/api/v1/kids/scraps/{isbn13}", { path: { isbn13: "9781234567890" } });
  // @ts-expect-error 없는 경로
  await api.get("/api/v1/kids/nope");
  // @ts-expect-error 경로 변수 빠짐
  await api.get("/api/v1/kids/books/{isbn}");
  // @ts-expect-error 본문 필드 오타
  await api.post("/api/v1/kids/posts", { body: { category: "자유게시판", titel: "t", content: "c" } });
  // @ts-expect-error 메서드 없음
  await api.put("/api/v1/kids/children");
  // @ts-expect-error 쿼리 이름 오타
  await api.get("/api/v1/kids/posts", { query: { pgae: 1 } });
  await api.post("/api/v1/kids/community/images", { rawBody: new Uint8Array(1), contentType: "image/png" });
}
