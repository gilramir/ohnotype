# Oh No! Type!

A touch-typing game for many languages and keyboards, after the Apple II's
MasterType: a ship in the middle of the screen, shields at its four corners,
and things coming in from the corners, each with a word to type before it
arrives. "Oh no" is 언어, *language*.

It is a static site with no server: progress and settings live in the
browser's storage. It is written in Geng, the
successor to Gren and Elm.

## Layout of the repository

| directory | what |
|---|---|
| `core/` | the language core, a Geng package with no effects: keys, layouts, scripts, typing targets |
| `core/tests/` | its tests, on [gren-unit-node](https://github.com/gilramir/gren-unit-node) |

## Building

Geng is run from a checkout of `geng-lang` (default `~/prj/geng-lang`, with
its compiler built and its devbox's Node 22):

```sh
make test                       # build and run the core's tests
make test ARGS="-v 'Typing.*'"  # one suite, a line per test
make GENG_LANG=/elsewhere test
```

## How typing works

**No input method is involved.** The game reads `KeyboardEvent.code`, which
names the physical key (`KeyA`, `Semicolon`) whatever layout or IME the
operating system has on, and never focuses a text field, so no IME composes
anything. The layout the player picks in the game says what each key means.
So the game knows exactly which key was meant and which was struck, and a
player can practise Korean or Thai without installing either.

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
drawn 와. A Hangul syllable is split into the jamo a two-set keyboard types,
compound vowels and finals as two (`Hangul`).

A keystroke is right if it is the one expected, or the same key at a level
that gives the same output (Shift+ㅁ is ㅁ). A wrong one is a miss and
changes nothing.

Layouts so far: US QWERTY, Korean 두벌식, Thai Kedmanee.
