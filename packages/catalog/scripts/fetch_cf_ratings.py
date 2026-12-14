"""Refresh the optional Codeforces ratings cache (FR-6) from the public problemset.problems API.

Run by hand, never during a build or test: builds and tests read the committed cache and work offline.
Keeps only the problems that the catalog contains. Then re-run import_sheet.py.

Usage: python packages/catalog/scripts/fetch_cf_ratings.py [--out PATH]
"""
import argparse
import json
import os
import sys
import urllib.request
from collections import OrderedDict
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(__file__))
import import_sheet as imp  # noqa: E402

API = "https://codeforces.com/api/problemset.problems"


def wanted_keys() -> set[str]:
    with open(imp.DEFAULT_OUT, encoding="utf-8") as f:
        catalog = json.load(f)
    return {k for p in catalog["problems"] if p["judge"] == "Codeforces" and (k := imp.cf_key(p["code"]))}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default=imp.DEFAULT_RATINGS)
    args = ap.parse_args(argv)

    req = urllib.request.Request(API, headers={"User-Agent": "dsa-tracker-catalog-build"})
    with urllib.request.urlopen(req, timeout=60) as r:
        body = json.load(r)
    if body.get("status") != "OK":
        raise SystemExit(f"Codeforces API: {body.get('status')} {body.get('comment', '')}")

    keys = wanted_keys()
    ratings = {}
    for p in body["result"]["problems"]:
        key = f"{p.get('contestId')}{p.get('index')}"
        if key in keys and isinstance(p.get("rating"), int):
            ratings[key] = p["rating"]

    out = OrderedDict([
        ("source", API),
        ("fetchedAt", datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")),
        ("note", "Optional cache (FR-6). Missing keys mean the problem has no rating on Codeforces."),
        ("requested", len(keys)),
        ("rated", len(ratings)),
        ("ratings", OrderedDict(sorted(ratings.items()))),
    ])
    with open(args.out, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(out, indent=1) + "\n")
    print(f"{len(ratings)} of {len(keys)} Codeforces problems rated -> {os.path.relpath(args.out, imp.ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
