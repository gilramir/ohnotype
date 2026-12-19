# Oh No! Type!

A touch-typing game for many languages and keyboards, after the Apple II's
MasterType: a ship in the middle of the screen, shields at its four corners,
and things coming in from the corners, each with a word to type before it
arrives. "Oh no" is 언어, *language*.

It is a static site with no server: progress and settings live in the
browser's storage. It is written in Geng, the
successor to Gren and Elm.

## Layout of the repository

It is one Geng workspace: `geng.toml` at the root lists the members `core`,
`web` and `game`, which name each other as `"workspace"`, and the one
`geng.lock` is beside it.

| directory | what |
|---|---|
| `core/` | the language core, a Geng package with no effects: keys, layouts, scripts, typing targets |
| `core/tests/` | its tests: each `Test.*` module's `suites`, run by `geng test` in `core/` or at the root |
| `web/` | a browser package: keydowns as the game reads them, and sound (JavaScript externs) |
| `game/` | the browser program: menu, play screen, results |
| `site/` | the static files around it: page, styles, SVG sprites, and the word books (`site/books/*.json`) |
| `locales/` | the game's text, one i18next JSON file per language, for geng-i18next |
| `data/` | word lists the word books are made from: `data/zh`, the HSK list (see `data/zh/README.md`); `data/ja`, Irodori's (see `data/ja/README.md`) |
| `docs/` | notes, among them what the game would like from Geng (`geng-wishlist.md`) |
| `tools/` | `embed-locales.py` builds the translations into the game; `zh-vocabulary.py` and `ja-irodori.py` write the word books from the lists in `data/`; `embed-books.py` puts the books in a module for the tests; `browser-play.js` plays it in real browsers |

## Building

Building needs [Geng](https://geng-lang.org) 0.1.0 or later, with its
`bin/` on `PATH`, and the Node.js 22 or later it runs on. Working on Geng
too, the Makefile takes a `geng-lang` checkout with its compiler built
instead, and its devbox's Node: the one `GENG_LANG` names, or `../geng-lang`
beside this repository.

```sh
make site                       # build the game into build/site, a static directory
make serve                      # … and serve it to the LAN on port 8000 (PORT=…), IPv4 and IPv6
make browser-test               # play rounds in Chromium and Firefox (Playwright from a geng-lang checkout)
make checks                     # what the compiler proves; fails on a new fallback (geng report proofs --help)
make test                       # build and run every member's tests: core's (geng test at the root)
make books                      # write the word books again from data/ (Python 3, standard library)
make test ARGS="--verbose 'Typing*'"  # one suite, a line per test
make GENG_LANG=/elsewhere test
```

## Deploying

`make dist` builds what to put on a web server: `build/dist`, and the same
in `build/ohnotype-<version>.tar.gz`. It runs the tests and the checks
first and stops if either fails, then builds from scratch, the game with
the compiler's optimizations. The site is static files only (no server code,
no database, nothing to install), so any web server will do: copy the
directory's contents to a document root, for example

    rsync -av --delete build/dist/ user@host:/var/www/ohnotype/

The version is `git describe` (with `-dirty` for uncommitted changes). The
page carries it, the debug log's header shows it, and the page asks for its
script and styles by it, so a browser does not keep an old build's after a
deploy.

The page has a preview for a link pasted into a chat app (Open Graph tags
and `img/og-image.jpg`, 1200×630), a description, and the game's own
`robots.txt` and `sitemap.xml`, as it is on a host of its own
(ohnotype.hangil.app). The preview's address is absolute: a move to another
host changes it in `site/index.html`.

`deploy/Caddyfile.example` is an example site for Caddy, which also gets
the HTTPS certificate: compression, caching by version, and how to serve the
game under a path of another site.

Serve it over HTTPS: browsers copy to the clipboard (the debug log's Copy)
only from a secure page; saving the log as a file works either way. Each
player's progress and settings are kept in their browser (local storage),
by the site's address, so moving the game to another address starts
everyone afresh. Compressing responses (gzip) helps: `game.js` is about
0.9 MB. The Chinese and Irodori courses' words are not in it: they are
word books, `books/zh.json` (0.28 MB) and `books/ja.json` (0.16 MB),
loaded when a course needs one, so a player of another language does not
load them.

## How typing works

**No input method is involved.** The game reads `KeyboardEvent.code`, which
names the physical key (`KeyA`, `Semicolon`) whatever layout or IME the
operating system has on, and never focuses a text field, so no IME composes
anything. The layout the player picks in the game says what each key means.
So the game knows exactly which key was meant and which was struck, and a
player can practise Korean or Thai without installing either.

**A keydown becomes a keystroke** with `Keyboard.Layout.fromKeyDown`, which
reads the level from the modifiers held on that key's own keydown. Shift,
AltGr and the other modifiers arrive as keydowns of their own and give no
keystroke: the game ignores them, and they must not close or change the word
being typed (a Korean syllable waiting for Shift+T has to survive the Shift).

**A layout** (`Keyboard.Layout`) is four rows of entries, one per key, each
the key's outputs at Base, Shift, AltGr and Shift+AltGr separated by spaces:

```geng
, home = [ "ㅁ ㅁ", "ㄴ ㄴ", "ㅇ ㅇ", "ㄹ ㄹ", "ㅎ ㅎ", "ㅗ ㅗ", "ㅓ ㅓ", "ㅏ ㅏ", "ㅣ ㅣ", "; :", "' \"" ]
```

`∅` leaves a level empty and `dead:^` makes a dead key; `deadKeys` says what
each dead key composes. ISO and JIS keys (`IntlBackslash`, `IntlRo`,
`IntlYen`) go in `extra`. From this the layout works out the way back: the
keystrokes for a character, preferring lower levels, and a dead key and its
base only for a character no key gives directly.

**A word** (`Typing.target`) becomes units, the pieces that fill in as the
player types: a grapheme for alphabetic scripts (a Thai consonant with its
vowel and tone marks is one unit), a syllable for Hangul. Each unit has its
keystrokes and what it looks like after each of them, so a half-typed 왔 is
drawn 와. A kana is its own unit, or joins the small kana after it (きゃ),
and a small っ joins the unit it doubles (っか). A Hangul syllable is split into the jamo a two-set keyboard types,
compound vowels and finals as two (`Hangul`).

A unit can have several **spellings**, the keystroke sequences that type it.
Only kana have more than one (see below). A keystroke is right if a spelling
still in play expects it, or the same key at a level that gives the same
output (Shift+ㅁ is ㅁ). A wrong one is a miss and changes nothing.

**What the player has typed is drawn the way an input method would draw it**
(`Typing.view`), so there is one model of typing to learn, the real one.
In Korean the last syllable stays open: after ㄱㅏㄴ in 가나 the game shows
간, and the ㄴ moves to 나 when the ㅏ comes.

**Japanese is typed in romaji**, on the letters of whatever Latin layout the
player has, and the game converts it as a Japanese IME does in romaji mode
(`Kana`). `k` shows as `k` and `ka` as か. Every common spelling is accepted:
`shi`/`si`/`ci` for し, `kitte`/`kixtute` for きって, `kya`/`kixya` for きゃ.
ん follows the IME too: a single `n` before a consonant other than `y`
(`kanji`, `onna`, `konnichiha`), `nn` or `n'` anywhere else, but before a
vowel `nn` is ん plus a な-row kana, so きんえん is `kin'en`. A word-final ん
needs `nn`, since an IME shows `ほn` until something settles it. Katakana is typed like hiragana, and ー with `-`. Particles are
typed as an IME takes them: `ha` for は, `he` for へ, `wo` for を.

**Japanese kanji are typed as their reading**, as with an IME: the player
sees お弁当 and types `obentou`. Each word carries the readings of its runs
of kanji (`Furigana`): `お弁当|べんとう|obento (lunch box)`, the kana
between them being their own; digits and Latin letters count as such runs
too (`12月|じゅうにがつ`). The reading is typed a kana at a time, and a run
shows as the kana typed until its whole reading is in, then as its kanji
(`Typing.Unit`'s groups), as an IME converts it. Where ん joins the な-row
kana after a run (本の, `honno`), the group takes that kana in with it.

**Chinese is typed in pinyin**, as a pinyin input method does, on the same
Latin letters: the player sees 学校 and types `xuexiao`, or `xue2xiao4` in the
course with tones. Since a character's reading depends on its word (好 is hǎo
in 你好 and hào in 爱好), each word carries its pinyin (`Pinyin`):
`学校|xue2 xiao4`, with `v` for ü (`nv3`, 女), no number for a neutral tone
(which may also be typed as 5: `ma1ma` or `ma1ma5`), `/` between a
character's readings in the same word (`shei2/shui2`, 谁), and `r` for the 儿
that ends a syllable (`na3r`, 哪儿). A word may carry its meaning in English
after another bar (`学校|xue2 xiao4|school`), which the game shows under it
(see Settings). A typed syllable shows its letters and
then its character. The tones are the HSK list's, and only those are taken:
一 and 不 with the tones they change to before another syllable, as the list
and textbooks write them (`bu2ke4qi` for 不客气, `yi2xia4` for 一下), but two
third tones in a row as they are written (`ni3hao3` for 你好, though it is
said ní hǎo). The tones course's note says so. The characters are tagged `zh-Hans`, so they are drawn in
their simplified forms rather than as Japanese ones.

Layouts so far: US QWERTY, Korean 두벌식, Thai Kedmanee. Layouts are Geng
source, so the type checker and the tests cover them.

## Lessons

The menu lists **languages**, then each language's **courses**: English on US
QWERTY, Korean on 두벌식, Thai on Kedmanee, Japanese as hiragana or katakana
and Irodori's course in kana or with kanji, and Simplified Chinese in pinyin, with or without tones. A course (`Courses`) is a list of lessons in **units** (`Lesson.inUnit`:
the home row, the top row, Shift and punctuation…), which the menu shows one
at a time, so a course can grow long. Each lesson brings in a few new
symbols: keys' characters for English and Thai, jamo for Korean, kana for
Japanese. The keyboard courses go the way touch typing is taught, the home row
first, with a review of each row and of each hand. The Japanese courses go by
the rows of the kana table (あ, か, さ…) instead, for hiragana and katakana.
The Irodori courses follow the Japan Foundation's *Irodori: Japanese for Life
in Japan*: a unit for each lesson of its three books (入門 L1 to 初級2 L18,
54 units), cut into lessons of about 20 words along the book's activities,
each unit ending in a review of its words and of the words it meets again
(marked 再 in the list). One course writes every word in kana; the other as
the book does, with kanji, and each of its lessons brings in the kanji new
to it. The Chinese courses go through the 5,400 words of HSK 1
to 6, as the HSK 3.0 syllabus (2025) has them, a group at a time. HSK 1's
300 words go by topic in four units (numbers and people, little words and
time, food and places, doing things); HSK 2 to 6 go in the list's order, by
pinyin, 25 words a lesson and up to 12 lessons a unit (`HSK 4 · a–g`), each
lesson named by its first and last words (冬天 – 放假). Each lesson practises
its own words alone, as a later level's word is often written with an
earlier one's characters, and each unit ends in a review of its words. A
new word shows its pinyin under it, with its tone marks even in the course
typed without tones; the reviews leave the player to read it. When a Chinese
word gets through to a shield, "Shield down!" shows it with its pinyin and
its meaning (`Game.crashed`), a moment to look at a word the player may not
have known.

The words, their pinyin and their English come from the HSK 1–6 vocabulary
list downloaded from <https://www.saymei.app/tools/hsk-vocabulary-list>
(`data/zh/hsk-1-6-vocabulary-list.csv`, kept as it was downloaded; see
`data/zh/README.md`). The word book, `site/books/zh.json`, is not written by hand:
`tools/zh-vocabulary.py` makes it from the list and from
`data/zh/hsk1-topics.txt`, HSK 1's topics, and `make books` makes it again when
either changes. The script rewrites the list's pinyin as the game reads it
(`bàba` is `ba4 ba`, `yìdiǎnr` is `yi4 dian3 r`), with the list's tones,
splitting it into a syllable per character by the rules of pinyin spelling
(an apostrophe before a syllable that starts with a vowel, so `xīnán` is xi
nan). A word the list has twice, at two levels or with two readings (得
de, dé, děi), is in the game twice, each with its own meaning.

The Irodori words come from the course's word list,
<https://www.irodori.jpf.go.jp/assets/data/wordlist_all.xlsx>
(`data/ja/wordlist_all.xlsx`; see `data/ja/README.md`), and
`tools/ja-irodori.py` makes `site/books/ja.json` from it, cleaning each entry
for typing: usage examples, optional endings (`安全（な）`) and punctuation
go, `～` entries become their example (`～月　（12月）` is 12月) or are left
out, `来る／来ます` is two words, and each word's reading is matched to its
runs of kanji. Reference words (参) are left out.

**Word books** (`Book`) are JSON files the game fetches when the chosen
course needs one (`HttpClient`, with the build's version, so a browser does not
keep an old one). Until it comes the course is a stand-in (`Courses.all`
takes the books loaded so far) and the menu says the words are loading; if it
cannot come, the menu says so, and picking the course again asks again. The
tests have no files to fetch, so `make test` puts the books in a module of
their own (`tools/embed-books.py`) and checks every word in them.

A lesson's practice (`Lesson`) is **drills**, made up from its new symbols
(`fff`, `fj`, 마, กิ, かき, きゃ; capitals and punctuation as they are used,
none for Chinese, whose characters are read by their words;
`Cat`, `cat?`, `dog!`, `cat's`, `red-hot`), and **words** from the course's vocabulary,
kept to the ones its symbols can type and ranked by how much they use the
lesson's **focus**: its new symbols, or a row, hand or finger for a review.
English, Korean and Thai end with **basic words** (`Lesson.OnTopic`), once
every key is learned: a lesson for each of the vocabulary's topics (family,
the body, food, animals, time…), which practises that topic's words alone.
English brings in its keys three or four at a time (`f j d`, `k s l`,
`a ; g h`), so its first lessons have enough to practise.

Letters put together can spell what no lesson should show a child: in
Korean a new consonant as a final, ㅈ, makes 좆, in Thai a tone mark on ห
makes ห่า, in Japanese two kana make くそ. So every drill and word passes
through `Clean.isClean`, a list per language of words that are vulgar, rude
or slurs, matched as whole words (`class` is not `ass`), and the tests check
that no lesson of any course asks for one.

The other vocabularies (`Vocabulary.*`) are hand-picked basic textbook words,
grouped by topic, one line per group, meant to be edited. The tests check
that every word can be reached by the end of its course and typed on its
layout, and that every lesson has something to practise.

Instructions for players are keys into `locales/` (`notes.ja.nn` says how to
type ん, including that a word-final ん needs `nn`).

## The game

`Game` (in the core, with no effects) is one round: a ship in the middle with
a shield at each corner, enemies coming in from the four corners of the
screen, one per lane, each carrying a word. The first keystroke picks the
enemy whose word starts with it, and the word must then be finished (Backspace
lets go). No two enemies on the screen start with the same keystroke. An enemy
that reaches its shield breaks it; one that reaches a broken shield hits the
ship and the round is lost. Each enemy flies slowly enough for its word to be
typed at the round's pace, which starts at 30 keystrokes a minute and goes up
with every word shot.

The browser program (`game/`) feeds it animation frames and keystrokes and
draws it in HTML, with the ship and enemies as SVG images. It reads keydowns
through `web/`'s `Keys`, which is `Browser.Events.preventDefaultOn` with the
game's rules in its decoder: it prevents the default of the keys that type
(Space, `/` and Backspace keep their browser meanings otherwise), reads AltGr
(`Html.Events.modifierState`), and sets a held key's repeats aside.

A course reads the keyboard in one of two ways (`Lesson.Reading`). One that
teaches a keyboard (English on US QWERTY, 두벌식, Kedmanee) reads each key's
place, so the player's own keyboard settings don't matter. One that teaches an
input method (romaji) reads the character the player's own keyboard makes, as
a Japanese IME does: a German player types `z` with the key labelled Z.

Thai is drawn with looped letters (Sarabun) by default, as learners read them
most easily; the player can switch to loopless ones (Noto Sans Thai). Both
fonts are served from `site/fonts` under the SIL Open Font License. Settings
(sound, Thai letters) are kept in `localStorage` through the browser
package's `Browser.Storage`. When the browser keeps nothing for the page (storage
turned off, a sandboxed frame) or a save does not fit, the menu says that
progress will not be kept, and the debug log has the browser's reason.

The translations are built into `game.js` (`tools/embed-locales.py`), as the
browser package has no HTTP yet. `locales/trdesk.json` is not a language: it
is the context that the translator's desk (i18n-trdesk) shows beside each
key, the screens each button is on and a note for the keys that need one,
and the build reads its screens too.

## What the compiler proves

The core uses Geng's refinement types where the code knew more than the types
said: a `Typing.Target` has at least one unit and each `Unit` at least one
spelling, a `Progress` is always at one of its target's units, and the game's
`Round` and `Choice` are always at one of their course's lessons. Those reads
use `Array.getProven`, with no default.

Every other fallback (a `Nothing` or `Err` branch, a `withDefault`) that can
run is marked `meant` with one of the reasons in `Reason`: a part that is
absent, a character the layout cannot type, nothing left to choose, and so
on. `make checks` runs `geng report proofs` against `checks-baseline.tsv`, which is
empty, so a new fallback that is neither proved nor marked fails it.

A first keystroke picks a word only for the moment: until its second, a key
that does not go on with it but starts another word on the screen moves to
that one, the first back to its start, with no miss. A player hunting for one
word who touched another's first key by chance is not held to it; after the
second keystroke the word is theirs until it is shot or let go with Backspace.
Letting go is seen and heard: what had been typed fades under the ship, the
enemy's gold outline fades, and a soft blip falls away. The on-screen ⌫ lights
for a moment on every Backspace, so a press with no word to let go still lands.

## How to play, shown

For a player who has never seen the game, "How to play" beside the tagline
opens a demo: a short round of easy English words on the real board, small,
played by the game itself (`Demo` in `game/src/Main.geng`), over and over,
with a few lines saying what is going on. Its player types the nearest
enemy's word once it is well on its way, a key at a time, pausing between
words, and lets the second enemy through, to show a shield breaking. Escape,
Space or Enter close it.

## Driving it from the keyboard

Everything outside play is a list of actions per screen (`Action` in
`game/src/Main.geng`) that both draws the buttons and reads the keys. A
button's translation marks its key with `&`, as menus have long done
(`&Play again` is P). Languages not written in Latin letters do as their
own programs do, and give the key in parentheses after the words:
`다시 하기(&P)`, `再玩一次(&P)`, `もう一度(&P)`, `เล่นอีกครั้ง(&P)`. Those keep
English's letters, and on a keyboard typing Hangul, kana or Thai the key is
found by its place (P is ㅔ on 두벌식, ย on Kedmanee). Languages written in
Latin letters mark a letter of their own words, as their programs do
(`&Weiter`, `&Rejouer`, `&Seguir`, `&Dalej`), so their keys are their own. Where letters type and the keys are not shown, the
parenthesised key is left out with the underline. `tools/embed-locales.py`
refuses a translation in which two buttons on one screen share a letter; the
screens are listed in `locales/trdesk.json`. The menu also takes a language's
number (pressed again, the language's next course), ← and → for a unit, ↑
and ↓ for a lesson, and Enter to start it.

## Settings

The settings are behind a gear at the top right of the menu: the on-screen
keyboard (for a course that teaches one), English meanings (for Chinese and
Irodori), pinyin or furigana (when a word's reading shows: with new words,
always or never), sound, music and the game's speed. English meanings (E), on unless turned
off, shows each word's meaning in English under it, under its pinyin or
furigana when that shows: on the board the first of its senses (`to drill` of `to
drill; to get into; to delve into`), to keep it clear, and on "Shield
down!" all of them. It is on the pause screen too.
The gear has no key; Escape or a click outside closes the panel, and each
setting keeps its letter, open or not. The Thai font is not among them, being
Thai's alone: it is beside Thai's course.

## Speed

As in MasterType, the game can be played slower: Game speed in the settings (P)
goes through 🐌 very slow, 🐢 slow, 🐇 normal and 🐆 fast (an animal for a
glance, a word for the reader), kept with the player's other
settings. A slower game sends its enemies that much slower and further
apart (`Game.Config.speed`), for a player still finding a lesson's keys; and
after a lost round, "Play again, slower" (S) does both at once. The speed can
be changed in the middle of a round too: its animal is on the bar above the
board, and on the pause screen (P); the enemies already in flight go on from
where they are at the new speed (`Game.setSpeed`).

## The game's own language

The game's text is in `locales/*.json`, one file a language, and a language
need not have everything: what it does not have is shown in English. The
game shows the first language the browser asks for that it has, and the
Display language list at the top of the menu chooses another (a list, as there
will be many; with no key, as it is chosen seldom; after a globe, so a player
who cannot read the language shown can find it). It is in English, French,
German, Italian, Japanese, Korean, Polish, Spanish, Thai and Simplified Chinese
(all but English machine-written, and worth a native speaker's look); a browser asking for Traditional Chinese
(`zh-TW`, `zh-HK`, `zh-Hant`) is not given the Simplified. The page's `lang`
is the display language's, for its fonts, and Korean breaks lines only
between words. The switches' marks are translations too: a green ✓ or a red
✗, and for Korean and Japanese a green ◯ and a red ✕, as they mark yes and
no.

## Players and progress

People who share a computer each keep their own record (`game/src/Players.geng`).
The player's name is at the top of the menu, and choosing it opens the list of players
on this browser: ↑ and ↓ and Enter play as one, and there are buttons to
add, rename and delete players. Nothing has to be set up: the game opens as
a player with no name, the first name typed takes over that player's record,
and the game opens as whoever played last. Each player keeps their settings,
the lesson they were on in each course, and their record in each lesson:
rounds played, whether one was won, and their best accuracy and speed. The
menu shows that record beside each lesson, a ✓ on each lesson cleared, and
how many of each unit's lessons are cleared. Everything is stored in the
browser under `ohnotype.players`, as JSON; the settings kept before there were
players become the nameless player's. Names are not passwords.

## Seeing the keyboard

A course that teaches a keyboard shows it two ways. Under the board, the
on-screen keyboard (a setting, on unless turned off, with the other settings
above the board, on the menu and on the pause screen) lights the key to press next in the word being typed, and the Shift
to hold with it on the other hand, as touch typists are taught; with no word
begun, it marks in cyan the keys that start the words on the screen. The board
gives up the height it takes. And the Keyboard button (K) on the menu, the
pause, "Shield down!" and the results opens a larger picture of the layout,
tinted by finger, with the lesson's new keys and the round's missed keys
marked. A romaji course has neither: it is typed on the player's own keyboard.

## The board

The board is as wide as the window, between 4:3 and 2.4:1. The enemies come
from its corners, placed as shares of its width and height, while the ship,
its shields and everything's size are in `cqmin`, hundredths of its shorter
side, so they keep their shape. The browser lays it out again when the window
changes, with no code involved, and the game runs in time rather than pixels,
so a bigger window is neither easier nor harder.

## Breathing room, sound and stars

When a shield is lost the round waits, as MasterType's did: "Shield down!",
with Go on and Menu. For its first ¾ second it takes no keys, so letters typed
in a hurry as the shield went do not press its buttons.

The sounds and the music are made on the spot with Web Audio (`web/`'s
`Sound`), so the site has no sound files. Each shot is one of six lasers at
random (a pew, a phaser, a zap, a ray gun, a blaster, a bloop), so they do not
tire, and the enemy's end follows it. Danger sounds as it nears
(`Sound.threat`, sent as it changes): from 55% of the way to a shield, a
two-tone siren for the nearest enemy, and from 80% a rising whoop, each faster the closer it comes; and one UFO warble however many UFOs
are on the board, louder as the nearest comes. All of it is quiet while the
round waits. The music is an eight-bar loop in A minor that plays while a
round is played. Sound and music each have a setting, kept with the others.

The ship is a ring station: its ring turns slowly while its turret aims at
the enemy being typed, and at the one just shot while its laser shows, the
short way round, and at rest points up.

The stars behind the page are `site/stars.js`, a canvas apart from the game: a
slow flight through a field of stars, still for a player whose system asks
for less motion.

## The debug log

For bug reports from players, the foot of the home page has a Debug log
switch, kept with the settings. While it is on, the game keeps its last 1,000
events: each key as the browser gave it (code, key, modifiers) and what the
game made of it (a miss, or the word being typed and what it shows, composing
text and all), enemies sent, shot or getting through, rounds, screens and
settings. Frames are left out, and so are the names players type. Copy the
log or save it as a file (`DebugLog` in `web/`), headed with the time, the
page, the browser, its languages and the window's size, and the page says to
send it as a GitHub issue or to info@hangil.app. Where the browser will not
copy, it shows the text to copy by hand. Turned off, the log is forgotten.

## License

The game is under the ISC License (`LICENSE`). What it ships that others
made keeps its own terms: the fonts in `site/fonts`, under the SIL Open
Font License (their `*-OFL.txt`), the HSK word list in `data/zh`, from
SayMei (`data/zh/README.md`), and Irodori's word list in `data/ja`, the
Japan Foundation's (`data/ja/README.md`), whose terms allow use for
education, free of charge and with the source named.
