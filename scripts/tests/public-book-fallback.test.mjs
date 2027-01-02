// src/features/books/publicFallback.ts(키즈 도서 경로를 못 쓸 때의 공개 검색 대체) 단위 테스트.
// 타입만 import 하는 파일이라 typescript.transpileModule 로 변환해 그대로 불러온다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = await readFile(join(ROOT, "src/features/books/publicFallback.ts"), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { collectPublicBooks, publicQueryFor, shouldUsePublicFallback } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const book = (isbn13, sourceCategory = "국내도서-어린이") => ({ isbn13, sourceCategory });
const isKids = (b) => /어린이|유아|초등|청소년/.test(b.sourceCategory);

test("비로그인 거절(401·403)과 서버 장애(5xx)만 공개 검색으로 대체한다", () => {
  for (const status of [401, 403, 500, 502, 503]) assert.equal(shouldUsePublicFallback({ status }), true, String(status));
  // 요청 한도·네트워크 오류·잘못된 요청은 공개 경로를 더 불러도 나아지지 않는다
  for (const status of [0, 400, 404, 429]) assert.equal(shouldUsePublicFallback({ status }), false, String(status));
  assert.equal(shouldUsePublicFallback(new Error("x")), false);
  assert.equal(shouldUsePublicFallback(null), false);
});

test("성인 책이 섞이는 검색어와 연령 순위는 키즈 검색어로 바꾼다", () => {
  assert.equal(publicQueryFor({ query: "문학상" }), "어린이 문학상");
  assert.equal(publicQueryFor({ rankingAge: "child" }), "어린이");
  assert.equal(publicQueryFor({ rankingAge: "grade_5_6" }), "초등 고학년");
  assert.equal(publicQueryFor({ query: "칼데콧" }), "칼데콧");
  assert.equal(publicQueryFor({}), "");
});

test("여러 쪽을 쪽 순서대로 모으고 키즈 분류가 아닌 책과 중복을 뺀다", async () => {
  const pages = { 1: [book("a"), book("adult", "국내도서-소설/시/희곡")], 2: [book("b", "국내도서-유아"), book("a")], 3: [book("c", "국내도서-청소년")] };
  const books = await collectPublicBooks(async (page) => pages[page], isKids);
  assert.deepEqual(books.map((b) => b.isbn13), ["a", "b", "c"]);
});

test("일부 쪽만 실패하면 나머지로 보여주고, 모두 실패하면 오류를 던진다", async () => {
  const fail = new Error("down");
  const partial = await collectPublicBooks(async (page) => {
    if (page === 2) throw fail;
    return [book(`p${page}`)];
  }, isKids);
  assert.deepEqual(partial.map((b) => b.isbn13), ["p1", "p3"]);
  // 실패한 쪽이 있는데 남은 책이 없으면 빈 결과가 아니라 실패다(다시 시도를 보여준다)
  await assert.rejects(
    collectPublicBooks(async (page) => {
      if (page === 2) throw fail;
      return [book("adult", "국내도서-소설/시/희곡")];
    }, isKids),
    fail,
  );
  assert.deepEqual(await collectPublicBooks(async () => [], isKids), []);
  await assert.rejects(
    collectPublicBooks(async () => {
      throw fail;
    }, isKids),
    fail,
  );
});
