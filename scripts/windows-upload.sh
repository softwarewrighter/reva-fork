#!/usr/bin/env bash
# windows-upload.sh -- build reva-fork's Windows test build on this Mac (or
# Linux) and put it on GitHub for testers: a pre-release under the tag
# windows-test (not a release: no v tag, so no workflow runs), its files
# replaced each time, at fixed names an install script fetches:
#
#   reva-fork-windows-x64-setup.exe  the installer (plain Reva, per user)
#   reva-fork-windows-x64.zip        reva-desktop.exe, sqlite3.dll, the
#                                    licences and Workbench (tests/workbench)
#   get-windows.ps1                  fetches, checks and installs either
#   SHA256SUMS
#
#   scripts/windows-upload.sh [--no-build] [--dry-run]    (just windows-upload)
#
# The build is cross-compiled (scripts/make-installer.sh --windows: needs
# cargo-xwin, NSIS and LLVM with lld).  HEAD must be pushed: the tag points
# at it.  --dry-run makes the files in target/windows-upload, uploads nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
tag=windows-test build=1 upload=1
for a in "$@"; do
    case "$a" in
        --no-build) build=0 ;;
        --dry-run) upload=0 ;;
        *) sed -n '2,18p' "$0" | cut -c3-; exit 2 ;;
    esac
done
head=$(git rev-parse HEAD)
if [[ $upload == 1 ]]; then
    git fetch -q origin
    [[ -n "$(git branch -r --contains "$head")" ]] \
        || { echo "windows-upload: HEAD ($head) is not on GitHub: push it first" >&2; exit 1; }
fi
[[ $build == 0 ]] || scripts/make-installer.sh --windows
exe=target/x86_64-pc-windows-msvc/release/reva-desktop.exe
setup=$(ls target/installer/*_x86_64-setup.exe | head -1)
[[ -f $exe && -f $setup && -f target/sqlite/sqlite3.dll ]] \
    || { echo "windows-upload: no Windows build (run without --no-build)" >&2; exit 1; }

out=target/windows-upload
rm -rf "$out" && mkdir -p "$out/zip/workbench"
cp "$exe" target/sqlite/sqlite3.dll LICENSE LICENSE-MIT LICENSING.md docs/licenses.md "$out/zip/"
# Workbench as committed: not the notes a run here saved
git ls-files tests/workbench | while IFS= read -r f; do cp "$f" "$out/zip/workbench/"; done
(cd "$out/zip" && zip -qr ../reva-fork-windows-x64.zip .)
rm -rf "$out/zip"
cp "$setup" "$out/reva-fork-windows-x64-setup.exe"
cp scripts/get-windows.ps1 "$out/"
files=(reva-fork-windows-x64-setup.exe reva-fork-windows-x64.zip get-windows.ps1)
(cd "$out" && shasum -a 256 "${files[@]}" > SHA256SUMS)
ls -l "$out"

version=$(tr -d ' \n' < VERSION) short=$(git rev-parse --short HEAD)
dirty=$(git status --porcelain --untracked-files=no | grep -q . && echo " (with uncommitted changes)" || true)
notes="A test build for Windows, not a release: reva-fork $version at $short$dirty, cross-compiled on a Mac (scripts/windows-upload.sh). Unsigned: SmartScreen asks (More info, Run anyway).

In PowerShell, the installer:

    & ([scriptblock]::Create((irm https://github.com/softwarewrighter/reva-fork/releases/download/$tag/get-windows.ps1)))

or the program, sqlite3.dll and Workbench in a folder, no install:

    & ([scriptblock]::Create((irm https://github.com/softwarewrighter/reva-fork/releases/download/$tag/get-windows.ps1))) -Portable

SHA256SUMS lists the files' SHA-256; get-windows.ps1 checks them."
if [[ $upload == 0 ]]; then
    echo "windows-upload: --dry-run: nothing uploaded"
    exit 0
fi
# a fresh pre-release each time: the tag moves to HEAD, the names stay
gh release delete "$tag" --cleanup-tag --yes 2>/dev/null || true
gh release create "$tag" --prerelease --target "$head" \
    --title "Windows test build: $version ($short)" --notes "$notes" \
    "$out/${files[0]}" "$out/${files[1]}" "$out/${files[2]}" "$out/SHA256SUMS"
echo "windows-upload: https://github.com/$(gh repo view --json nameWithOwner --jq .nameWithOwner)/releases/tag/$tag"
