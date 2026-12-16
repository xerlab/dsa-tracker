"""Importer tests: determinism, freshness of the committed catalog, and the tag rules (FR-66).

Run: python -m unittest discover -s packages/catalog/scripts -p "test_*.py"
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import import_sheet as imp  # noqa: E402


# The sheet itself is not in the public repository (it is Dr. Mostafa Saad's file): the importer
# runs where a copy is in source-data/. Without it, the committed catalog is what ships.
HAS_SHEET = os.path.exists(imp.DEFAULT_SHEET)


@unittest.skipUnless(HAS_SHEET, "source-data/Junior_Training_Sheet_V7.0.xlsx is not here (kept out of the repo)")
class Determinism(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.first = imp.dump(imp.build(imp.DEFAULT_SHEET, imp.DEFAULT_RATINGS))

    def test_regenerating_twice_is_identical(self):
        second = imp.dump(imp.build(imp.DEFAULT_SHEET, imp.DEFAULT_RATINGS))
        self.assertEqual(self.first, second)

    def test_committed_catalog_is_up_to_date(self):
        with open(imp.DEFAULT_OUT, encoding="utf-8", newline="") as f:
            committed = f.read()
        self.assertTrue(committed == self.first,
                        "packages/catalog/data/jts-7.0.json is stale: run python packages/catalog/scripts/import_sheet.py")

    def test_builds_without_a_ratings_cache(self):
        offline = imp.build(imp.DEFAULT_SHEET, os.path.join(os.path.dirname(__file__), "no-such-file.json"))
        self.assertTrue(all(p["cfRating"] is None for p in offline["problems"]))
        self.assertEqual(len(offline["placements"]), 1158)


class TagRules(unittest.TestCase):
    def test_family_is_first_tag_with_aliases(self):
        self.assertEqual(imp.family_of("adhock, math"), "adhoc")
        self.assertEqual(imp.family_of("impl, strings"), "implementation")
        self.assertEqual(imp.family_of("bf"), "brute force")
        self.assertEqual(imp.family_of("datastructures, stack"), "data structures")
        self.assertEqual(imp.family_of("Graph or DP, dfs"), "graph")
        self.assertEqual(imp.family_of(None), "untagged")

    def test_subtopics_skip_notes_and_na(self):
        self.assertEqual(imp.subtopics_of("graph, DFS, [use scanf, fast io], NA, dfs, bfs"), ["dfs", "bfs"])
        self.assertEqual(imp.subtopics_of("math, NA."), [])

    def test_cf_key(self):
        self.assertEqual(imp.cf_key("CF515-D2-C"), "515C")
        self.assertEqual(imp.cf_key("CF 4-D2-D1"), "4D1")
        self.assertIsNone(imp.cf_key("UVA 10168"))


if __name__ == "__main__":
    unittest.main()
