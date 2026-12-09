#!/usr/bin/env python3
"""Write a Geng module holding the word books, for the tests only.

The game loads its word books (site/books/*.json) when a course needs one;
the tests have no files to load, so this writes `BookFiles`, each book's
JSON as a string, and the tests check every word in them.

    tools/embed-books.py site/books core/tests/gen/BookFiles.geng
"""

import pathlib
import sys


def geng_string(text):
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\t", "\\t") + '"'


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    books = sorted(pathlib.Path(sys.argv[1]).glob("*.json"))
    out = pathlib.Path(sys.argv[2])
    lines = [
        "module BookFiles exposing (" + ", ".join(b.stem for b in books) + ")",
        "",
        "{-| The word books' JSON, written by tools/embed-books.py for the tests. -}",
        "",
    ]
    for b in books:
        # one line, without the indentation, to keep the module small
        text = " ".join(line.strip() for line in b.read_text(encoding="utf-8").splitlines())
        lines += ["", f"{b.stem} : String", f"{b.stem} =", "    " + geng_string(text), ""]
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
