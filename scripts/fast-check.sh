#!/usr/bin/env bash
# The quick gate (`just fast-check`, and `just check` unless
# REVA_CHECK=thorough): what this branch changed since dev, committed or
# not, checked in a minute or two, after each feature.
#
#   scripts/fast-check.sh [BASE]        changes since BASE (default: dev)
#
#   - each changed component: fmt, clippy -D warnings, its tests
#   - every golden but the slow ones (SLOW below), in parallel, if
#     anything they run changed
#   - the wasm build and its node tests, if the page or the VM changed
#   - changed Markdown: scripts/doc-check.sh; licenses if a manifest or a
#     lock file changed; sw-checklist (0 FAILs)
#
# What it leaves out (components that only depend on a changed one, the
# desktop app's build, release-check, the slow goldens, other systems) is
# for scripts/thorough-check.sh, run in the background now and then, and
# CI.  Stops at the first failure.  Bash 3.2 compatible.
set -euo pipefail
cd "$(dirname "$0")/.."
SLOW="parity-examples"      # 3 minutes of the suite's 3.5 (2026-12-16)

step() { printf '\n== %s\n' "$*"; }
fail() { printf '\nfast-check: FAILED: %s\n' "$*" >&2; exit 1; }
start=$SECONDS

base="${1:-}"
if [[ -z "$base" ]]; then
    base=dev
    git rev-parse -q --verify "$base" >/dev/null || base=origin/dev
fi
from=$(git merge-base HEAD "$base") || fail "no common commit with $base"
changed=$({ git diff --name-only "$from"; git ls-files --others --exclude-standard; } | sort -u)
[[ -n "$changed" ]] || { echo "fast-check: nothing changed since $base"; exit 0; }
has() { grep -qE "$1" <<< "$changed"; }

for c in $(sed-rs -e 's|^components/\([^/]*\)/.*|\1|' <<< "$(grep -E '^components/[^/]+/' <<< "$changed" || true)" | sort -u); do
    [[ -f "components/$c/Cargo.toml" ]] || continue
    # the desktop's tests need its page built; clippy does not need them run
    step "components/$c"
    (cd "components/$c" && cargo fmt --check) || fail "$c: cargo fmt --check"
    if [[ "$c" == desktop ]]; then
        components/desktop/build.sh >/dev/null || fail "desktop: build.sh"
    fi
    (cd "components/$c" && cargo clippy -q --workspace --all-targets -- -D warnings) || fail "$c: clippy"
    if [[ "$c" == desktop ]]; then
        (cd "components/$c" && cargo test -q --workspace) || fail "$c: tests"
    else
        (cd "components/$c" && cargo test -q --release --workspace) || fail "$c: tests"
    fi
done

if has '^(components/|src/|lib/|examples/|tests/|work/reg-rs/|docs/|scripts/|VERSION|\.cargo/)'; then
    step "goldens, in parallel (not: $SLOW)"
    cargo build -q --release --manifest-path components/cli/Cargo.toml || fail "the release CLI"
    # reg-rs cannot leave tests out, so it runs a copy without the slow ones
    copy="$PWD/target/fast-goldens"
    rm -rf "$copy" && mkdir -p "$copy"
    cp work/reg-rs/*.rgt work/reg-rs/*.out "$copy/"
    for f in work/reg-rs/*.err; do [[ ! -f "$f" ]] || cp "$f" "$copy/"; done
    for t in $SLOW; do rm -f "$copy/$t".*; done
    REG_RS_DATA_DIR="$copy" REVA=target/release/reva "${REG_RS:-reg-rs}" run --parallel -vv \
        > target/fast-goldens.log 2>&1 || { tail -60 target/fast-goldens.log; fail "goldens (target/fast-goldens.log)"; }
    grep -E 'passed' target/fast-goldens.log || fail "goldens: no summary"
fi

if has '^(components/|src/|lib/|\.cargo/|tests/workbench/)'; then
    step "the page: wasm build, node tests"
    scripts/build-web.sh >/dev/null || fail "build-web.sh"
    for t in smoke lineedit ansi store about panes; do
        out=$(node "components/web/crates/reva-web/test/$t.mjs" 2>&1) || { tail -40 <<< "$out"; fail "web: test/$t.mjs"; }
    done
fi

docs=$(grep -E '\.md$' <<< "$changed" | grep -v '^\.agentrail' || true)
if [[ -n "$docs" ]]; then
    step "Markdown"
    for f in $docs; do [[ ! -f "$f" ]] || REVA=target/release/reva scripts/doc-check.sh "$f" || fail "doc-check.sh $f"; done
fi
if has '(Cargo\.(toml|lock)|deny\.toml)$'; then
    step "licenses"
    scripts/license-check.sh || fail "license-check.sh"
fi

step "sw-checklist"
summary=$({ sw-checklist 2>&1 || true; } | grep '^Summary:') || fail "sw-checklist did not run"
echo "$summary"
[[ "$summary" == *" 0 failed"* ]] || fail "sw-checklist (sw-checklist -v | grep FAIL)"

printf '\nfast-check: ok (%d s)\n' $((SECONDS - start))
