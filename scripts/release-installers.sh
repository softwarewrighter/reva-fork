#!/usr/bin/env bash
# The installers a release publishes, for this OS (.github/workflows/release.yml):
# plain Reva, built, installed as a user does, checked and uninstalled.
#
#   scripts/release-installers.sh [OUT]     the installers into OUT
#                                           (default target/release-installers)
#
# 1. build plain Reva's installer (scripts/make-installer.sh, no package):
#    macOS a universal .dmg, Linux a .deb, Windows an NSIS setup.exe; the
#    .rpm is not published (no one tests it: the user, 2026-12-08)
# 2. Linux: the newest glibc symbol the app needs must be at most
#    GLIBC_MAX (default 2.39, Ubuntu 24.04's; Debian 13 has 2.41).  The
#    oldest systems supported (the user, 2026-12-08): Ubuntu 24.04 and
#    Debian 13, the first with the SQLite rusqlite needs (3.45)
# 3. install it as a user does (macOS: the .dmg mounted and the app copied
#    out; Linux: apt; Windows: setup.exe /S, per user), check it
#    (tests/check-installed.sh; Windows: the .ps1 too), uninstall it
#
# Installs and uninstalls on this machine (Linux: sudo apt): for CI runners.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/target/release-installers}"
rm -rf "$out" && mkdir -p "$out"
out="$(cd "$out" && pwd)"
version=$(tr -d ' \r\n' < "$root/VERSION")
# the real path: macOS's temp folder is under /var, a symlink
work=$(cd "$(mktemp -d)" && pwd -P)
os=$(uname -s)
case "$os" in MINGW*|MSYS*|CYGWIN*) os=Windows ;; esac
step() { echo; echo "== $*"; }
fail=0

step "build plain Reva $version"
"$root/scripts/make-installer.sh" | grep '^installer:'
inst=$(find "$root/target/installer" -maxdepth 1 \( -name '*.dmg' -o -name '*.deb' -o -name '*-setup.exe' \) | head -1)
[[ -n "$inst" ]] || { echo "release-installers: no installer was made" >&2; exit 1; }
cp "$inst" "$out/"
echo "release: $out/$(basename "$inst")"

step "install $(basename "$inst")"
case "$os" in
    Darwin)
        mnt="$work/mnt"
        mkdir -p "$mnt" "$work/Applications"
        hdiutil attach -nobrowse -readonly -mountpoint "$mnt" "$inst" >/dev/null
        bundle=$(find "$mnt" -maxdepth 1 -name '*.app' | head -1)
        cp -R "$bundle" "$work/Applications/"
        hdiutil detach "$mnt" >/dev/null
        bundle="$work/Applications/$(basename "$bundle")"
        app=$(find "$bundle/Contents/MacOS" -type f | head -1) ;;
    Linux)
        pkg=$(dpkg-deb -f "$inst" Package)
        sudo apt-get install -y "$inst" >/dev/null
        app=$(dpkg -L "$pkg" | grep '^/usr/bin/' | head -1)
        need=$(objdump -T "$app" | grep -o 'GLIBC_[0-9.]*' | sed 's/GLIBC_//' | sort -uV | tail -1)
        max="${GLIBC_MAX:-2.39}"
        if [[ "$(printf '%s\n%s\n' "$need" "$max" | sort -V | tail -1)" == "$max" ]]; then
            echo "ok   needs glibc $need (at most $max: Ubuntu 24.04, Debian 13)"
        else
            echo "FAIL needs glibc $need, newer than $max: build on an older system"; fail=1
        fi ;;
    Windows)
        "$inst" //S
        dir="$LOCALAPPDATA/Reva"
        app=$(find "$dir" -maxdepth 1 -name '*.exe' ! -name 'uninstall.exe' | head -1) ;;
esac
echo "installed: $app"

step "check it"
"$root/tests/check-installed.sh" "$app" "" "$version" || fail=1
if [[ $os == Windows ]]; then
    powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$root/tests/check-installed.ps1")" \
        -App "$(cygpath -w "$app")" -RevaVersion "$version" || fail=1
fi

step "uninstall"
case "$os" in
    Darwin) rm -rf "$bundle" ;;
    Linux) sudo apt-get remove -y "$pkg" >/dev/null ;;
    Windows)
        "$dir/uninstall.exe" //S
        # the uninstaller copies itself and returns at once
        for _ in $(seq 60); do [[ -e "$app" ]] || break; sleep 1; done ;;
esac
if [[ -e "$app" ]]; then echo "FAIL the app is gone"; fail=1; else echo "ok   the app is gone"; fi
rm -rf "$work"
exit $fail
