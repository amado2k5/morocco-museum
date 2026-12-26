"""Step 1 of the islam.museum ingest (tools/ingest/im_export.py) on records of its own. Run:
python3 -I tests/im/test_im_export.py

No drive, no clone of islam.museum and no PyYAML is needed: the records here are Python values, and the one test of
the reader builds a small git repository in a temporary folder.
"""
import datetime
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "ingest"))
import im_export  # noqa: E402


class Copy(unittest.TestCase):
    def test_a_map_of_languages_keeps_english_and_arabic(self):
        got = im_export.compact({"label": {"en": "Reedtown", "ar": "قصب", "tr": "süpürge"}, "wings": ["x"], "note": {"fr": "seul"},
                                 "born": {"edtf": datetime.date(1900, 1, 2)}})
        self.assertEqual(got, {"label": {"en": "Reedtown", "ar": "قصب"}, "note": {"fr": "seul"}, "born": {"edtf": "1900-01-02"}})

    def test_every_citation_is_found_and_the_quran_is_no_source_record(self):
        rec = {"sources": ["source/a"], "relations": [{"target": "place/x", "sources": ["source/b"]}],
               "summary": {"en": "Text {cite:c p. 2} and {cite:quran 2:1}."}}
        self.assertEqual(im_export.cited(rec), {"source/a", "source/b", "source/c"})

    def test_the_links_of_a_record_and_of_its_text(self):
        rec = {"relations": [{"target": "place/x"}, {"type": "about"}], "patron": "person/p", "location": {"lat": 1},
               "authors": ["person/a", {"id": "person/b"}], "summary": {"en": "In [[place/y|Y]]."}}
        self.assertEqual(im_export.linked(rec), {"place/x", "place/y", "person/p", "person/a", "person/b"})

    def test_a_target_has_its_label_its_status_and_its_identifiers(self):
        got = im_export.target("place/x", {"label": {"en": "X", "fr": "Y"}, "status": {"review": "draft"}, "external_ids": {"geonames": 12, "list": [1]}})
        self.assertEqual(got, {"id": "place/x", "label": {"en": "X"}, "status": "draft", "ext": {"geonames": "12"}})

    def test_the_commit_is_a_row_of_the_table_of_versions(self):
        commit, day = im_export.known_commit()
        self.assertRegex(commit, r"^[0-9a-f]{11}$")
        self.assertRegex(day, r"^\d{4}-\d\d-\d\d$")


class Reader(unittest.TestCase):
    def test_a_record_is_read_at_the_commit_and_not_from_the_working_tree(self):
        with tempfile.TemporaryDirectory() as d:
            env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_SYSTEM": os.devnull}
            git = lambda *a: subprocess.run(["git", "-C", d, "-c", "user.name=t", "-c", "user.email=t@example.org", *a], check=True, capture_output=True, text=True, env=env).stdout
            git("init", "-q")
            file = Path(d) / "data" / "place" / "x.yaml"
            file.parent.mkdir(parents=True)
            file.write_text("label: قصب\n", encoding="utf8")
            git("add", "-A")
            git("commit", "-q", "-m", "one")
            commit = git("rev-parse", "HEAD").strip()
            file.write_text("label: changed\n", encoding="utf8")
            got = im_export.read_blobs(d, commit, ["place/x", "place/none"])
            self.assertEqual(got, {"place/x": "label: قصب\n", "place/none": None})
            self.assertEqual(file.read_text(encoding="utf8"), "label: changed\n")


if __name__ == "__main__":
    unittest.main()
