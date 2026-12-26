#!/usr/bin/env python3
"""Fetch the text typefaces into site/fonts/src/ (a folder that git ignores).

Each file is pinned to one commit of the Google Fonts repository and to one SHA-256. A file that is present with
the right hash is not fetched again. A file with a wrong hash is deleted and the run fails.

Look:   python3 -I tools/fonts/fetch-text.py                           says which files are missing; asks nobody
Run:    python3 -I tools/fonts/fetch-text.py --fetch                   fetches them
Repin:  python3 -I tools/fonts/fetch-text.py --fetch --print-hashes    (change COMMIT first, then copy the hashes)

All five families are under the SIL Open Font License 1.1 (the OFL.txt of each is fetched with it):
- Source Serif 4, by Frank Grießhammer for Adobe: reading text and headings.
- Source Sans 3, by Paul D. Hunt for Adobe: interface, labels and data; also Tamazight in Latin letters and
  polytonic Greek, which Source Serif 4 does not carry (tested 26 December 2026: it has no ɛ, ɣ, Ɛ, Ɣ).
- Noto Naskh Arabic, by Google: Arabic.
- Noto Sans Tifinagh, by Google: Tifinagh.
- Noto Serif Hebrew, by Google: Hebrew.
"""
from __future__ import annotations

import argparse
import hashlib
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT / "tools" / "lib"))
import guard  # noqa: E402

DEST = ROOT / "site" / "fonts" / "src"
USER_AGENT = "islam.museum research (https://islam.museum)"
REPO = "google/fonts"
COMMIT = "ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9"

# (local name, path in the repository, SHA-256)
FILES: list[tuple[str, str, str]] = [
    ("SourceSerif4-VF.ttf", "ofl/sourceserif4/SourceSerif4[opsz,wght].ttf", "97b2d4da6e3cb494b5a1e66ae176914d852ccabef49e0c02c0df25f3e39aca0b"),
    ("SourceSerif4-Italic-VF.ttf", "ofl/sourceserif4/SourceSerif4-Italic[opsz,wght].ttf", "15fbc7e4679489a501998c3669272637a6646388ef7e4bd77eebb5bf967a1f42"),
    ("OFL-SourceSerif4.txt", "ofl/sourceserif4/OFL.txt", "5f94c3fd3a23131a417ab5a0c8452de57e70c3cfb9f604d88241f7065ebf9fd9"),
    ("SourceSans3-VF.ttf", "ofl/sourcesans3/SourceSans3[wght].ttf", "042fe2cc0b933e328410d7acbd0aa6a1873dca5aef81875f4bc214b08825c7b9"),
    ("OFL-SourceSans3.txt", "ofl/sourcesans3/OFL.txt", "09746787287a289323b0ec3cff4d1a4a801331b82b7207c1e186f5d26619a392"),
    ("NotoNaskhArabic-VF.ttf", "ofl/notonaskharabic/NotoNaskhArabic[wght].ttf", "67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f"),
    ("OFL-NotoNaskhArabic.txt", "ofl/notonaskharabic/OFL.txt", "a7a5a25eb188bf1cd96982030d53e23c33485c69b1044a562254226857ee13af"),
    ("NotoSansTifinagh-Regular.ttf", "ofl/notosanstifinagh/NotoSansTifinagh-Regular.ttf", "b08755bdee9835ebbca1095460e36a9e2f3ae396919fd0fa2377d9b4a3388f7e"),
    ("OFL-NotoSansTifinagh.txt", "ofl/notosanstifinagh/OFL.txt", "030b53206585ee108e261d15e3674ea3f8969cd59bbeccbd0028027a0eb22d6a"),
    ("NotoSerifHebrew-VF.ttf", "ofl/notoserifhebrew/NotoSerifHebrew[wdth,wght].ttf", "93caef921360788dc3b0e32136bb26f16bc57717ec482d48fc7fd43820617165"),
    ("OFL-NotoSerifHebrew.txt", "ofl/notoserifhebrew/OFL.txt", "9b9fe028b5ba74d231659a1bbaf0ed09b11e759d1ca6a070999e16d151616b47"),
]


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description="The text typefaces: says which files are missing, and fetches them only with --fetch.")
    ap.add_argument("--fetch", action="store_true", help="ask the network for the files that are missing or have another hash")
    ap.add_argument("--print-hashes", action="store_true", help="with --fetch: fetch every file and print its hash, to pin another commit")
    args = ap.parse_args()
    if args.print_hashes and not args.fetch:
        ap.error("--print-hashes fetches every file: add --fetch")
    print_hashes = args.print_hashes
    if not args.fetch:
        missing = [name for name, _, want in FILES if not (DEST / name).exists() or sha256(DEST / name) != want]
        print(f"{len(FILES) - len(missing)} of {len(FILES)} files are there" + (f"; to fetch with --fetch: {', '.join(missing)}" if missing else ""))
        return 0
    DEST.mkdir(parents=True, exist_ok=True)
    failed = False
    for name, path, want in FILES:
        dest = DEST / name
        if dest.exists() and not print_hashes and sha256(dest) == want:
            continue
        url = f"https://raw.githubusercontent.com/{REPO}/{COMMIT}/{urllib.parse.quote(path)}"
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with guard.open_url(req, timeout=120) as res:
                data = res.read()
        except PermissionError as e:
            print(f"REFUSED {name}: {e}", file=sys.stderr)
            return 1
        got = hashlib.sha256(data).hexdigest()
        if print_hashes:
            print(f'{name}\t{got}')
        elif got != want:
            print(f"WRONG HASH {name}: expected {want}, got {got}", file=sys.stderr)
            failed = True
            continue
        dest.write_bytes(data)
        time.sleep(0.5)
    if failed:
        return 1
    if not print_hashes:
        print(f"{len(FILES)} files in {DEST.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
