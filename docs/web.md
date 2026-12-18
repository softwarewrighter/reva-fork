# The browser REPL as a static site

Reva runs in the browser as a WebAssembly VM in a Web Worker
(`components/web/crates/reva-web/www`). This page covers what a page can be told through its
URL, the split view, loading a package from a static directory, and
building the zip you upload to a web host.

```text
just web-zip                      # or: scripts/make-web-zip.sh
#   → target/web/reva-web-VERSION.zip   (and the same tree, unzipped, beside it)
# upload, unzip anywhere on the host, open https://your.host/any/path/reva-web-VERSION/
```

## URL options

| Option | Effect |
|---|---|
| `?canvas=split` | REPL on the left, turtle graphics on the right (below) |
| `?canvas=pane` | graphics in a pane below the REPL |
| `?canvas=window` | graphics in a popup window (the default; a pane where popups are blocked) |
| `?package=DIR/` | load the package in `DIR` (relative to the page) |
| `?include=FILE` | include FILE after start and after each `restart` (repeatable) |
| `?diagnose=NAME` | run `diagnose NAME` before those, e.g. `underflow-at-word`, `execute` or `compile` ([gotchas.md](gotchas.md#stack-underflow-is-a-warning); repeatable) |
| `?eval=TEXT` | feed TEXT once after start (repeatable) |
| `?image=FILE` | start from a saved image instead of booting `reva.f` |
| `?background` | keep running while the tab is hidden (otherwise a running VM pauses there; see [gotchas.md](gotchas.md#a-runaway-loop-pauses)) |

When the URL does not say, the page falls back to the package's `canvas`,
then to its own default: the `reva-canvas` meta tag in `index.html`, which
the web zip sets to `split`. Likewise the `reva-package` meta tag names the
package to open when there is no `?package=`.

## The split view

`?canvas=split` (or `"canvas": "split"` in a package manifest) shows the
REPL and the graphics pane side by side, both full height, 50/50 to start.

- **Drag the divider** to resize; the REPL's share stays within 20–80%.
- **Keyboard:** Tab to the divider, then ←/→ move it 2% (Shift: 10%),
  Home/End go to the limits, Enter collapses or restores the pane.
- **Double-click** the divider to go back to 50/50.
- **Collapse:** the ⟩ button folds the graphics pane to a strip at the right
  edge; the strip's button brings it back.
- **Remembered:** position and collapsed state are kept in localStorage
  (`reva:ui:split`) for the site's origin.
- **Redraws on resize:** the drawing is redrawn at the pane's new
  resolution once a resize settles (120 ms).
- Under 640 px wide the panes stack, REPL above graphics.

The desktop app shows the same split with `--canvas split` or a package's
`"canvas": "split"` (see [desktop.md](desktop.md)).

## The About dialog

The **About** button in the header opens a dialog with:

- the package's entry, when a package is open (from its manifest's
  `about`, below);
- then reva-fork's: version, credits, links to the source and docs, and
  the licenses (`LICENSE`, `LICENSE-MIT`, `docs/licenses.md` on GitHub);
- the build: `VERSION COMMIT DATE` from the page's `reva-build` meta tag,
  which `make-web-zip.sh` and `components/desktop/build.sh` stamp
  (`scripts/build-stamp.sh`; `-dirty` marks uncommitted changes). From
  the source tree it says "development build".

Esc, the Close button or a click outside closes it. It is the same in the
zips, in reva-serve binaries and in the desktop app, where links open in the
system browser.

## The notebook and IUP dialogs

`notebook` opens the TUI notebook on the page
([ui-model.md](ui-model.md#the-tui)), as do other IUP programs' dialogs.
While a dialog is shown, the TUI takes the place of the REPL's output and
input line in the REPL column; the graphics pane stays beside it in the
split view (`?canvas=split`, the live demo's default), so a notebook line
like `needs turtle/fractals 4 koch-demo` draws next to the notebook. The
notebook's text is kept in `notebook.txt`, which the page saves with its
other files in IndexedDB (`reva:fs:/notebook.txt`), so it is there
again after a reload. Try it:
<http://localhost:8000/?canvas=split&eval=needs%20ui/notebook%20notebook>.

## SQLite in the browser

`needs db/sqlite` works on the page: the VM's worker loads SQLite's
official WebAssembly build from jsDelivr the first time a program uses
SQLite (`sqlite.js`; pinned, about 1.5 MB, cached by the browser after the
first time, and not part of this site) and keeps databases in the
browser's private file system. See [sqlite.md](sqlite.md). The About
dialog credits it. Offline (the downloaded zip, `reva-serve` without a
network) SQLite stops with a note; the desktop app has its own SQLite.

## The footer

A line under the REPL shows the copyright, the license, a link to the
source, and which build of the VM is running: version, commit, build host
and build time (hover for the license in full and the exact time). These
come from the WebAssembly module (`reva_build_info_ptr`/`_len`, from
`reva_vm::version`), so they are what `reva -V` and `version` print for
the same build. A package that sets `about.version` leads the line with
its own name and version, `CoSy 2026.1106.2 on reva-fork 2026.1106.2 ·
build ...` (`about.name`, else `title`), and `"sourceLinks": false`
drops the source link (both in the manifest, below; www/about.js
`footerParts`). `components/web/crates/reva-web/index.html` and `favicon.ico` are symlinks
into `www/` for sw-checklist, which looks for them in the crate folder.

## Packages from a static directory: `?package=DIR/`

`DIR/reva-package.json` is the manifest the [desktop app](desktop.md) reads
with `--package DIR`, plus a `files` list, since a static server cannot list
a folder:

```json
{
  "name": "CoSy",
  "title": "CoSy",
  "icon": "cosy.png",
  "id": "cosy",
  "canvas": "split",
  "start": ["start-cosy.f"],
  "files": ["CoSy.f", "util.f", "start-cosy.f"]
}
```

| Key | In the browser |
|---|---|
| `files` | fetched (six at a time) into the VM at `/<file>`, as the desktop app maps the package folder to `/`; a file that fails is a note, not a stop |
| `start` | fetched too, and included after start and after each `restart` |
| `image` | a saved image in the package (`save NAME`, `reva --save-image`), fetched and started from instead of booting `reva.f` (`?image=` in the URL wins); the `start` files are still included after it |
| `title` | page title and header (default `<name> on Reva`; without a package, `Reva Fork` beside Reva's icon) |
| `icon` | the page's icon (favicon) and the logo beside the title in the header (none: no logo) |
| `id` | names the storage prefix, `reva:<id>:fs:` (default from `name`), so two packages on one site keep their files apart |
| `canvas` | where graphics go, unless the URL says |
| `keys` | the key aliases' table, as lines (`"prefix C-o"`, `"e run"`, ...; [iup.md](iup.md#keys-without-function-keys)); the person's own choice in the Keys dialog comes first |
| `dialogs` | `"cells"`: dialogs as character cells, not windows with text panes ([iup.md](iup.md#windows-and-panes)), unless the URL says (`?dialogs=`) |
| `about` | the package's entry in the About dialog: `{ "name", "version", "description", "build", "credits": [text], "links": [{ "label", "url" }] }`, all optional (`name` defaults to `title`; `build` is the package's own commit and date, so a bug report names both layers); only http(s) links become links; `version` also leads the footer |
| `sourceLinks` | `false`: no links to reva-fork's source, neither the footer's `source` nor About's Source and Documentation (reva-fork's credits and license links stay, as its MIT notice needs); for a package whose window should not read as reva-fork's |
| `hint` | replaces Reva's hint in the page header; `` `code` `` in backticks |

Paths must be plain relative paths (no `..`, no leading `/`); others are
skipped with a note. Files the VM writes are stored in the page's storage
(below) and win over the package's copy on the next load, so edits survive
a reload. The desktop app ignores `files` (it reads the folder itself).

## Files: storage and Upload

**Upload.** The header's **Upload** button puts files chosen on your
computer into Reva's files, at `/NAME`, and into the page's storage, so they
are there after a reload too. Then `include NAME` loads a Forth file, as on
the CLI; other files (data, a CoSy `.csy`) are read the same way. The REPL
notes each file and its size, then the space used and available for the
site. A name with spaces cannot be `include`d: rename it first. Upload is
the browser's way around having no file system; the desktop app has none:
its files are a folder on disk (`~/Reva` or the package), so copy a file
there, or open the folder with `--package` (host paths in the desktop
app: [future-features.md](future-features.md)).

- **The name** is the browser's name for the file, exactly as it is (case,
  dots, spaces, non-ASCII), without its folder: the browser never tells a
  page where a chosen file came from. It becomes `/NAME`, stored under
  `reva:fs:/NAME` (`reva:<package>:fs:/NAME` in a package).
- **Replace:** uploading a file of the same name replaces it, in the
  running VM and in storage; the note says "replaced the old copy".
- **Delete:** Forth's `delete ( a n -- )`, e.g. `" hello.f" delete`,
  removes it from the VM and from storage, as for any file Forth deletes.

**Storage.** Files the VM writes and uploads are kept in **IndexedDB**
(database `reva-files`, keys `reva:fs:PATH` or `reva:<package>:fs:PATH`),
as bytes, with room for far more than localStorage's 5 MB (the browser's
quota for the site, usually a share of the free disk). The page opens it
once at start and keeps a copy in memory, so reads stay synchronous;
writes go through to the database in order (`www/store.js`). Where
IndexedDB cannot open, the page falls back to localStorage as before.

**Moving from localStorage.** On first start, files saved in localStorage
by older pages (`reva:fs:` and `reva:<package>:fs:` keys) are moved into
IndexedDB and removed from localStorage, with a note ("1 saved file(s)
moved..."). History and the split position stay in localStorage.

**Pluggable.** The page talks to its storage through the Web Storage
interface (`length`, `key`, `getItem`, `setItem`, `removeItem`), plus
optional `getBytes`/`setBytes` (bytes as bytes) and `usage()`. A host's
`host.js` decides what that object is: the browser's opens IndexedDB, the
desktop app's is a folder on disk. Another host can keep files elsewhere,
for example a CoSy host keeping notebooks on its own server, by returning
an object with the same methods whose writes go to that server.

## The uploadable zip: `just web-zip`

`scripts/make-web-zip.sh` (POSIX sh; `just web-zip` runs it) builds
`reva.wasm` and writes `target/web/NAME-web-VERSION.zip`, holding one
folder `NAME-web-VERSION/`:

```text
index.html  reva.js  reva-worker.js  reva.wasm  host.js  ui.js  canvas.html
split.js  package.js  README.txt  LICENSE.txt  LICENSE-MIT.txt  [pkg/ ...]
```

| Option | Effect |
|---|---|
| `--package DIR` | copy DIR into `pkg/` and open it by default; NAME defaults to its `id` |
| `--canvas MODE` | the default graphics placement (default `split`) |
| `--name NAME`, `--version V` | the zip's name (default `reva`, the workspace version) |
| `--out DIR` | where the zip goes (default `target/web`) |
| `--no-build` | use the `reva.wasm` already built |

With `just`: `just web-zip --package path/to/pkg`. CoSy's zip is built in
its own repository (`just cosy-zip` in ba-cosy-zip-fork), which calls this
script.

To check a zip the way a web host serves it, unzip it into a subdirectory
of any static server:

```text
mkdir -p /tmp/site/a/b && cd /tmp/site/a/b && unzip ~/reva-web-VERSION.zip
python3 -m http.server -d /tmp/site 8000
#   open http://localhost:8000/a/b/reva-web-VERSION/
```

**A rebuilt site is never run stale.** A rebuild unzipped over the old
folder at the same address used to keep running old files. Static hosts
often send no `Cache-Control`, so browsers reuse their copies. Now:

- The page fetches its files with `cache: "no-cache"`: the manifest, the
  package's files, `reva.wasm` and images. An unchanged file costs a 304.
- The zip stamps every module and worker URL, and the UI's wasm, with a
  hash of the site's files (`./reva.js?v=HASH`). A new build is new URLs
  and an unchanged one stays cached.
- The files' times are the last commit's, or the package's newest file
  when that is newer. So a package rebuilt at the same reva-fork commit
  gets newer times, and servers that answer by Last-Modified send the new
  `index.html`.
- The About dialog shows the build's commit, date and site hash, so a
  stale page is easy to tell.

[reva-serve](serve.md) sends `Cache-Control: no-cache` for everything.

`file://` does not work: browsers do not start module workers or fetch
files from `file://` pages. To run the same tree with no server at all,
use [reva-serve](serve.md), which embeds it in one binary.

## The live demo: `just publish`

The plain reva-fork REPL (no package) is published at
<https://softwarewrighter.github.io/reva-fork/> by `just publish`
(`scripts/publish-pages.sh`): it builds the static site with
`make-web-zip.sh` (split view by default), adds `.nojekyll`, and
force-pushes it as one orphan commit to the `gh-pages` branch, which GitHub
Pages serves. Only `main` is published: the tree must be clean and HEAD on
`origin/main`, so the footer's build commit is a released one.
`just publish --dry-run` builds the commit from any HEAD and pushes nothing.

Every `softwarewrighter.github.io` project page shares one origin, so the
demo's saved files (IndexedDB) and history (`reva:` keys in
`localStorage`) share the storage quota with the other projects' demos
there, and those pages could read them.

## Design notes

* **Static and relative, on purpose.** Every URL the page uses is relative to
  `index.html` (`reva.wasm`, `pkg/...`), there is no server logic, and no
  special headers: no SharedArrayBuffer, so no COOP/COEP, which ISP hosts
  rarely let you set. So the same tree works from an ISP's shared hosting,
  GitHub Pages, `python3 -m http.server`, or embedded in `reva-serve`.
* **The manifest is the one contract.** The desktop app, the browser and
  the zip read the same `reva-package.json`; `files` is the only key the
  browser needs that the desktop does not.
* **Defaults in meta tags, not code.** The zip is `www/` plus a package,
  with two `<meta>` values set (`reva-package`, `reva-canvas`). No build
  step rewrites JavaScript, and a URL option still overrides either.
* **Files are per origin.** IndexedDB and localStorage belong to scheme + host + port. A
  site moved to another host starts with no saved files, and the split
  position is remembered per origin too. Storage is optional: where a
  browser blocks it the page says so and works without it.
* **Reproducible zip.** Names are sorted and every entry carries the last
  commit's time, so one commit gives one zip (same SHA-256), which makes a
  zip on a web host easy to match with its source.
* **Resize redraw without a copy.** The graphics page keeps no copy of the
  drawing: on resize it sizes its backing store to the pane and asks the
  VM to send the drawing again (the same `resend` used when a window
  opens), so memory stays bounded and the lines stay sharp at any size.
* **About text is data, not markup.** The manifest's `about` goes into the
  page with `textContent` only, and a link is made only from an http(s)
  URL, so a package cannot inject HTML or a `javascript:` link. The
  desktop's `open_url` command refuses other schemes too.
* **Typing before boot.** Lines entered while a package is still loading
  are queued and fed after its start files.
