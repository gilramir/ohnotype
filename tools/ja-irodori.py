#!/usr/bin/env python3
"""Write the Irodori courses' word book, site/books/ja.json, from Irodori's
word list.

    tools/ja-irodori.py data/ja site/books/ja.json

The list is data/ja/wordlist_all.xlsx, the vocabulary of the three books of
いろどり 生活の日本語 (Irodori: Japanese for Life in Japan), the Japan
Foundation, downloaded from https://www.irodori.jpf.go.jp/resources.html.
It is read with the standard library alone (an xlsx is a zip of XML).

Each row is a word: its written form (見出し), its reading (読み), its
English (英訳), its part of speech, the book and lesson (部, 課), the
activity in the lesson (活動), and two marks: 再, a word met in an earlier
lesson, and 参, a word for reference only.

  - 参 words are left out.
  - 再 words go in their lesson's review only.
  - A lesson (a unit of the courses) is cut into lessons of about
    WORDS_PER_LESSON words, along its activities where it can be.

Entries are cleaned for typing:

  - An example after a space (`かける　（壁にかける）`) is dropped, but a
    word written `～…` is replaced by its example (`～月　（12月）` is 12月),
    and its English by the English of the example (`month of the year (e.g.
    12th month = December)` is `12th month = December`); one with no
    example, or an example with ～ in it, is left out.
  - An optional ending (`安全（な）`, `加熱（する）`, `置いて（ください）`)
    is dropped; a greeting keeps it (`おはよう（ございます）` is
    おはようございます).
  - `来る／来ます` is two words.
  - Punctuation and spaces go (`じゃあ、また` is じゃあまた).
  - data/ja/irodori-fixes.tsv mends what the list gets wrong, by hand.

A word is written as `Furigana` reads it: `お弁当|べんとう|obento (lunch
box)`, a reading for each run of characters that are not kana, found by
matching the kana around them. A word whose reading does not match is left
out, and named.
"""

import json
import pathlib
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

WORDS_PER_LESSON = 20
MOST_PER_LESSON = 26
FEWEST_PER_LESSON = 8

BOOKS = {"入門": "starter", "初級1": "elementary1", "初級2": "elementary2"}

# greetings and set phrases keep the words in brackets; other words drop them
KEPT_OPTIONAL = {"ございます", "でした", "なさい", "どうぞ", "どうも"}

PUNCTUATION = "、。？！?!…・,.「」『』　 ~"

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def read_xlsx(path):
    """The first sheet's rows, as lists of cell values (strings, or None)."""
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", NS):
                # the text and rich-text runs, not the phonetic guides (rPh)
                texts = si.findall("m:t", NS) + si.findall("m:r/m:t", NS)
                shared.append("".join(t.text or "" for t in texts))
        sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in sheet.find("m:sheetData", NS).findall("m:row", NS):
        cells = {}
        for c in row.findall("m:c", NS):
            ref = c.get("r")
            col = 0
            for ch in re.match(r"[A-Z]+", ref).group(0):
                col = col * 26 + ord(ch) - 64
            kind = c.get("t")
            if kind == "s":
                value = shared[int(c.find("m:v", NS).text)]
            elif kind == "inlineStr":
                value = "".join(t.text or "" for t in c.iter("{%s}t" % NS["m"]))
            else:
                v = c.find("m:v", NS)
                value = v.text if v is not None else None
            cells[col - 1] = value
        width = max(cells) + 1 if cells else 0
        rows.append([cells.get(i) for i in range(width)])
    return rows


def is_kana(c):
    return "ぁ" <= c <= "ゖ" or "ァ" <= c <= "ヺ" or c == "ー"


def to_hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


def normalize(text):
    """Full-width brackets and slashes as the list mostly writes them, and
    no stray spaces at the ends."""
    text = (text or "").replace("(", "（").replace(")", "）").replace("/", "／")
    text = text.replace("〜", "～")
    return text.strip().strip("　")


def clean(written, reading, pos):
    """The words an entry makes, as (written, reading) pairs, or none, and
    whether they are a ～ word's example."""
    written = normalize(written)
    reading = normalize(reading) or written
    example = False

    # an example after a space: the word, or the example for a ～ word
    example_w = re.match(r"^(.*?)[　 ]+（(.*)）$", written)
    if example_w:
        example_r = re.match(r"^(.*?)[　 ]+（(.*)）$", reading)
        head_w, ex_w = example_w.group(1), example_w.group(2)
        head_r, ex_r = (example_r.group(1), example_r.group(2)) if example_r else (reading, "")
        if "～" in head_w:
            if not ex_w or "～" in ex_w:
                return [], False
            written, reading = ex_w, ex_r or ex_w
            example = True
        else:
            written, reading = head_w, head_r

    if "～" in written:
        return [], False

    # 来る／来ます: two words
    ws = written.split("／")
    rs = reading.split("／")
    if len(rs) != len(ws):
        rs = [reading] * len(ws) if len(rs) == 1 else rs[: len(ws)]
    pairs = []
    for w, r in zip(ws, rs):
        w = optional(w, pos)
        r = optional(r, pos)
        w = "".join(c for c in w if c not in PUNCTUATION)
        r = "".join(c for c in r if c not in PUNCTUATION)
        if w:
            pairs.append((w, r or w))
    return pairs, example


def example_meaning(meaning):
    """The English of a ～ word's example: `around 10 minutes` of `around ～
    (e.g. around 10 minutes)`; the meaning as it is if it gives none."""
    m = re.search(r"\(e\.g\.\s*(.+?)\)\s*$", meaning or "")
    return m.group(1) if m else meaning


def optional(text, pos):
    """A word with its part in brackets kept (a greeting's) or dropped."""

    def keep_or_drop(m):
        inner = m.group(1)
        return inner if (pos == "Exp" and inner in KEPT_OPTIONAL) else ""

    return re.sub(r"（([^）]*)）", keep_or_drop, text)


def align(written, reading):
    """The readings of the runs of characters that are not kana, or None if
    the kana around them do not match the reading."""
    runs = re.findall(r"[ぁ-ゖァ-ヺー]+|[^ぁ-ゖァ-ヺー]+", written)
    if all(all(is_kana(c) for c in run) for run in runs):
        return [] if to_hiragana(written) == to_hiragana(reading) else None
    pattern = "".join(
        "(" + re.escape(to_hiragana(run)) + ")" if is_kana(run[0]) else "(.+?)" for run in runs
    )
    target = to_hiragana(reading)
    found = set()
    for p in (pattern, pattern.replace("(.+?)", "(.+)")):
        m = re.fullmatch(p, target)
        if m:
            found.add(m.groups())
    if len(found) != 1:
        return None
    groups = found.pop()
    # the reading's own kana (katakana stays katakana)
    out = []
    pos = 0
    for run, g in zip(runs, groups):
        piece = reading[pos : pos + len(g)]
        pos += len(g)
        if not is_kana(run[0]):
            out.append(piece)
    return out


def entry(written, reading, meaning):
    readings = align(written, reading)
    if readings is None:
        return None
    meaning = " ".join((meaning or "").replace("|", "/").split())
    return written + "|" + " ".join(readings) + "|" + meaning


def read_fixes(path):
    """Hand fixes: a written form and reading as the list has them, and what
    to put instead (`-` to leave the word out)."""
    fixes = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip() or line.startswith("#"):
                continue
            cols = line.split("\t")
            fixes[(cols[0], cols[1])] = None if cols[2] == "-" else (cols[2], cols[3] if len(cols) > 3 else cols[2])
    return fixes


def split_lesson(activities):
    """A lesson's words, in activities, cut into lessons: activities join
    while they are small, and a large one is cut into even pieces."""
    pieces = []
    for words in activities:
        if len(words) > MOST_PER_LESSON:
            n = -(-len(words) // WORDS_PER_LESSON)
            size = -(-len(words) // n)
            pieces.extend(words[i : i + size] for i in range(0, len(words), size))
        else:
            pieces.append(words)
    lessons = []
    for words in pieces:
        if lessons and (len(lessons[-1]) < FEWEST_PER_LESSON or len(words) < FEWEST_PER_LESSON) and len(lessons[-1]) + len(words) <= MOST_PER_LESSON:
            lessons[-1] = lessons[-1] + words
        else:
            lessons.append(list(words))
    # a short last piece joins the one before, if there is one
    if len(lessons) > 1 and len(lessons[-1]) < FEWEST_PER_LESSON:
        last = lessons.pop()
        lessons[-1] = lessons[-1] + last
    return lessons


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    data = pathlib.Path(sys.argv[1])
    out = pathlib.Path(sys.argv[2])
    rows = read_xlsx(data / "wordlist_all.xlsx")
    header, rows = rows[0], rows[1:]
    col = {name.split("\n")[0]: i for i, name in enumerate(header) if name}
    fixes = read_fixes(data / "irodori-fixes.tsv")

    def get(row, name):
        i = col[name]
        return row[i] if i < len(row) else None

    lessons = {}
    left_out = []
    for row in sorted(rows, key=lambda r: int(get(r, "「ことばリスト」順") or 0)):
        if get(row, "参考語彙") == "参" or not get(row, "部") or not get(row, "見出し"):
            continue
        written, reading = normalize(get(row, "見出し")), normalize(get(row, "読み"))
        if (written, reading) in fixes:
            fix = fixes[(written, reading)]
            if fix is None:
                continue
            written, reading = fix
        book = BOOKS[get(row, "部")]
        number = int(get(row, "課"))
        activity = int(get(row, "活動") or 0)
        again = get(row, "再出") == "再"
        pos = (get(row, "品詞") or "").strip()
        pairs, example = clean(written, reading, pos)
        meaning = example_meaning(get(row, "英訳")) if example else get(row, "英訳")
        for w, r in pairs:
            e = entry(w, r, meaning)
            if e is None:
                left_out.append(f"{w} ({r})")
                continue
            lesson = lessons.setdefault((book, number), {"new": {}, "again": []})
            if again:
                lesson["again"].append(e)
            else:
                lesson["new"].setdefault(activity, []).append(e)

    units = []
    for book, name in BOOKS.items():
        for number in range(1, 19):
            lesson = lessons.get((name, number))
            if not lesson:
                continue
            seen = set()
            activities = []
            for activity in sorted(lesson["new"]):
                words = [w for w in lesson["new"][activity] if not (w in seen or seen.add(w))]
                if words:
                    activities.append(words)
            again = [w for w in lesson["again"] if not (w in seen or seen.add(w))]
            unit_id = f"irodori-{name}-{number:02d}"
            units.append(
                {
                    "id": unit_id,
                    "name": f"{book} L{number}",
                    "topics": [
                        {"id": f"{unit_id}-{i + 1}", "words": words}
                        for i, words in enumerate(split_lesson(activities))
                    ],
                    "review": again,
                }
            )

    book = {
        "source": "いろどり 生活の日本語 (Irodori: Japanese for Life in Japan), the Japan Foundation, https://www.irodori.jpf.go.jp/",
        "units": units,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    words = sum(len(t["words"]) for u in units for t in u["topics"])
    topics = sum(len(u["topics"]) for u in units)
    sizes = sorted(len(t["words"]) for u in units for t in u["topics"])
    print(f"{len(units)} units, {topics} lessons, {words} words (lessons of {sizes[0]} to {sizes[-1]})", file=sys.stderr)
    if left_out:
        print(f"left out, as their readings do not match ({len(left_out)}):", file=sys.stderr)
        for w in left_out:
            print("  " + w, file=sys.stderr)


if __name__ == "__main__":
    main()
