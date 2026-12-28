#!/usr/bin/env bash
# release-upload.sh -- publish a release of plain Reva from this Mac (the
# user, 2026-12-28: releases are built locally, GitHub only hosts the
# files; no workflow builds them).  The pre-release vVERSION (VERSION's
# text) on main's HEAD, with:
#
#   Reva_VERSION_universal.dmg       macOS (built here, natively)
#   Reva_VERSION_x86_64-setup.exe    Windows (cross-compiled here:
#                                    scripts/make-installer.sh --windows)
#   check-installed.sh, check-installed.ps1   a tester's checks
#   any --add FILE (a .deb built on Linux, for example)
#   SHA256SUMS
#
#   scripts/release-upload.sh [--no-build] [--dry-run] [--add FILE]...
#   scripts/release-upload.sh --append FILE...   (just release-upload)
#
# The release is made from main: HEAD must be origin/main, VERSION its
# version, and no release vVERSION may exist yet.  --append adds files to
# the existing release vVERSION and their lines to its SHA256SUMS.
# --dry-run makes the files in target/release-upload, uploads nothing.
# The installers are built, not installed: their install checks open
# windows (tests/check-installed.sh), so they are the testers' job.
set -euo pipefail
cd "$(dirname "$0")/.."
build=1 upload=1 append=0 extra=()
while [[ $# -gt 0 ]]; do
    case "$1" in
        --no-build) build=0 ;;
        --dry-run) upload=0 ;;
        --add) extra+=("$2"); shift ;;
        --append) append=1 ;;
        -*) sed -n '2,22p' "$0" | cut -c3-; exit 2 ;;
        *) [[ $append == 1 ]] || { sed -n '2,22p' "$0" | cut -c3-; exit 2; }
           extra+=("$1") ;;
    esac
    shift
done
version=$(tr -d ' \r\n' < VERSION) tag="v$(tr -d ' \r\n' < VERSION)"
for f in ${extra[@]+"${extra[@]}"}; do [[ -f $f ]] || { echo "release-upload: no file $f" >&2; exit 1; }; done
out=target/release-upload

if [[ $append == 1 ]]; then
    [[ ${#extra[@]} -gt 0 ]] || { echo "release-upload: --append needs files" >&2; exit 1; }
    rm -rf "$out" && mkdir -p "$out"
    gh release download "$tag" --pattern SHA256SUMS --dir "$out"
    for f in "${extra[@]}"; do
        cp "$f" "$out/" && (cd "$out" && shasum -a 256 "$(basename "$f")" >> SHA256SUMS)
    done
    [[ $upload == 1 ]] || { cat "$out/SHA256SUMS"; echo "release-upload: --dry-run: nothing uploaded"; exit 0; }
    (cd "$out" && gh release upload "$tag" --clobber ./*)
    echo "release-upload: added to $tag: ${extra[*]}"
    exit 0
fi

head=$(git rev-parse HEAD)
if [[ $upload == 1 ]]; then
    git fetch -q origin
    [[ "$head" == "$(git rev-parse origin/main)" ]] \
        || { echo "release-upload: HEAD is not origin/main: a release is made from main" >&2; exit 1; }
    [[ -z "$(git status --porcelain --untracked-files=no)" ]] \
        || { echo "release-upload: uncommitted changes" >&2; exit 1; }
    ! gh release view "$tag" >/dev/null 2>&1 \
        || { echo "release-upload: $tag exists (--append adds files to it)" >&2; exit 1; }
fi

mkdir -p "$out"
if [[ $build == 1 ]]; then
    rm -rf "$out" && mkdir -p "$out"
    scripts/make-installer.sh | grep '^installer:'
    cp target/installer/*.dmg "$out/"
    scripts/make-installer.sh --windows | grep '^installer:'
    cp target/installer/*-setup.exe "$out/"
fi
dmg="Reva_${version}_universal.dmg" exe="Reva_${version}_x86_64-setup.exe"
[[ -f $out/$dmg && -f $out/$exe ]] \
    || { echo "release-upload: no $dmg and $exe in $out (run without --no-build)" >&2; exit 1; }
cp tests/check-installed.sh tests/check-installed.ps1 "$out/"
for f in ${extra[@]+"${extra[@]}"}; do cp "$f" "$out/"; done
rm -f "$out/SHA256SUMS"
(cd "$out" && shasum -a 256 * > ../release-upload.sums && mv ../release-upload.sums SHA256SUMS)
ls -l "$out"

repo=https://github.com/softwarewrighter/reva-fork/blob/main
notes="Reva $version, a pre-release: built on a Mac from main at $(git rev-parse --short HEAD) (scripts/release-upload.sh), the Windows installer cross-compiled. Unsigned.

| System | File | Install |
|---|---|---|
| Windows 10 and 11 (x64) | \`$exe\` | run it; SmartScreen: More info, Run anyway ([Reva on Windows]($repo/docs/windows-install.md)) |
| macOS (Apple Silicon, Intel) | \`$dmg\` | open it, drag Reva to Applications; first start: System Settings, Privacy & Security, Open Anyway |

Linux and other systems: build from [source]($repo/docs/getting-started.md) until their installers follow.

**Check the download.** \`SHA256SUMS\` lists each file's SHA-256 ([how]($repo/docs/INSTALL.md)).

**Check an installed app.** \`bash check-installed.sh /Applications/Reva.app/Contents/MacOS/reva-desktop \"\" $version\`, or on Windows
\`powershell -ExecutionPolicy Bypass -File check-installed.ps1 -App \"\$env:LOCALAPPDATA\\Reva\\reva-desktop.exe\" -RevaVersion $version\`.
Testers: [the installer test plan]($repo/docs/installer-test-plan.md).

More: [install]($repo/docs/INSTALL.md), [packaging]($repo/docs/packaging.md), [changes]($repo/CHANGES.md)."
if [[ $upload == 0 ]]; then
    echo "release-upload: --dry-run: nothing uploaded"
    exit 0
fi
(cd "$out" && gh release create "$tag" --prerelease --target "$head" \
    --title "Reva $version" --notes "$notes" ./*)
echo "release-upload: https://github.com/softwarewrighter/reva-fork/releases/tag/$tag"
