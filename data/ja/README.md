# Irodori's word list

`wordlist_all.xlsx` is the vocabulary of the three books of いろどり 生活の日本語
(*Irodori: Japanese for Life in Japan*), the Japan Foundation's course: 4,247
entries, each with its written form (見出し), reading (読み), pitch accent,
English (英訳), part of speech, book and lesson (部, 課), activity (活動), and
two marks, 再 (met in an earlier lesson) and 参 (for reference only). It was
downloaded on 2026-12-08 from the course's teaching resources,
<https://www.irodori.jpf.go.jp/resources.html>:

    https://www.irodori.jpf.go.jp/assets/data/wordlist_all.xlsx

and is kept as it was downloaded. Its terms
(<https://www.irodori.jpf.go.jp/privacy.html>) allow the material to be used
for education; teaching material made from it must be free of charge and
name its source, which the game's credits do. The game is free and carries no
advertising.

`make books` (or `python3 tools/ja-irodori.py data/ja site/books/ja.json`)
writes the Irodori courses' word book from it; the script's docstring says
how each entry is cleaned for typing. It names any word whose reading it
cannot match to its kanji, and leaves it out.

`irodori-fixes.tsv` mends entries by hand, a line each, tab-separated: the
written form and reading as the list has them, then what to use instead
(written form and reading), or `-` to leave the entry out. Lines starting
with `#` are comments.
