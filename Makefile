# Gates. Independent parts run side by side; every part still runs every time.
SHELL := /bin/bash
BIN := node_modules/.bin
JOBS ?= 2
PACKAGES := core capture ui extension runner lab site
.DEFAULT_GOAL := help
.PHONY: help setup check-fast check-code check full types lint unit deps text identity coverage duplication e2e bundle build results bench overhead layout audit $(addprefix types-,$(PACKAGES))

help: ## Show the targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "%-14s %s\n", $$1, $$2}'

setup: ## Install packages, hooks and the test browser
	npm ci --ignore-scripts --no-audit --no-fund
	git config core.hooksPath .githooks
	$(BIN)/playwright install chromium

check-fast: ## Types, lint, unit tests, dependency direction, text and identity
	@$(MAKE) --no-print-directory -j$(JOBS) --output-sync=target types lint deps text identity unit

check: check-code ## check-fast plus coverage, duplication, bundle and end-to-end tests
	@$(MAKE) --no-print-directory e2e

check-code: ## Everything in check but the end-to-end tests
	@$(MAKE) --no-print-directory -j$(JOBS) --output-sync=target types lint deps text identity duplication
	@$(MAKE) --no-print-directory build
	@$(MAKE) --no-print-directory -j$(JOBS) --output-sync=target coverage bundle

full: check ## check plus layout seeds, results, benchmark and site audit
	@$(MAKE) --no-print-directory layout
	@$(MAKE) --no-print-directory results
	@$(MAKE) --no-print-directory bench
	@$(MAKE) --no-print-directory overhead
	@$(MAKE) --no-print-directory audit

types: $(addprefix types-,$(PACKAGES)) ; @$(BIN)/tsc -p tsconfig.json
$(addprefix types-,$(PACKAGES)): types-%: ; @$(BIN)/tsc -p packages/$*/tsconfig.json
lint: ; @$(BIN)/biome check --error-on-warnings .
deps: ; @node scripts/check-deps.mjs
text: ; @node scripts/check-text.mjs
identity: ; @node scripts/check-identity.mjs
# Tests that open a browser from Node take longest. They run with the coverage in `make check`.
unit: ; @$(BIN)/vitest run --exclude 'packages/lab/test/walk.test.ts' --exclude 'packages/lab/test/timers.test.ts' --exclude 'packages/lab/test/heldout.test.ts' --exclude 'packages/runner/test/browser/**'
coverage: ; @$(BIN)/vitest run --coverage
duplication: ; @$(BIN)/jscpd
build: ; @node scripts/build.mjs
bundle: ; @node scripts/check-bundle.mjs
e2e: ; @$(BIN)/playwright test $(PART)
layout: ; @node scripts/layout.mjs
results: ; @node scripts/results.mjs
bench: ; @node scripts/bench.mjs
overhead: ; @$(BIN)/playwright test --config playwright.bench.config.ts
audit: ; @node packages/site/bench/lighthouse.mjs
