"""Book,ok 마케팅(marketing_auto/state.db) 및 문해력 문제은행 현황 읽기 전용 스냅샷 스크립트.

bookok-morning-shift 스킬의 product-planner · marketing-operator 워커가 사용한다.
DB나 시크릿 파일을 수정하거나 토큰/로그인 상태 원문을 절대 출력하지 않는다.
"""
from __future__ import annotations

import json
import os
import sqlite3
import sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parents[4]
STATE_DB = ROOT / "marketing_auto" / "state.db"
FLOW_STATE_JSON = ROOT / "marketing_auto" / "assets" / "flow_storage_state.json"
FLOW_STATE_B64 = ROOT / "marketing_auto" / "assets" / "flow_storage_state.b64.txt"
PASSAGES_JSON = ROOT / "scripts" / "literacy" / "data" / "passages.json"
WORDS_JSON = ROOT / "scripts" / "literacy" / "data" / "words.json"

LOOKBACK_DAYS = 14
STALE_FLOW_DAYS = 7


def table_exists(conn: sqlite3.Connection, name: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)
    ).fetchone()
    return row is not None


def get_columns(conn: sqlite3.Connection, name: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({name})").fetchall()
    return {r[1] for r in rows}


def check_flow_session() -> None:
    print("=== [1] Google Flow 세션 상태 (메타데이터 전용) ===")
    for label, path in [("flow_storage_state.json", FLOW_STATE_JSON), ("flow_storage_state.b64.txt", FLOW_STATE_B64)]:
        if not path.exists():
            print(f"- {label}: 없음 (미저장 또는 원격 Secret 전용)")
            continue
        stat = path.stat()
        mtime = datetime.fromtimestamp(stat.st_mtime)
        age_days = (datetime.now() - mtime).days
        warn = " ⚠️ 만료 위험(>7일 경과)" if age_days > STALE_FLOW_DAYS else " (정상 범위)"
        print(f"- {label}: 존재 ({stat.st_size} bytes, 수정: {mtime:%Y-%m-%d %H:%M}, {age_days}일 경과){warn}")


def inspect_state_db() -> None:
    print("\n=== [2] marketing_auto/state.db 스냅샷 (읽기 전용) ===")
    if not STATE_DB.exists():
        print("- state.db 없음 → 로컬 발행/성과 이력 없음")
        return

    mtime = datetime.fromtimestamp(STATE_DB.stat().st_mtime)
    age_days = (datetime.now() - mtime).days
    print(f"- 파일 기준일: {mtime:%Y-%m-%d %H:%M} ({age_days}일 전)")

    uri = f"file:{STATE_DB.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    try:
        tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()]
        print(f"- 테이블 목록: {', '.join(tables) if tables else '(없음)'}")

        if table_exists(conn, "published_posts"):
            cols = get_columns(conn, "published_posts")
            pub_col = "published_at" if "published_at" in cols else ("created_at" if "created_at" in cols else None)
            if pub_col:
                total_cnt, last_pub = conn.execute(
                    f"SELECT COUNT(*), MAX({pub_col}) FROM published_posts"
                ).fetchone()
                print(f"- 누적 발행(published_posts): 총 {total_cnt}건 (최근: {last_pub or '없음'})")
                since = (datetime.now() - timedelta(days=LOOKBACK_DAYS)).strftime("%Y-%m-%d")
                sel_cols = [c for c in ["format", "series", "style_mode", "title", pub_col] if c in cols]
                if sel_cols:
                    rows = conn.execute(
                        f"SELECT {', '.join(sel_cols)} FROM published_posts WHERE {pub_col} >= ? ORDER BY {pub_col} DESC LIMIT 10",
                        (since,),
                    ).fetchall()
                    print(f"- 최근 {LOOKBACK_DAYS}일 발행 ({len(rows)}건):")
                    for row in rows:
                        print("  * " + " | ".join(str(x) if x is not None else "-" for x in row))
            else:
                cnt = conn.execute("SELECT COUNT(*) FROM published_posts").fetchone()[0]
                print(f"- published_posts: {cnt}건")

        if table_exists(conn, "post_insights"):
            cols = get_columns(conn, "post_insights")
            if {"collected_at", "score"}.issubset(cols):
                ins_cnt, last_col, max_score = conn.execute(
                    "SELECT COUNT(*), MAX(collected_at), MAX(score) FROM post_insights"
                ).fetchone()
                print(f"- 성과 인사이트(post_insights): 총 {ins_cnt}건 (최근 수집: {last_col or '없음'}, 최고 점수: {max_score})")
                if "media_id" in cols and table_exists(conn, "published_posts"):
                    top_rows = conn.execute(
                        "SELECT p.title, p.series, i.score FROM post_insights i "
                        "LEFT JOIN published_posts p ON i.media_id = p.media_id "
                        "ORDER BY i.score DESC LIMIT 5"
                    ).fetchall()
                    for title, series, score in top_rows:
                        print(f"  * [{series or '-'}] {title or '(제목없음)'}: score={score}")
            else:
                cnt = conn.execute("SELECT COUNT(*) FROM post_insights").fetchone()[0]
                print(f"- post_insights: {cnt}건")

        if table_exists(conn, "pending_proposals"):
            cols = get_columns(conn, "pending_proposals")
            if "created_at" in cols:
                cnt, oldest, newest = conn.execute(
                    "SELECT COUNT(*), MIN(created_at), MAX(created_at) FROM pending_proposals"
                ).fetchone()
                print(f"- 텔레그램 승인 대기(pending_proposals): {cnt}건 (최초: {oldest or '-'}, 최신: {newest or '-'})")
            else:
                cnt = conn.execute("SELECT COUNT(*) FROM pending_proposals").fetchone()[0]
                print(f"- pending_proposals: {cnt}건")
    finally:
        conn.close()


def _load_list_items(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    if isinstance(data, dict):
        for key in ("items", "passages", "words", "data"):
            val = data.get(key)
            if isinstance(val, list):
                return [x for x in val if isinstance(x, dict)]
    return []


def inspect_literacy_pool() -> None:
    print("\n=== [3] 문해력 로컬 문제은행 현황 ===")
    passages = _load_list_items(PASSAGES_JSON)
    p_by_grade = Counter(str(p.get("grade_level", "?")) for p in passages)
    print(f"- passages.json: 총 {len(passages)}편 | 학년별: {dict(sorted(p_by_grade.items()))}")

    words = _load_list_items(WORDS_JSON)
    w_by_grade = Counter(str(w.get("grade_level", "?")) for w in words)
    w_by_type = Counter(str(w.get("question_type") or w.get("type") or "?") for w in words)
    w_by_status = Counter(str(w.get("status", "unknown")) for w in words)
    print(
        f"- words.json: 총 {len(words)}문항 | 학년별: {dict(sorted(w_by_grade.items()))} "
        f"| 유형별: {dict(sorted(w_by_type.items()))} | 상태별: {dict(w_by_status)}"
    )


def main() -> None:
    print(f"Book,ok 스냅샷 기준 시각: {datetime.now():%Y-%m-%d %H:%M:%S}")
    check_flow_session()
    inspect_state_db()
    inspect_literacy_pool()


if __name__ == "__main__":
    main()
