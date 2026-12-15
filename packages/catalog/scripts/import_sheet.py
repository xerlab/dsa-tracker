#!/usr/bin/env python3
"""Build-time importer: Junior_Training_Sheet_V7.0.xlsx -> packages/catalog/data/jts-7.0.json.

Rules (data-model.md §1, PRD FR-1…8, FR-66, decisions G-3, G-7, G-8):
  * Keep every placement (1,158 rows) in sheet order; one problem identity per canonical code.
  * Never invent data: missing values stay null. The sheet is read-only.
  * Links come from HYPERLINK() formulas *and* from real cell hyperlinks.
  * Lessons are ordered groups of code-less rows whose link label starts with "Watch" (row position
    AND label, G-3); a YouTube URL alone never makes a lesson (e.g. D2 row 93 UVA 10448 is a problem).
  * Output is deterministic: same input -> byte-identical output (no timestamps).

Usage: python import_sheet.py [--sheet PATH] [--ratings PATH] [--out PATH]
Requires openpyxl (pinned in packages/catalog/requirements.txt).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter, OrderedDict

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
DEFAULT_SHEET = os.path.join(ROOT, "source-data", "Junior_Training_Sheet_V7.0.xlsx")
DEFAULT_OUT = os.path.join(ROOT, "packages", "catalog", "data", "jts-7.0.json")
DEFAULT_RATINGS = os.path.join(ROOT, "packages", "catalog", "data", "codeforces-ratings.json")

CATALOG_VERSION = "jts-7.0"
LEVELS = ["A", "B", "C1", "C2", "D1", "D2", "D3"]
HYPERLINK = re.compile(r'HYPERLINK\(\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\)', re.I)

# Row colour -> kind (FR-3), as the sheet's own Info legend (rows 59–62) defines it (Q-3 → H-7):
# bright green FF00FF00 = "easier level than the current sheet page". FFD9EAD3 has no meaning.
KIND_BY_FILL = {"FFEAD1DC": "knowledge", "FFD5A6BD": "knowledge_hard", "FF00FF00": "easier"}

# Topic family aliases (ROADMAP P1.1; prototype gen_problems.py).
FAMILY_ALIAS = {"impl": "implementation", "bf": "brute force", "datastructures": "data structures", "adhock": "adhoc"}
# Display labels: the approved copy from prototype/src/explore/Problems.tsx.
TOPIC_LABEL = {
    "adhoc": "Ad hoc", "math": "Math", "graph": "Graph", "dp": "DP", "geometry": "Geometry", "greedy": "Greedy",
    "implementation": "Implementation", "segment tree": "Segment tree", "brute force": "Brute force",
    "string processing": "Strings", "binary search": "Binary search", "data structures": "Data structures",
    "two pointers": "Two pointers", "backtrack": "Backtracking", "game theory": "Game theory", "rmq": "RMQ",
    "simulation": "Simulation", "bst": "BST", "search": "Search", "untagged": "Untagged",
}
UNTAGGED = "untagged"

# Judge from the code or URL, first match wins (same order as the prototype extraction).
JUDGES = [
    ("codeforces", "Codeforces"), ("CF", "Codeforces"), ("uva", "UVa"), ("UVA", "UVa"), ("spoj", "SPOJ"),
    ("SPOJ", "SPOJ"), ("poj", "POJ"), ("PKU", "POJ"), ("SRM", "TopCoder"), ("topcoder", "TopCoder"),
    ("codechef", "CodeChef"), ("hackerrank", "HackerRank"), ("atcoder", "AtCoder"), ("Live", "LiveArchive"),
    ("csacademy", "CSAcademy"),
]


def judge_of(code: str, url: str | None) -> str:
    s = f"{code or ''} {url or ''}"
    for key, judge in JUDGES:
        if key in s:
            return judge
    return "Other"


def canonical(code: str) -> str:
    """Stable identity: the code without spaces, upper-cased ('UVA 10168' -> 'UVA10168')."""
    return re.sub(r"\s+", "", code).upper()


def cell_link(cell) -> tuple[str | None, str | None]:
    """(text, url) from a HYPERLINK() formula or a real cell hyperlink; plain text has url None."""
    v = cell.value
    if v is None:
        return None, None
    if isinstance(v, str):
        m = HYPERLINK.search(v)
        if m:
            return m.group(2).strip(), m.group(1).strip()
        url = cell.hyperlink.target.strip() if cell.hyperlink and cell.hyperlink.target else None
        return v.strip(), url
    return str(v), None


def is_formula(cell) -> bool:
    return isinstance(cell.value, str) and HYPERLINK.search(cell.value) is not None


def is_youtube(url: str | None) -> bool:
    return bool(url) and ("youtube.com" in url or "youtu.be" in url)


def fill_of(cell) -> str | None:
    f = cell.fill
    if f is None or not f.fill_type:
        return None
    rgb = f.fgColor.rgb if f.fgColor is not None else None
    return rgb if isinstance(rgb, str) and rgb != "00000000" else None


def split_tags(raw: str | None) -> list[str]:
    return [t.strip().lower() for t in (raw or "").split(",")]


def family_of(raw: str | None) -> str:
    first = split_tags(raw)[0].split(" or ")[0].strip() if raw else ""
    first = FAMILY_ALIAS.get(first, first)
    return first or UNTAGGED


def is_note_or_na(tag: str) -> bool:
    """FR-66: bracketed author notes (incl. comma-split fragments) and 'NA' placeholders are not subtopics."""
    return "[" in tag or "]" in tag or re.fullmatch(r"na\W*", tag) is not None


def subtopics_of(raw: str | None) -> list[str]:
    out: list[str] = []
    for tag in split_tags(raw)[1:]:
        if tag and not is_note_or_na(tag) and tag not in out:
            out.append(tag)
    return out


def number(v):
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return int(v) if float(v).is_integer() else float(v)
    try:
        f = float(str(v).strip())
        return int(f) if f.is_integer() else f
    except ValueError:
        return None


def read_topics(wb) -> dict:
    """Topics tab: code (B) -> name (A), tags (N), category code (O), difficulty (P), quality (Q)."""
    ws = wb["Topics"]
    out = {}
    for r in range(7, 902):
        code, _ = cell_link(ws.cell(r, 2))
        if not code:
            continue
        key = canonical(code)
        if key in out:
            continue  # first row wins (deterministic)
        name, _ = cell_link(ws.cell(r, 1))  # one Topics name is a HYPERLINK() formula: keep its text
        out[key] = {
            "row": r,
            "name": name if name else None,
            "tags": ws.cell(r, 14).value if isinstance(ws.cell(r, 14).value, str) else None,
            "catCode": ws.cell(r, 15).value,
            "difficulty": number(ws.cell(r, 16).value),
            "quality": number(ws.cell(r, 17).value),
        }
    return out


def read_level(ws, level: str):
    placements, groups, notes = [], [], []
    pending: dict | None = None
    current_group: str | None = None
    for r in range(3, ws.max_row + 1):
        name_text, name_url = cell_link(ws.cell(r, 1))
        code, url = cell_link(ws.cell(r, 2))
        links = [(c, *cell_link(ws.cell(r, c))) for c in range(3, 14)]
        if not code and name_text and name_url and not is_youtube(name_url):
            code, url, name_text = name_text, name_url, None  # a code written in the name column
        if not code:
            watch = [(c, t, u) for (c, t, u) in links if u and is_youtube(u) and t and t.lower().startswith("watch")]
            if watch:
                if pending is None:
                    pending = {"id": f"{level}-L{len(groups) + 1}", "level": level, "videos": []}
                    groups.append(pending)
                for c, t, u in watch:
                    pending["videos"].append({"title": t, "url": u, "sourceRow": r, "sourceCol": c})
            else:
                yt = [(c, t, u) for (c, t, u) in links if u and is_youtube(u)]
                if yt:
                    notes.append({"level": level, "row": r, "kind": "unlabelled-video-row",
                                  "labels": [t for _, t, _ in yt]})
            continue
        if str(code).startswith("Sample"):
            continue
        if pending is not None:
            pending["beforeSeq"] = len(placements)
            current_group = pending["id"]
            pending = None
        videos = [(c, u) for (c, t, u) in links if u and is_youtube(u)]
        if videos:
            video_url = videos[0][1]
            video_source = "formula" if is_formula(ws.cell(r, videos[0][0])) else "hyperlink"
        elif is_youtube(url):
            video_url, video_source = url, ("formula" if is_formula(ws.cell(r, 2)) else "hyperlink")
        else:
            video_url, video_source = None, None
        resources = [{"label": t, "url": u} for (_, t, u) in links if u and not is_youtube(u)]
        kind_fill = fill_of(ws.cell(r, 1))
        placements.append({
            "level": level,
            "seq": len(placements),
            "sourceRow": r,
            "code": str(code).strip(),
            "name": name_text if name_text else None,
            "url": url if url and not is_youtube(url) else None,
            "fill": kind_fill,
            "kind": KIND_BY_FILL.get(kind_fill),
            "videoUrl": video_url,
            "videoSource": video_source,
            "resources": resources,
            "lessonGroup": current_group,
        })
        if is_youtube(url):
            notes.append({"level": level, "row": r, "kind": "code-links-to-youtube", "code": str(code).strip(),
                          "url": url})
    for g in groups:
        g.setdefault("beforeSeq", None)  # a group after the last problem attaches to nothing
    return placements, groups, notes


PACING_LINE = re.compile(r"level\s*(<=|>)\s*([\d.]+)\s*\(avg\s*(\d+)\s*min", re.I)


def read_pacing(wb) -> dict:
    """The FAQ tab's time-per-problem table (FR-31): '... level <= 2.5 (avg 20 min per problem)'."""
    ws = wb["FAQ"]
    for r in range(1, ws.max_row + 1):
        v = ws.cell(r, 1).value
        if not isinstance(v, str):
            continue
        rows = PACING_LINE.findall(v)
        if len(rows) >= 2:
            steps = [{"maxLevel": None if op == ">" else number(lv), "minutes": int(m)} for op, lv, m in rows]
            return {"sourceRow": r, "steps": steps}
    raise SystemExit("FAQ pacing table not found")


def load_ratings(path: str | None) -> dict:
    if not path or not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return data.get("ratings", {})


def cf_key(code: str) -> str | None:
    """'CF515-D2-C' -> '515C' (Codeforces contest + index). Other judges have no rating (FR-6)."""
    m = re.match(r"^CF(\d+)-D\d+-([A-Z]\d?)$", code.replace(" ", "").upper())
    return f"{m.group(1)}{m.group(2)}" if m else None


def build(sheet: str, ratings_path: str | None) -> OrderedDict:
    with open(sheet, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    wb = openpyxl.load_workbook(sheet)
    topics = read_topics(wb)
    ratings = load_ratings(ratings_path)

    placements, lesson_groups, notes = [], [], []
    for level in LEVELS:
        p, g, n = read_level(wb[level], level)
        placements += p
        lesson_groups += g
        notes += n

    problems: "OrderedDict[str, dict]" = OrderedDict()
    for gseq, pl in enumerate(placements):
        pl["globalSeq"] = gseq
        pid = canonical(pl["code"])
        pl["problemId"] = pid
        t = topics.get(pid)
        if pl["name"] is None and t and t["name"]:
            pl["name"] = t["name"]  # fill a missing name from the Topics tab (as the prototype did)
        if pid not in problems:
            key = cf_key(pl["code"]) if judge_of(pl["code"], pl["url"]) == "Codeforces" else None
            problems[pid] = OrderedDict([
                ("id", pid),
                ("code", pl["code"]),
                ("judge", judge_of(pl["code"], pl["url"])),
                ("topicsRow", t["row"] if t else None),
                ("tagsRaw", t["tags"] if t else None),
                ("family", family_of(t["tags"]) if t else UNTAGGED),
                ("subtopics", subtopics_of(t["tags"]) if t else []),
                ("difficulty", t["difficulty"] if t else None),
                ("quality", t["quality"] if t else None),
                ("catCode", t["catCode"] if t else None),
                ("cfRating", ratings.get(key) if key else None),
                ("placements", []),
            ])
        problems[pid]["placements"].append(gseq)

    families = Counter(problems[pl["problemId"]]["family"] for pl in placements)
    order = sorted(families, key=lambda f: (f == UNTAGGED, -families[f], f))
    topic_list = [OrderedDict([("id", f), ("label", TOPIC_LABEL.get(f, f.capitalize())), ("placements", families[f])])
                  for f in order]

    return OrderedDict([
        ("catalogVersion", CATALOG_VERSION),
        ("source", OrderedDict([
            ("file", os.path.basename(sheet)),
            ("sha256", sha),
            ("tabs", list(wb.sheetnames)),
            ("topicsTabRows", sum(1 for r in range(7, 902) if cell_link(wb["Topics"].cell(r, 2))[0])),
        ])),
        ("kindByFill", KIND_BY_FILL),
        ("pacing", read_pacing(wb)),
        ("levels", [OrderedDict([("id", L), ("seq", i), ("count", sum(1 for p in placements if p["level"] == L))])
                    for i, L in enumerate(LEVELS)]),
        ("topics", topic_list),
        ("lessonGroups", lesson_groups),
        ("placements", placements),
        ("problems", list(problems.values())),
        ("notes", notes),
    ])


def dump(catalog: OrderedDict) -> str:
    return json.dumps(catalog, ensure_ascii=False, indent=1) + "\n"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--sheet", default=DEFAULT_SHEET)
    ap.add_argument("--ratings", default=DEFAULT_RATINGS)
    ap.add_argument("--out", default=DEFAULT_OUT)
    args = ap.parse_args(argv)
    catalog = build(args.sheet, args.ratings)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as f:
        f.write(dump(catalog))
    lv = {l["id"]: l["count"] for l in catalog["levels"]}
    print(f"{CATALOG_VERSION}: {sum(lv.values())} placements {lv}, {len(catalog['problems'])} problems, "
          f"{sum(len(g['videos']) for g in catalog['lessonGroups'])} lesson videos in "
          f"{len(catalog['lessonGroups'])} groups -> {os.path.relpath(args.out, ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
