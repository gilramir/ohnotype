# Which Geng: the geng-lang checkout GENG_LANG names, or else ../geng-lang
# beside this repository when its compiler is built, each on its devbox's
# Node; otherwise the installed `geng` on PATH (Geng 0.1.0 or later), on the
# node on PATH.
ifeq ($(origin GENG_LANG),undefined)
  ifneq ($(wildcard ../geng-lang/compiler/app),)
    GENG_LANG := $(abspath ../geng-lang)
  endif
endif
# GENG_BIN is the backend, which only a checkout from before the compiler was
# one native program has, and only its app reads.
ifdef GENG_LANG
NODE      ?= $(GENG_LANG)/.devbox/nix/profile/default/bin/node
COMPILER  := $(GENG_LANG)/compiler
GENG      := GENG_BIN=$(COMPILER)/geng GENG_STD=$(GENG_LANG)/std PATH="$(dir $(NODE)):$$PATH" $(COMPILER)/app
NODE_DIR  := $(dir $(NODE)):
else
NODE      ?= node
GENG      := geng
NODE_DIR  :=
endif

BUILD := build

.PHONY: test books site serve browser-test checks clean dist

# Every member's tests, from the workspace's root: core's are in core/tests/.
# The game's import the locales, which build/gen/ holds.
test: core/tests/BookFiles.geng $(BUILD)/gen/Locales.geng
	PATH=$(NODE_DIR)$$PATH $(GENG) test $(ARGS)

# The word books, which the game loads when a course needs one: Chinese from
# the HSK list in data/zh (tools/zh-vocabulary.py), Japanese from Irodori's
# list in data/ja (tools/ja-irodori.py). They are kept in git, so building
# needs no Python; `make books` remakes them when a list or script changes.
BOOKS := site/books/zh.json site/books/ja.json

books: $(BOOKS)

site/books/zh.json: data/zh/hsk-1-6-vocabulary-list.csv data/zh/hsk1-topics.txt tools/zh-vocabulary.py
	python3 -I tools/zh-vocabulary.py data/zh $@

site/books/ja.json: data/ja/wordlist_all.xlsx $(wildcard data/ja/irodori-fixes.tsv) tools/ja-irodori.py
	python3 -I tools/ja-irodori.py data/ja $@

# The books for the tests, which have no files to load.
core/tests/BookFiles.geng: $(BOOKS) tools/embed-books.py
	python3 -I tools/embed-books.py site/books $@

# The site: a static directory to serve as it is.
SITE := $(BUILD)/site

site: $(SITE)/game.js $(SITE)/index.html

$(BUILD)/gen/Locales.geng: $(wildcard locales/*.json) tools/embed-locales.py
	python3 tools/embed-locales.py locales $@

$(SITE)/game.js: $(shell find core/src web/src game/src -name '*.geng' -o -name '*.js') $(BUILD)/gen/Locales.geng geng.toml core/geng.toml web/geng.toml game/geng.toml
	mkdir -p $(SITE)
	cd game && $(GENG) make Main --output=$(abspath $@)

$(SITE)/index.html: $(shell find site -type f)
	mkdir -p $(SITE)
	cp -r site/. $(SITE)/

# What to deploy: build/dist, a static directory to put on any web server as
# it is (no server code, nothing to install), and the same in a tarball,
# build/ohnotype-<version>.tar.gz. It is built from scratch, the game with
# the compiler's optimizations, and only once the tests and checks pass. The
# page carries its version (git describe), which the debug log's header
# shows, so a bug report says which build it came from, and asks for its
# scripts and styles by it, so a browser does not keep an old build's.
DIST    := $(BUILD)/dist
VERSION := $(shell git describe --always --dirty --tags 2>/dev/null || echo unknown)

dist: test checks $(BUILD)/gen/Locales.geng
	rm -rf $(DIST)
	mkdir -p $(DIST)
	cp -r site/. $(DIST)/
	sed -i -e 's|<meta charset="utf-8" />|<meta charset="utf-8" />\n    <meta name="version" content="$(VERSION)" />|' \
	  -e 's|"style.css"|"style.css?v=$(VERSION)"|' -e 's|"game.js"|"game.js?v=$(VERSION)"|' -e 's|"stars.js"|"stars.js?v=$(VERSION)"|' $(DIST)/index.html
	cd game && $(GENG) make Main --optimize --output=$(abspath $(DIST))/game.js
	tar -czf $(BUILD)/ohnotype-$(VERSION).tar.gz -C $(DIST) .
	@echo
	@echo "Built $(DIST) and $(BUILD)/ohnotype-$(VERSION).tar.gz (version $(VERSION))."
	@echo "Copy the directory's contents to the web server's document root, for example:"
	@echo "  rsync -av --delete $(DIST)/ user@host:/var/www/ohnotype/"

# Play rounds in real browsers with geng-lang's Playwright: English, Korean
# with Shift inside syllables, Japanese, Japanese from a German keyboard,
# Chinese, and Irodori in kana and with kanji (NEXT: the language's number
# pressed again, for its later courses). Screenshots go to build/screens.
PLAYWRIGHT ?= $(GENG_LANG)/harness/browser-runner/node_modules/playwright

browser-test: site
	mkdir -p $(BUILD)/screens/en $(BUILD)/screens/ko $(BUILD)/screens/ja
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/en 0 3
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ko 1 13 slow
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja 3 0 slow
	mkdir -p $(BUILD)/screens/zh $(BUILD)/screens/zh-tones
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/zh 4 0 slow
	CHINESE=tones PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/zh-tones 4 6 slow
	mkdir -p $(BUILD)/screens/zh-hsk3
	CHINESE=tones PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/zh-hsk3 4 33 slow
	mkdir -p $(BUILD)/screens/ja-de
	KEYBOARD=de PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja-de 3 10 slow
	mkdir -p $(BUILD)/screens/ja-irodori-kana $(BUILD)/screens/ja-irodori-kanji
	NEXT=2 PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja-irodori-kana 3 40 slow
	NEXT=3 PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja-irodori-kanji 3 75 slow

# Serve the site to the LAN, on every address, IPv4 and IPv6 alike.
PORT ?= 8000

# What the compiler proves about the game, core and web (geng report proofs --help),
# held to checks-baseline.tsv: a fallback that can run and is not marked
# meant, or a check left open, that is not on the list fails. The list is
# empty, and should stay so.
checks: $(BUILD)/gen/Locales.geng
	cd game && $(GENG) report proofs Main --baseline=../checks-baseline.tsv

serve: site
	@echo "Serving on port $(PORT): http://$$(hostname -I | cut -d' ' -f1):$(PORT)/"
	cd $(SITE) && python3 -m http.server --bind :: $(PORT)

clean:
	rm -rf $(BUILD)
