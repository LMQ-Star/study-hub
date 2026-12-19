# -*- coding: utf-8 -*-
"""把解剖学原始 data.js 转为 study-hub 共用题库结构。

用法: python tools/convert_anatomy.py <raw data.js> <out data.js>

保留原始 3197 题、347 道资料原题和 6 段模拟卷；把 248 道名词题
合成为 245 条词条；把 12 节教材补充拆成 109 个教材知识点。
"""
import json
import sys
from collections import OrderedDict

TYPE_ORDER = ["single", "multi", "judge", "fill", "term", "short", "material"]


def read_raw(path):
    raw = open(path, "rb").read()
    i = raw.find(b"window.__DATA__")
    if i < 0:
        raise SystemExit("window.__DATA__ not found")
    j = raw.find(b"=", i)
    text = raw[j + 1:].decode("utf-8").strip().rstrip(";")
    return json.loads(text)


def build_terms(items):
    by_name = OrderedDict()
    for q in items:
        if q.get("type") != "term":
            continue
        name = str(q.get("stem") or "").strip()
        definition = str(q.get("ans") or "").strip()
        if not name or not definition:
            continue
        old = by_name.get(name)
        if old is None:
            by_name[name] = {
                "name": name,
                "definition": definition,
                "source": str(q.get("source") or ""),
                "chapter": str(q.get("chapter") or ""),
                "origin": str(q.get("origin") or ""),
                "explain": str(q.get("explain") or ""),
            }
        elif len(definition) > len(old["definition"]):
            old["definition"] = definition
            old["source"] = str(q.get("source") or old["source"])
            old["chapter"] = str(q.get("chapter") or old["chapter"])
            old["origin"] = str(q.get("origin") or old["origin"])
            old["explain"] = str(q.get("explain") or old["explain"])

    terms = []
    for idx, (name, t) in enumerate(by_name.items(), 1):
        terms.append({
            "id": "anat-term-%03d" % idx,
            "name": name,
            "aliases": [],
            "definition": t["definition"],
            "category": "formal",
            "source": t["source"],
            "chapter": t["chapter"],
            "note": t["explain"],
        })
    return terms


def build_notes(notes):
    out = []
    section_index = 0
    for i, n in enumerate(notes):
        source = str(n.get("source") or "")
        if "教材补充" in source:
            points = []
            for line in str(n.get("body") or "").splitlines():
                line = line.strip()
                if not line.startswith("•"):
                    continue
                body = line.lstrip("•").strip()
                if not body:
                    continue
                title = body.split("：")[0][:28] or body[:28]
                points.append({
                    "id": "kp-%d-%d" % (section_index, len(points)),
                    "title": title,
                    "body": body,
                })
            for p in points:
                out.append({
                    "id": p["id"],
                    "title": p["title"],
                    "body": p["body"],
                    "chapter": str(n.get("title") or "教材补充"),
                    "source": source,
                    "kind": "textbook",
                    "custom": False,
                })
            section_index += 1
        else:
            out.append({
                "id": "mem-%03d" % i,
                "title": str(n.get("title") or ""),
                "body": str(n.get("body") or ""),
                "chapter": str(n.get("chapter") or ""),
                "source": source,
                "kind": "memory",
                "custom": False,
            })
    return out


def build_items(items):
    out = []
    for q in items:
        x = dict(q)
        t = x.get("type") if x.get("type") in TYPE_ORDER else "single"
        x["type"] = t
        x["explanation"] = str(x.get("explain") or x.get("explanation") or "")
        x["origin"] = str(x.get("origin") or "人工拓展")
        x["keywords"] = []
        x["accepted"] = [str(x.get("ans") or "")] if t == "fill" and x.get("ans") else []
        x["points"] = []
        x["period"] = str(x.get("period") or "")
        x["topic"] = str(x.get("topic") or x.get("chapter") or "")
        out.append(x)
    return out


def main():
    if len(sys.argv) < 3:
        raise SystemExit("usage: convert_anatomy.py <raw data.js> <out data.js>")
    d = read_raw(sys.argv[1])
    meta = d.get("meta") or {}
    items = build_items(d.get("items") or [])
    terms = build_terms(items)
    notes = build_notes(d.get("notes") or [])
    textbook = [n for n in notes if n["kind"] == "textbook"]
    source_count = sum(1 for x in items if x["origin"] == "资料原题")
    result = {
        "meta": {
            "title": "人体解剖学",
            "brand": "解剖刷题",
            "school": "南华大学",
            "grade": "沛沛专属",
            "major": "",
            "profileText": "沛沛专属",
            "course": "人体解剖学",
            "scope": "系统解剖学 · 期末复习",
            "textbook": str(meta.get("book") or "《人体解剖学》（第5版）"),
            "target": 40,
            "examDate": "2026-12-23",
            "dailyQuestions": 20,
            "dailyMinutes": 30,
            "version": str(meta.get("version") or "2.0"),
            "dataStatus": "ready",
            "dataStatusText": "已导入南华课程资料、题库和 12 节教材要点；自动拓展题仅作辅助，默认刷 347 道资料原题。",
            "reportPath": "",
            "note": "人体解剖学复习：默认按系统刷资料原题，每组 20 题，显示本组用时。",
        },
        "items": items,
        "terms": terms,
        "notes": notes,
        "timeline": [],
        "comparisons": [],
        "cards": [],
        "mock": d.get("mock"),
        "sources": [],
    }
    out = "window.__DATA__ = " + json.dumps(result, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(sys.argv[2], "w", encoding="utf-8", newline="\n").write(out)
    print(json.dumps({
        "items": len(items),
        "source": source_count,
        "terms": len(terms),
        "notes": len(notes),
        "textbookPoints": len(textbook),
        "sections": len(set(n["chapter"] for n in textbook)),
        "bytes": len(out.encode("utf-8")),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
