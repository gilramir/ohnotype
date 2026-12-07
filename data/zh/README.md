# The HSK list

`hsk-1-6-vocabulary-list.csv` is the vocabulary of HSK 1 to 6 as the HSK 3.0
syllabus has it (CLEC, 2025): 5,400 words, each with its level, its pinyin
with tone marks, its part of speech, its English, its level in HSK 2.0 and a
note. It was downloaded on 2026-12-07 from

    https://www.saymei.app/tools/hsk-vocabulary-list

and is kept as it was downloaded (its last line names the source: "Source:
HSK 3.0 syllabus (CLEC 2025); English: SayMei"). To bring in a newer list,
download it again over this file and run `make` (or
`python3 tools/zh-vocabulary.py data/zh core/src/Vocabulary/Zh.geng`): the
script stops on a word whose pinyin it cannot split into a syllable per
character, naming it, and prints the names of the units for
`locales/en.json`.

`hsk1-topics.txt` groups HSK 1's words by topic, a lesson a topic. It is
edited by hand; the script refuses a word that is not in HSK 1, a word in
two topics, and an HSK 1 word in none.
