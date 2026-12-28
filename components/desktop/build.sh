#!/usr/bin/env bash
# Build the Reva desktop app.
#
#   components/desktop/build.sh            build target/release/reva-desktop
#   components/desktop/build.sh --install  ... and install it as `reva-desktop` (cargo install)
#   components/desktop/build.sh --bundle [ARGS]  ... and make installers (.deb/.rpm, .app/.dmg; needs
#                                         tauri-cli); ARGS go to cargo tauri build (scripts/make-installer.sh)
#
# Steps: build the WebAssembly VM (scripts/build-web.sh), assemble the
# page into components/desktop/dist (the browser page, with components/desktop/host.js in place of
# the browser's), then compile the native shell, which embeds dist.
# Linux needs WebKitGTK 4.1 headers (Debian/Ubuntu: libwebkit2gtk-4.1-dev);
# macOS needs only Xcode's command line tools.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
"$here/../../scripts/build-web.sh" >/dev/null
www="$here/../web/crates/reva-web/www"
rm -rf "$here/dist" && mkdir -p "$here/dist"
cp "$www/index.html" "$www/reva.js" "$www/reva-worker.js" "$www/reva.wasm" \
   "$www/ui.js" "$www/tui.js" "$www/canvas.html" "$www/split.js" "$www/package.js" "$www/about.js" "$www/lineedit.js" "$www/ansi.js" "$www/sqlite.js" "$www/store.js" "$www/upload.js" "$www/favicon.png" "$here/dist/"
# the build stamp for the About dialog (reva-build meta tag)
stamp=$("$here/../../scripts/build-stamp.sh")
awk -v build="$stamp" '
    index($0, "<meta name=\"reva-build\" content=\"\">") { sub(/content=""/, "content=\"" build "\"") }
    { print }' "$www/index.html" > "$here/dist/index.html"
cp "$here/host.js" "$here/dist/host.js"
rm -rf "$here/dist/ui" && cp -R "$www/ui" "$here/dist/ui"
cp -R "$www/panes" "$here/dist/panes"
cd "$here"
mode="${1:-}"
# On a Mac the bundles' folders are links into target/bundles.noindex:
# Spotlight skips a folder named *.noindex, so a test build's .app does not
# show in the Mac's Apps (Launchpad) as if installed.
if [[ "$mode" == --bundle && "$(uname -s)" == Darwin ]]; then
    for rel in release universal-apple-darwin/release; do
        link="$here/../../target/$rel/bundle" real="$here/../../target/bundles.noindex/${rel//\//-}"
        mkdir -p "$real" "$(dirname "$link")"
        [[ -L "$link" ]] || rm -rf "$link"
        ln -sfn "$real" "$link"
    done
fi
[[ $# -gt 0 ]] && shift
case "$mode" in
    --install) cargo install --locked --path crates/reva-desktop ;;
    # installers carry the release version (VERSION), not tauri.conf.json's
    --bundle)  (cd crates/reva-desktop && cargo tauri build \
                   --config "{\"version\": \"$(tr -d ' \n' < "$here/../../VERSION")\"}" "$@") ;;
    *)         cargo build --release ;;
esac
[[ "$mode" == --install || "$mode" == --bundle ]] || echo "built: $(cd "$here/../.." && pwd)/target/release/reva-desktop"
