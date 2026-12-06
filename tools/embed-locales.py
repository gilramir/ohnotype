#!/usr/bin/env python3
"""Write a Geng module holding the game's translations.

The browser package has no HTTP yet, so the translations in locales/*.json
are built into the game: this writes `Locales.all`, each language's JSON as a
string, for I18Next.translationsDecoder.

    tools/embed-locales.py locales build/gen/Locales.geng
"""

import json
import pathlib
import sys


def geng_string(text):
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\t", "\\t") + '"'


def main():
    source, output = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    entries = []
    for path in sorted(source.glob("*.json")):
        text = json.dumps(json.loads(path.read_text(encoding="utf-8")), ensure_ascii=False)
        entries.append("{ language = %s, json = %s }" % (geng_string(path.stem), geng_string(text)))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        "module Locales exposing (all)\n\n"
        "{-| The translations, made from locales/*.json by tools/embed-locales.py. -}\n\n\n"
        "{-| Each language's translations, as JSON. -}\n"
        "all : Array { language : String, json : String }\n"
        "all =\n    [ " + "\n    , ".join(entries) + "\n    ]\n",
        encoding="utf-8",
    )


main()
