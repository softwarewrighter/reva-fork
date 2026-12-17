#!/usr/bin/env bash
# The whole gate (scripts/check.sh) on a commit, in a worktree of its own
# (target/thorough/tree), so work in the checkout goes on meanwhile
# (`just thorough-check`; run it in the background now and then).
#
#   scripts/thorough-check.sh [COMMIT]     default: HEAD (what is committed)
#   scripts/thorough-check.sh --last       the last result, and one running
#
# Runs at low priority.  The log is target/thorough/COMMIT.log; the result
# goes into target/thorough/last, and the exit status is the gate's.  One
# run at a time.  The first builds everything (its own target folder).
# Bash 3.2 compatible.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="$PWD/target/thorough" tree="$PWD/target/thorough/tree"
mkdir -p "$dir"
running() { [[ -f "$dir/pid" ]] && kill -0 "$(cut -d' ' -f1 "$dir/pid")" 2>/dev/null; }

if [[ "${1:-}" == --last ]]; then
    if running; then echo "running: $(cut -d' ' -f2- "$dir/pid")"; fi
    cat "$dir/last" 2>/dev/null || echo "thorough-check: no result yet"
    exit 0
fi
commit=$(git rev-parse --short "${1:-HEAD}^{commit}")
if running; then
    echo "thorough-check: already running ($(cut -d' ' -f2- "$dir/pid")); --last shows its result" >&2
    exit 3
fi
echo "$$ $commit" > "$dir/pid"
trap 'rm -f "$dir/pid"' EXIT

git worktree prune
if [[ -e "$tree/.git" ]]; then
    git -C "$tree" checkout -q --force --detach "$commit"
else
    rm -rf "$tree"
    git worktree add -q --force --detach "$tree" "$commit"
fi
log="$dir/$commit.log"
echo "thorough-check: $commit, log $log"
start=$SECONDS
if (cd "$tree" && nice -n 10 scripts/check.sh) > "$log" 2>&1; then
    result="ok" status=0
else
    result="FAILED: $(sed-rs -e 's|^check: FAILED: ||' <<< "$(grep '^check: FAILED' "$log" || echo 'see the log')")" status=1
fi
echo "$commit $result ($(((SECONDS - start) / 60)) min, $(date '+%Y-%m-%d %H:%M'), $log)" | tee "$dir/last"
[[ $status == 0 ]] || tail -40 "$log"
exit $status
