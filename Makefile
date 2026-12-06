# Geng is not installed system-wide yet: run it from a checkout of geng-lang.
GENG_LANG ?= $(HOME)/prj/geng-lang
NODE      ?= $(GENG_LANG)/.devbox/nix/profile/default/bin/node
COMPILER  := $(GENG_LANG)/vendor/gren-lang/compiler
GENG      := GENG_BIN=$(COMPILER)/geng GENG_CORE=$(GENG_LANG)/vendor/gren-lang/core $(NODE) $(COMPILER)/app

BUILD := build

.PHONY: test site serve browser-test checks clean

test: $(BUILD)/core-tests
	$(NODE) $(BUILD)/core-tests $(ARGS)

$(BUILD)/core-tests: $(shell find core/src core/tests/src -name '*.geng') core/geng.toml core/tests/geng.toml
	mkdir -p $(BUILD)
	cd core/tests && $(GENG) make Main --output=$(abspath $@)

# The site: a static directory to serve as it is.
SITE := $(BUILD)/site

site: $(SITE)/game.js $(SITE)/index.html

$(BUILD)/gen/Locales.geng: $(wildcard locales/*.json) tools/embed-locales.py
	python3 tools/embed-locales.py locales $@

$(SITE)/game.js: $(shell find core/src web/src game/src -name '*.geng' -o -name '*.js') $(BUILD)/gen/Locales.geng core/geng.toml web/geng.toml game/geng.toml
	mkdir -p $(SITE)
	cd game && $(GENG) make Main --output=$(abspath $@)

$(SITE)/index.html: $(shell find site -type f)
	mkdir -p $(SITE)
	cp -r site/. $(SITE)/

# Play rounds in real browsers with geng-lang's Playwright: English, Korean
# with Shift inside syllables, Japanese, and Japanese from a German keyboard. Screenshots go to build/screens.
PLAYWRIGHT ?= $(GENG_LANG)/harness/browser-runner/node_modules/playwright

browser-test: site
	mkdir -p $(BUILD)/screens/en $(BUILD)/screens/ko $(BUILD)/screens/ja
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/en 0 5
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ko 1 13 slow
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja 3 0 slow
	mkdir -p $(BUILD)/screens/zh $(BUILD)/screens/zh-tones
	PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/zh 4 0 slow
	CHINESE=tones PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/zh-tones 4 6 slow
	mkdir -p $(BUILD)/screens/ja-de
	KEYBOARD=de PLAYWRIGHT=$(PLAYWRIGHT) $(NODE) tools/browser-play.js $(SITE) $(BUILD)/screens/ja-de 3 10 slow

# Serve the site to the LAN, on every address, IPv4 and IPv6 alike.
PORT ?= 8000

# What the compiler proves about the game, core and web (geng help checks),
# held to checks-baseline.tsv: a fallback that can run and is not marked
# meant, or a check left open, that is not on the list fails. The list is
# empty, and should stay so.
checks: $(BUILD)/gen/Locales.geng
	cd game && $(GENG) checks Main --baseline=../checks-baseline.tsv

serve: site
	@echo "Serving on port $(PORT): http://$$(hostname -I | cut -d' ' -f1):$(PORT)/"
	cd $(SITE) && python3 -m http.server --bind :: $(PORT)

clean:
	rm -rf $(BUILD)
