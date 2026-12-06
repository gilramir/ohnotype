# Geng is not installed system-wide yet: run it from a checkout of geng-lang.
GENG_LANG ?= $(HOME)/prj/geng-lang
NODE      ?= $(GENG_LANG)/.devbox/nix/profile/default/bin/node
COMPILER  := $(GENG_LANG)/vendor/gren-lang/compiler
GENG      := GENG_BIN=$(COMPILER)/geng GENG_CORE=$(GENG_LANG)/vendor/gren-lang/core $(NODE) $(COMPILER)/app

BUILD := build

.PHONY: test clean

test: $(BUILD)/core-tests
	$(NODE) $(BUILD)/core-tests $(ARGS)

$(BUILD)/core-tests: $(shell find core/src core/tests/src -name '*.geng') core/geng.toml core/tests/geng.toml
	mkdir -p $(BUILD)
	cd core/tests && $(GENG) make Main --output=$(abspath $@)

clean:
	rm -rf $(BUILD)
