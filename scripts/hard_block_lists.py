"""The lists of names that the screens of this folder use, read from a private file.

The museum names no listed organisation in any public file, so the lists are not in this repository. They stand in
one JSON file on the ground-work drive (or where HARD_BLOCK_LISTS points): a key for each screen, a pattern for each key.
Without that file a script stops: it never runs with an empty screen.
"""
import json, os, sys

PATH = os.environ.get("HARD_BLOCK_LISTS", "/Volumes/LaCie/country-museums/private/hard-block-lists.json")


def screen(key):
    try:
        with open(PATH, encoding="utf8") as f: pattern = json.load(f)[key]
    except (OSError, KeyError) as e:
        sys.exit(f"hard_block_lists: no list {key!r} in {PATH} ({type(e).__name__}); nothing is run without its screen")
    if len(pattern) < 40: sys.exit(f"hard_block_lists: the list {key!r} looks empty")
    return pattern
