#!/usr/bin/env python3
"""Write a Geng module holding the game's translations.

The browser package has no HTTP yet, so the translations in locales/*.json
are built into the game: this writes `Locales.all`, each language's JSON as a
string, for I18Next.translationsDecoder.

    tools/embed-locales.py locales build/gen/Locales.geng

It also checks the buttons' keys. A button's label marks its key with `&`
("&Play again" is P; "&&" is an `&` of its own), and the buttons on one
screen, listed in SCREENS, must each have one key and no two the same, in
every language. A translation that breaks that is refused, naming the screen.
"""

import itertools
import json
import pathlib
import sys


def geng_string(text):
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\t", "\\t") + '"'


# The buttons each screen shows together, by translation key: what
# game/src/Main.geng puts in its actions for each screen. A button that shows
# one of several labels (sound on or off) is a list of them, and every
# choice of them is checked.
SCREENS = {
    "paused": ["ui.goOn", "ui.menu", ["ui.keysOn", "ui.keysOff"], "ui.keyboard"],
    "shield down": ["ui.goOn", "ui.quit", "ui.keyboard"],
    "results": ["ui.again", "ui.next", "ui.menu", "ui.keyboard"],
    "keyboard": ["ui.close"],
    "players": ["ui.newPlayer", "ui.rename", "ui.delete", "ui.close"],
    "delete player": ["ui.delete", "ui.keep"],
    "menu": ["ui.player", ["ui.soundOn", "ui.soundOff"], ["ui.musicOn", "ui.musicOff"], ["ui.thaiLooped", "ui.thaiLoopless"], ["ui.keysOn", "ui.keysOff"], "ui.keyboard"],
}


def lookup(translations, key):
    value = translations
    for part in key.split("."):
        value = value.get(part) if isinstance(value, dict) else None
    return value


def access_keys(label):
    """The letters a label marks with &, lower-cased."""
    keys, i = [], 0
    while i < len(label):
        if label[i] == "&" and i + 1 < len(label):
            if label[i + 1] != "&":
                keys.append(label[i + 1].lower())
            i += 2
        else:
            i += 1
    return keys


def check_keys(language, translations):
    problems = []
    for screen, buttons in SCREENS.items():
        choices = [b if isinstance(b, list) else [b] for b in buttons]
        for labels in set(itertools.product(*choices)):
            problems.extend(check_screen(language, translations, screen, labels))
    return sorted(set(problems))


def check_screen(language, translations, screen, labels):
    problems = []
    seen = {}
    for key in labels:
        label = lookup(translations, key)
        if not isinstance(label, str):
            problems.append(f"{language}: {key} is missing")
            continue
        marked = access_keys(label)
        if len(marked) != 1:
            problems.append(f"{language}: {key} ({label!r}) should mark one key with &, and marks {len(marked)}")
            continue
        if marked[0] in seen:
            problems.append(f"{language}: on the {screen} screen, {key} and {seen[marked[0]]} both use {marked[0]!r}")
        seen[marked[0]] = key
    return problems


def main():
    source, output = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    entries, problems = [], []
    for path in sorted(source.glob("*.json")):
        translations = json.loads(path.read_text(encoding="utf-8"))
        problems.extend(check_keys(path.stem, translations))
        text = json.dumps(translations, ensure_ascii=False)
        entries.append("{ language = %s, json = %s }" % (geng_string(path.stem), geng_string(text)))
    if problems:
        sys.exit("The buttons' keys in the translations:\n  " + "\n  ".join(problems))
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
