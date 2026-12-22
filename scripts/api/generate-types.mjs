#!/usr/bin/env node
/**
 * bookok-api openapi.json → TypeScript 타입(src/shared/api/schema.ts) 생성.
 *
 *   node scripts/api/generate-types.mjs                 # https://api.bookok.kr/openapi.json 을 받아 생성
 *   node scripts/api/generate-types.mjs ./openapi.json  # 받아 둔 파일로 생성
 *
 * 키즈 앱이 부르는 경로(/api/v1/kids/* 중 관리자 제외, /api/v1/me*, /api/v1/books*)에서
 * 닿는 스키마만 만든다. 생성 파일은 손으로 고치지 않는다.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = resolve(ROOT, "src/shared/api/schema.ts");
const DEFAULT_URL = "https://api.bookok.kr/openapi.json";

const PATH_FILTER = (p) =>
  (p.startsWith("/api/v1/kids/") && !p.startsWith("/api/v1/kids/admin")) ||
  p === "/api/v1/me" ||
  p.startsWith("/api/v1/me/") ||
  p.startsWith("/api/v1/books");

/** 서버 내부 모듈 이름이 붙은 스키마는 앱에서 읽기 좋은 이름으로 바꾼다. */
const RENAME = {
  app__modules__kids__reading_goals__schemas__GoalItem: "KidsGoalItem",
  app__modules__kids__reading_goals__schemas__GoalListResponse: "KidsGoalListResponse",
};

async function loadSpec(arg) {
  if (arg && !/^https?:/.test(arg)) return JSON.parse(await readFile(resolve(arg), "utf8"));
  const res = await fetch(arg || DEFAULT_URL);
  if (!res.ok) throw new Error(`openapi.json 을 받지 못했다: HTTP ${res.status}`);
  return res.json();
}

const refName = (ref) => {
  const raw = ref.split("/").pop();
  return RENAME[raw] || raw;
};

function collectRefs(node, out) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach((n) => collectRefs(n, out));
  for (const [k, v] of Object.entries(node)) {
    if (k === "$ref" && typeof v === "string") out.add(v.split("/").pop());
    else collectRefs(v, out);
  }
}

function tsType(schema) {
  if (!schema || Object.keys(schema).length === 0) return "unknown";
  if (schema.$ref) return refName(schema.$ref);
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(" | ");
  const union = schema.anyOf || schema.oneOf;
  if (union) {
    const parts = [...new Set(union.map(tsType))];
    return parts.join(" | ");
  }
  switch (schema.type) {
    case "string":
      return "string";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "null":
      return "null";
    case "array": {
      const inner = tsType(schema.items);
      return /[ |]/.test(inner) ? `Array<${inner}>` : `${inner}[]`;
    }
    case "object": {
      if (schema.properties) return inlineObject(schema);
      const ap = schema.additionalProperties;
      return `Record<string, ${ap && typeof ap === "object" ? tsType(ap) : "unknown"}>`;
    }
    default:
      return "unknown";
  }
}

function propKey(k) {
  return /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
}

function inlineObject(schema) {
  const req = new Set(schema.required || []);
  const fields = Object.entries(schema.properties).map(([k, v]) => `${propKey(k)}${req.has(k) ? "" : "?"}: ${tsType(v)}`);
  return `{ ${fields.join("; ")} }`;
}

function doc(text, indent = "") {
  if (!text) return "";
  const lines = String(text).trim().split("\n");
  if (lines.length === 1) return `${indent}/** ${lines[0].replace(/\*\//g, "*\\/")} */\n`;
  return `${indent}/**\n${lines.map((l) => `${indent} * ${l.replace(/\*\//g, "*\\/")}`).join("\n")}\n${indent} */\n`;
}

function emitSchema(rawName, schema) {
  const name = RENAME[rawName] || rawName;
  let out = doc(schema.description);
  if (schema.properties) {
    const req = new Set(schema.required || []);
    out += `export interface ${name} {\n`;
    for (const [k, v] of Object.entries(schema.properties)) {
      out += doc(v.description, "  ");
      out += `  ${propKey(k)}${req.has(k) ? "" : "?"}: ${tsType(v)};\n`;
    }
    out += "}\n";
  } else {
    out += `export type ${name} = ${tsType(schema)};\n`;
  }
  return out;
}

async function main() {
  const spec = await loadSpec(process.argv[2]);
  const schemas = spec.components?.schemas || {};

  // 대상 경로에서 닿는 스키마를 모두 모은다(스키마 안의 $ref 도 따라간다).
  const reached = new Set();
  for (const [p, item] of Object.entries(spec.paths || {})) if (PATH_FILTER(p)) collectRefs(item, reached);
  const queue = [...reached];
  while (queue.length) {
    const n = queue.pop();
    const found = new Set();
    collectRefs(schemas[n], found);
    for (const f of found) if (!reached.has(f)) (reached.add(f), queue.push(f));
  }

  const names = [...reached].filter((n) => schemas[n]).sort((a, b) => (RENAME[a] || a).localeCompare(RENAME[b] || b));
  let body = `// 이 파일은 scripts/api/generate-types.mjs 가 만든다. 손으로 고치지 말고 스크립트를 다시 실행한다.\n`;
  body += `// 기준: bookok-api openapi.json (${spec.info?.title ?? ""} ${spec.info?.version ?? ""})\n\n`;
  body += names.map((n) => emitSchema(n, schemas[n])).join("\n");
  await writeFile(OUT, body);
  console.log(`${names.length}개 스키마 → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
