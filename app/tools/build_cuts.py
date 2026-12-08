"""work/mock-score/cuts/*.json(원본 수집, 로컬 전용) → app/src/data/mock-cuts.json(검수 끝난 앱 데이터).

2026-12-08 사용자 결정: 학평은 공식 등급컷이 없어 '공식'을 쓰지 않음(EBSi 확정컷도 분석), 다른 업체 확정컷과 시험일 7일 뒤 갱신된 업체 표는 '분석'(kind analysis), 시험 당일 가채점은 '예상', 블로그 출처는 뺌, 나머지 전부 승인.
새 학평 표를 cuts/에 넣고 `python app/tools/build_cuts.py <검수일 YYYY-MM-DD>`로 다시 만든다.
"""
import glob
import re
from datetime import date
import json
import os
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "work", "mock-score", "cuts")
OUT = os.path.join(ROOT, "app", "src", "data", "mock-cuts.json")


def complete(s):
    """1~8등급 원점수가 모두 있는 과목만(빈 칸이 있으면 등급 읽기가 틀어져요)."""
    raws = {r["grade"]: r.get("raw") for r in s.get("rows", [])}
    return all(raws.get(g) is not None for g in range(1, 9))


def after_release(as_of, exam_date):
    """기준 시각이 시험일보다 7일 이상 뒤면 성적 발표 뒤 갱신값 = 분석(2026-12-08 사용자 결정: 2026 고2 업체 표)."""
    m = re.match(r"(\d{4})[.-](\d{2})[.-](\d{2})", (as_of or "").strip())
    if not m or not exam_date:
        return False
    return (date(*map(int, m.groups())) - date.fromisoformat(exam_date)).days >= 7


def convert(path, reviewed_at):
    d = json.load(open(path, encoding="utf-8"))
    key = os.path.basename(path)[:-5]
    tables, seen = [], set()
    # 같은 업체 · 같은 종류 표가 여럿이면 과목이 가장 많은 것 하나만(예: 2025-10 EBSi 예상 두 시점)
    for t in sorted(d["tables"], key=lambda t: -len(t.get("subjects", {}))):
        if "블로그" in t["provider"]:
            continue
        official = False  # 학평은 교육청 공식 등급컷이 없어요(2026-12-08 사용자 확인). EBSi 확정컷도 분석
        provider = "EBSi(가채점)" if t["provider"] == "EBSi" and t["kind"] == "expected" else t["provider"]
        if provider in seen:
            continue
        subjects = {k: {"absolute": bool(s.get("absolute")),
                        "rows": [{"grade": r["grade"], "raw": r["raw"], "std": r.get("std"), "pct": r.get("pct")} for r in sorted(s["rows"], key=lambda r: r["grade"]) if r["grade"] <= 8]}
                    for k, s in t.get("subjects", {}).items() if complete(s)}
        if not subjects:
            continue
        seen.add(provider)
        tables.append({"id": f"cut-{key}-{provider}", "source": f"{t['provider']} · {t.get('source_title') or ''} {t.get('source_url') or ''}".strip(),
                       "review_status": "verified", "provider": provider, "kind": "official" if official else "analysis" if t["kind"] == "official" or after_release(t.get("as_of"), d.get("exam_date")) else "expected",
                       "source_url": t.get("source_url"), "source_title": t.get("source_title"), "as_of": t.get("as_of"),
                       "reviewed_at": reviewed_at, "subjects": subjects})
    return {"exam": d["exam"], "tables": tables} if tables else None


def main():
    reviewed_at = sys.argv[1] if len(sys.argv) > 1 else "2026-12-08"
    out = [c for f in sorted(glob.glob(os.path.join(SRC, "*.json"))) if os.path.basename(f) != "review.json" for c in [convert(f, reviewed_at)] if c]
    for c in out:  # self-check: 시험마다 공식은 하나 이하, 업체 이름은 겹치지 않음
        assert sum(t["kind"] == "official" for t in c["tables"]) <= 1, c["exam"]
        assert not [p for p, n in Counter(t["provider"] for t in c["tables"]).items() if n > 1], c["exam"]
    json.dump(out, open(OUT, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
    for c in out:
        print(c["exam"], [(t["provider"], t["kind"], len(t["subjects"])) for t in c["tables"]])


if __name__ == "__main__":
    main()
