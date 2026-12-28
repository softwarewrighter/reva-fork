#!/usr/bin/env bash
# The whole gate, as CI and scripts/thorough-check.sh run it (`just
# thorough-check`); after each feature, scripts/fast-check.sh.
#
#   scripts/check.sh            all of it
#   scripts/check.sh --fast     skip the desktop component (Tauri)
#
# Runs, and stops at the first failure:
#   1. every component (components/*, one Cargo workspace each) but the
#      desktop: cargo fmt --check, clippy -D warnings, tests (release);
#      and every component on the same version
#   2. the WebAssembly build and its node tests
#   3. components/desktop: cargo fmt --check, clippy -D warnings, tests
#   *. release-check.sh: the CLI, the web page, reva-serve and (without
#      --fast) the desktop app, built through the just recipes, show VERSION
#      and this commit
#   4. the reg-rs goldens on the release CLI, every one passing on macOS
#      and Linux alike
#   5. the license check
#   6. sw-checklist: its FAIL count may not exceed SW_CHECKLIST_MAX_FAILS
#
# Bash 3.2 compatible (macOS /bin/bash).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"

# sw-checklist FAILs: 51 on 2026-10-26, 49 after edition 2024, 47 after
# the web checks, 46 after the split of reva-vm, 40 after the word
# families (local-comp-words), 27 after vx86 (local-comp-x86), 22 after the
# machine (local-comp-core), 18 after the host (local-comp-host), 15 after
# vlib (local-comp-vlib), 7 after the CLI (local-comp-cli), 0 after the
# front ends (local-comp-front-ends).  It stays 0: the checklist is required.
SW_CHECKLIST_MAX_FAILS=0

fast=0
for a in "$@"; do
    case "$a" in
        --fast) fast=1 ;;
        *) echo "check: unknown option $a" >&2; exit 2 ;;
    esac
done

step() { printf '\n== %s\n' "$*"; }
fail() { printf '\ncheck: FAILED: %s\n' "$*" >&2; exit 1; }

# The components the core builds from, dependencies first; the desktop
# (Tauri, a few hundred crates) is step 3.
COMPONENTS="macros x86-types x86-decode x86-alu x86-exec x86 host-base vfs host core-parts canvas cd ui ui-layout ui-grid ui-web core core-run iup vlib words-base words-interp words-dict words-os words vm sqlite cli-edit cli-host cli web serve"

# The release version lives in VERSION (YYYY.MMDD.N, no leading zero in
# MMDD); the crates all keep one fixed version.
grep -qE '^[0-9]{4}\.[1-9][0-9]{2,3}\.[0-9]+$' "$root/VERSION" \
    || fail "VERSION: '$(cat "$root/VERSION")' is not YYYY.MMDD.N"
version() { awk -F'"' '/^version *=/ { print $2; exit }' "$root/components/$1/Cargo.toml"; }
for c in $COMPONENTS; do
    step "components/$c: fmt, clippy, tests"
    (cd "$root/components/$c" && cargo fmt --check) || fail "$c: cargo fmt --check (run cargo fmt in components/$c)"
    (cd "$root/components/$c" && cargo clippy -q --workspace --all-targets -- -D warnings) || fail "$c: clippy"
    (cd "$root/components/$c" && cargo test -q --release --workspace) || fail "$c: tests"
    [[ "$(version "$c")" == "$(version vm)" ]] || fail "$c: version $(version "$c"), not $(version vm) as components/vm"
done

step "web: wasm build, node tests"
"$root/scripts/build-web.sh" >/dev/null || fail "web: build-web.sh"
for t in smoke lineedit ansi store about cd-pixels panes; do
    # quiet when it passes; its transcript when it fails (in CI, the only look)
    if ! out=$(node "$root/components/web/crates/reva-web/test/$t.mjs" 2>&1); then
        echo "$out" | tail -40
        fail "web: test/$t.mjs"
    fi
done

if [[ $fast -eq 0 ]]; then
    step "desktop: fmt, clippy, tests"
    (cd "$root/components/desktop" && cargo fmt --check) || fail "desktop: cargo fmt --check"
    "$root/components/desktop/build.sh" >/dev/null 2>&1 || fail "desktop: build.sh (run it for details)"
    (cd "$root/components/desktop" && cargo clippy -q --workspace --all-targets -- -D warnings) || fail "desktop: clippy"
    (cd "$root/components/desktop" && cargo test -q --workspace) || fail "desktop: tests"
fi

step "goldens (reg-rs, release CLI)"
out=$(cd "$root" && REVA=target/release/reva scripts/regress.sh 2>&1) || true
echo "$out" | grep -E 'passed|FAIL' || fail "goldens: no summary from regress.sh"
failed=$(echo "$out" | sed -n 's/^ *FAIL: *//p' | tr '\n' ' ')
if [[ -n "$failed" ]]; then
    # the differences, for a run nobody can look at again (CI)
    for t in $failed; do (cd "$root" && REVA=target/release/reva scripts/regress.sh -vv -p "$t" 2>&1 | tail -30) || true; done
    fail "goldens: $failed(details: REVA=target/release/reva scripts/regress.sh -v -p NAME)"
fi

step "release-check: every deliverable shows VERSION and this commit"
if [[ $fast -eq 0 ]]; then
    "$root/scripts/release-check.sh" || fail "release-check.sh (just release-check)"
else
    "$root/scripts/release-check.sh" --no-desktop || fail "release-check.sh --no-desktop"
fi

step "licenses"
"$root/scripts/license-check.sh" || fail "license-check.sh"

step "sw-checklist"
# sw-checklist exits 1 while it has FAILs; the count below is the test.
summary=$(cd "$root" && { sw-checklist 2>&1 || true; } | grep '^Summary:') || fail "sw-checklist did not run"
echo "$summary"
fails=$(echo "$summary" | sed -n 's/.* \([0-9][0-9]*\) failed.*/\1/p')
[[ -n "$fails" ]] || fail "sw-checklist: cannot read the FAIL count"
[[ "$fails" -le "$SW_CHECKLIST_MAX_FAILS" ]] ||
    fail "sw-checklist: $fails FAILs, more than $SW_CHECKLIST_MAX_FAILS (sw-checklist -v | grep FAIL)"

printf '\ncheck: ok\n'
