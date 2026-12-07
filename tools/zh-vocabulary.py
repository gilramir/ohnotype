#!/usr/bin/env python3
"""Write the Chinese courses' vocabulary, Vocabulary.Zh, from the HSK list.

    tools/zh-vocabulary.py data/zh core/src/Vocabulary/Zh.geng

The list is data/zh/hsk-1-6-vocabulary-list.csv, HSK 1 to 6 as the HSK 3.0
syllabus has them (2025), downloaded from
https://www.saymei.app/tools/hsk-vocabulary-list. Each row is a word, its
level, its pinyin with tone marks and its English.

HSK 1 goes by topic, as data/zh/hsk1-topics.txt groups it, a lesson a topic.
HSK 2 to 6 go in the list's order (by pinyin), WORDS_PER_LESSON words a
lesson and at most LESSONS_PER_UNIT lessons a unit.

The pinyin is rewritten as `Pinyin` reads it: a syllable per character with
its tone as a number (`bàba` is `ba4 ba`), `v` for ü, no number for the
neutral tone, `r` for the 儿 that ends a syllable (`yìdiǎnr` is
`yi1 dian3 r`), and `/` between the readings of a character the list reads
two ways (谁, `shéi/shuí`). The list writes 一 and 不 with the tones they
take in speech (`bú kèqi`, `yílù-shùnfēng`); the game takes the dictionary's
(yi1, bu4), so those are put back. A word that cannot be split into a
syllable per character stops the script, naming it.
"""

import csv
import pathlib
import sys
import unicodedata

WORDS_PER_LESSON = 25
LESSONS_PER_UNIT = 12

SYLLABLES = set(
    """
    a ai an ang ao
    ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
    ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi
    chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan
    cui cun cuo
    da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou
    du duan dui dun duo
    e ei en eng er
    fa fan fang fei fen feng fo fou fu
    ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun
    guo
    ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun
    huo
    ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
    ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun
    kuo
    la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo
    long lou lu luan lun luo lü lüe
    ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
    na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu
    nong nou nu nuan nuo nü nüe
    o ou
    pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
    qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
    ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
    sa sai san sang sao se sen seng sha shai shan shang shao she shei shen
    sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su
    suan sui sun suo
    ta tai tan tang tao te tei teng ti tian tiao tie ting tong tou tu tuan tui
    tun tuo
    wa wai wan wang wei wen weng wo wu
    xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
    ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
    za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen
    zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou
    zu zuan zui zun zuo
    m n ng hm hng
    """.split()
)

SEPARATORS = " '’-"


def letters_and_tones(pinyin):
    """The pinyin's letters, lowercased and without marks, the tone each
    marked letter carries (0 for none), and where the separators were."""
    letters, tones, breaks = [], [], set()
    for c in unicodedata.normalize("NFD", pinyin.lower()):
        if c in SEPARATORS:
            breaks.add(len(letters))
        elif c == "̄":
            tones[-1] = 1
        elif c == "́":
            tones[-1] = 2
        elif c == "̌":
            tones[-1] = 3
        elif c == "̀":
            tones[-1] = 4
        elif c == "̈":  # the dots of ü
            letters[-1] = "ü"
        elif "a" <= c <= "z":
            letters.append(c)
            tones.append(0)
        else:
            raise ValueError(f"{pinyin!r}: {c!r} is not pinyin")
    return letters, tones, breaks


def syllables(hanzi, pinyin):
    """The pinyin of one reading as a syllable a character, `Pinyin`'s way."""
    letters, tones, breaks = letters_and_tones(pinyin)
    chars = list(hanzi)
    n = len(letters)
    # found[(i, k)]: a way to split letters[i:] into syllables for chars[k:]
    found = {}

    def split(i, k):
        if (i, k) in found:
            return found[(i, k)]
        result = None
        if i == n and k == len(chars):
            result = []
        elif i < n and k < len(chars):
            # the r of a 儿 that ends the syllable before it
            if chars[k] == "儿" and k > 0 and letters[i] == "r" and i not in breaks:
                rest = split(i + 1, k + 1)
                if rest is not None:
                    result = ["r"] + rest
            for j in range(min(n, i + 6), i, -1):
                if result is not None:
                    break
                if any(i < b < j for b in breaks):
                    continue
                text = "".join(letters[i:j])
                marked = [t for t in tones[i:j] if t]
                if text not in SYLLABLES or len(marked) > 1:
                    continue
                # pinyin puts an apostrophe before a syllable that starts
                # with a vowel, so one with none (jǐnán) is ji nan, not jin an
                if text[0] in "aoe" and i > 0 and i not in breaks:
                    continue
                rest = split(j, k + 1)
                if rest is not None:
                    result = [(text, marked[0] if marked else 0)] + rest
        found[(i, k)] = result
        return result

    parts = split(0, 0)
    if parts is None:
        raise ValueError(f"{hanzi} {pinyin}: not a syllable for each character")
    out = []
    for char, part in zip(chars, parts):
        if part == "r":
            out.append("r")
            continue
        text, tone = part
        # the dictionary's tones, not speech's
        if char == "一" and tone in (2, 4):
            tone = 1
        if char == "不" and tone == 2:
            tone = 4
        out.append(text.replace("ü", "v") + (str(tone) if tone else ""))
    return out


def reading(hanzi, pinyin):
    """A word's pinyin as `Pinyin` reads it: `ba4 ba`, `shei2/shui2`."""
    readings = [syllables(hanzi, p) for p in pinyin.split("/")]
    per_char = []
    for i in range(len(readings[0])):
        alternatives = []
        for r in readings:
            if r[i] not in alternatives:
                alternatives.append(r[i])
        per_char.append("/".join(alternatives))
    return " ".join(per_char)


def entry(row):
    english = " ".join(row["english"].replace("|", "/").split())
    return f"{row['hanzi']}|{reading(row['hanzi'], row['pinyin'])}|{english}"


def geng_string(text):
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"') + '"'


def read_topics(path, level_one):
    """HSK 1's units of topics, each topic's words as entries."""
    by_hanzi = {row["hanzi"]: row for row in level_one}
    units, used = [], set()
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.split("#")[0].split()
        if not line:
            continue
        if line[0] == "unit":
            units.append({"id": line[1], "topics": []})
            continue
        words = []
        for hanzi in line[1:]:
            if hanzi not in by_hanzi:
                sys.exit(f"{path}:{number}: {hanzi} is not an HSK 1 word")
            if hanzi in used:
                sys.exit(f"{path}:{number}: {hanzi} is in two topics")
            used.add(hanzi)
            words.append(entry(by_hanzi[hanzi]))
        units[-1]["topics"].append({"id": line[0], "words": words})
    missing = [hanzi for hanzi in by_hanzi if hanzi not in used]
    if missing:
        sys.exit(f"{path}: HSK 1 words in no topic: {' '.join(missing)}")
    return units


def even_split(items, parts):
    size, extra = divmod(len(items), parts)
    out, start = [], 0
    for i in range(parts):
        end = start + size + (1 if i < extra else 0)
        out.append(items[start:end])
        start = end
    return out


def initial(row):
    return unicodedata.normalize("NFD", row["pinyin"])[0].lower()


def level_units(level, rows):
    """A level's words in units of lessons, in the list's order."""
    lessons = even_split(rows, -(-len(rows) // WORDS_PER_LESSON))
    groups = even_split(lessons, -(-len(lessons) // LESSONS_PER_UNIT))
    units = []
    for u, group in enumerate(groups, 1):
        unit_id = f"hsk{level}" if len(groups) == 1 else f"hsk{level}-{u}"
        topics = []
        for lesson in group:
            number = sum(len(g) for g in groups[: u - 1]) + len(topics) + 1
            topics.append({"id": f"hsk{level}-{number:02}", "words": [entry(row) for row in lesson]})
        units.append(
            {
                "id": unit_id,
                "topics": topics,
                "name": f"HSK {level}" + ("" if len(groups) == 1 else f" · {initial(group[0][0])}–{initial(group[-1][-1])}"),
            }
        )
    return units


HEADER = '''module Vocabulary.Zh exposing (Topic, Unit, units)

{-| The words of HSK 1 to 6 (the HSK 3.0 syllabus, 2025), in Simplified
Chinese, with their pinyin and English, in units of topics, a lesson each.

Written by tools/zh-vocabulary.py from data/zh: edit those, not this. The
list is the one at <https://www.saymei.app/tools/hsk-vocabulary-list>.
HSK 1 goes by topic (data/zh/hsk1-topics.txt); HSK 2 to 6 by pinyin, as the
list orders them, PER words a lesson.

A word is written as `Pinyin` reads it, `学校|xue2 xiao4|school`: a tone
number after each syllable, `v` for ü, no number for the neutral tone, `/`
between the readings of a character read more than one way (谁 is shei2 or
shui2), and `r` for the 儿 that ends a syllable in r (一点儿 is yi1 dian3 r).
The tones are the dictionary's, before the changes in speech (一 is yi1 and 不
is bu4, where the list has yílù and bú kèqi), as a pinyin input method types
them.

-}


{-| A group of words, for a lesson: its identifier, and its words. -}
type alias Topic =
    { id : String
    , words : Array String
    }


{-| Topics that go together, for a unit of lessons and its review. -}
type alias Unit =
    { id : String
    , topics : Array Topic
    }


units : Array Unit
units =
'''


def geng_units(units):
    lines = []
    for u, unit in enumerate(units):
        lines.append(f"    {'[' if u == 0 else ','} {{ id = {geng_string(unit['id'])}")
        lines.append("      , topics =")
        for t, topic in enumerate(unit["topics"]):
            lines.append(f"            {'[' if t == 0 else ','} {{ id = {geng_string(topic['id'])}")
            lines.append("              , words =")
            for w, word in enumerate(topic["words"]):
                lines.append(f"                    {'[' if w == 0 else ','} {geng_string(word)}")
            lines.append("                    ]")
            lines.append("              }")
        lines.append("            ]")
        lines.append("      }")
    lines.append("    ]")
    return "\n".join(lines) + "\n"


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    data, output = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    with open(data / "hsk-1-6-vocabulary-list.csv", encoding="utf-8-sig", newline="") as f:
        # the last line is a note on the source, not a word
        rows = [row for row in csv.DictReader(f) if row["hsk_level"] and row["hanzi"]]
    try:
        units = read_topics(data / "hsk1-topics.txt", [r for r in rows if r["hsk_level"] == "1"])
        for level in range(2, 7):
            units += level_units(level, [r for r in rows if r["hsk_level"] == str(level)])
    except ValueError as problem:
        sys.exit(str(problem))
    output.write_text(HEADER.replace("PER", str(WORDS_PER_LESSON)) + geng_units(units), encoding="utf-8")
    for unit in units:
        if "name" in unit:
            print(f'    "{unit["id"]}": "{unit["name"]}",')


if __name__ == "__main__":
    main()
