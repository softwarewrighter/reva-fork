# Reva documentation

Documentation for the portable Reva core, rebuilt from the implementation in
[`components/`](../components/README.md). It replaces the old wiki in [`www/`](../www/), which
describes the deprecated x86 distribution (see [parity.md](parity.md) for
what has been carried over and what has not, yet).

| Page | Covers |
|---|---|
| [A tour](tour.md) | **start here**: the four front ends (start, leave), finding words and libraries, `pp`, files and listing them (the browser's too), the notebook, graphics |
| [Installing Reva](INSTALL.md) | the desktop app's installers from a release: which file, download and check it, install and first start on Windows, macOS and Linux, your files, upgrade, uninstall |
| [Reva on Windows](windows-install.md) | the Windows installer for users without git or Rust: download, SmartScreen, install, first start, files, upgrade, uninstall, problems |
| [Installer test plan](installer-test-plan.md) | for testers of a release: install, check, upgrade and remove it on each system, and the report |
| [Getting started](getting-started.md) | building, the `reva` command, the browser build |
| [Gotchas](gotchas.md) | pitfalls, old and new |
| [Diagnostics](diagnostics.md) | where errors and faults happened, and the opt-in checks (`diagnose`): underflow at the word, `execute` of what is not code, what is compiled and by whom |
| [Parity](parity.md) | old wiki topics and example programs vs. the portable core |
| [Example parity](parity-examples.md) | generated status of every program in `examples/` |
| [Demo script](demo.md) | step by step: what to type in the CLI, the browser and the desktop app, and what you see |
| [Packaging and Windows](packaging.md) | redistributable builds, license notices, installers, signing; building and testing on Windows 10+ |
| [REPL keys and history](repl.md) | Up/Down history, Ctrl-R search, Emacs line editing in every REPL |
| [Browser and static site](web.md) | URL options, the split view, `?package=`, the uploadable zip (`just web-zip`) |
| [reva-serve](serve.md) | the browser REPL (and a package) as one local binary per OS; release builds |
| [Desktop app](desktop.md) | `reva-desktop`: build, run, files on disk, packages |
| [Colour listings](highlight.md) | `pp FILE`, `hl-type`: syntax-highlighted Forth source in every REPL; the token table shared with the blog script |
| [Running Reva's x86](x86-plan.md) | how vx86 runs Reva's machine code and floats, `see`, what legacy programs can expect, what breaks and how it gets ported |
| [IUP dialogs and CD graphics](iup.md) | `needs ui/gui`, `ui/cd`: Reva's GUI programs, where they run, a dialog and a drawing, Reva's examples, limits |
| [Plan: IUP programs](iup-plan.md) | the plan for running Reva's IUP GUI programs and CoSy's TUI (stage 1 done) |
| [The UI model](ui-model.md) | IUP's elements, attributes, callbacks, keys and layout (in character cells) as the Rust model the iup library and the TUI build on: scope and rules |
| [SQLite](sqlite.md) | `needs db/sqlite`: databases through the `~db` words, in the CLI, the desktop app and the browser |
| [Porting from Windows](porting-from-windows.md) | `reva --port-check`: find Windows-only paths and shell commands in Forth sources, and write portable copies |
| [Reva 7.0 compatibility](compat-reva70.md) | `needs compat/reva70`: Reva 7.0's ui/gui, ui/iup and words for programs written for 7.0 (CoSy), opt-in |
| [CoSy in reva-fork](cosy-in-reva.md) | the ways to run CoSy (built in ba-cosy-zip-fork; no CoSy code here): what works today, what is planned |
| [Turtle graphics](turtle.md) | `~turtle`: Logo-style drawing in a graphics window; fractal demos; SVG |
| [Portability](portability.md) | what stops on the portable core (native libraries, `shell`, x87/SIMD) and why |
| [Licenses](licenses.md) | third-party files, their licenses, and the no-copyleft check |
| [Design](design.md) | how the portable core works and why |
| [sed-rs asks](sed-rs-asks.md) | what this repository needs from an updated sed-rs (in-place editing, ranges, literal patterns), from using it here |
| [reg-rs asks](reg-rs-asks.md) | what this repository needs from reg-rs: to build and run on Windows (no `file-lock`, no `kill`), for the goldens in Windows CI |
| [agentrail asks](agentrail-asks.md) | what this repository asked of agentrail: session logs that do not outgrow the repository (where the space went, how much can be avoided; answered) |
| [Future features](future-features.md) | ideas discussed and not scheduled, with why they wait (host paths in the desktop app) |
| [Code metrics](code-metrics.md) | how the Rust code is shaped: components, limits, rules, and what to do when a part is full |

## Conventions: every sample is executed

A Forth sample is a `forth` block followed by an `output` block:

```forth
: sq dup * ;
7 sq .
```
```output
49
```

`scripts/doc-check.sh` feeds each `forth` block to a fresh `reva` and
compares the result with the `output` block (ignoring trailing spaces); the
regression suite runs it over these pages. A page cannot drift from the
implementation without a test failing. When adding a sample, run it first and
paste what `reva` actually prints, then check that it is *right*.
