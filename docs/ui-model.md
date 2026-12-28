# The UI model

The first step of [running IUP programs](iup-plan.md) (saga step
`local-ui-model`): a model of the IUP world in Rust, with no VM and no
rendering. The `iup` virtual library (`local-iup`) answers Reva's IUP
calls over it; the cell-grid renderer (`local-ui-grid`) and the terminal
backend (`local-ui-terminal`) draw it. IUP's API is reimplemented from its
documentation; nothing of IUP is used or redistributed
([licenses](licenses.md)).

## Components

| Component | Crate | What |
|---|---|---|
| `ui` | reva-ui-base | the vocabulary: element kinds by IUP's class names, IUP's key codes and names, the change stream and its text form |
| | reva-ui-text | editable text: characters, caret, selection; lines and columns; IUP's position forms; editing keys |
| | reva-ui-tree | the element tree: creating, appending, destroying; attributes with IUP's inheritance and defaults; callbacks by name; relations |
| | reva-ui | the model a program's UI is: text attributes computed from the edited text, showing and hiding dialogs, the focus, events and the callbacks they run |
| `ui-layout` | reva-ui-layout | IUP's layout in character cells: natural sizes, SIZE, EXPAND, boxes |

None has a dependency outside the repository, so the VM can use them as
it is (docs/design.md 4: no dependencies).

## Scope

What `lib/ui/iup` binds (about 75 C functions), what `lib/ui/gui` makes of
it (136 words), and what the 20 programs in `examples/iup` and CoSy's
`Tui.f` use (70 of the words; Tui.f 33) fixed the scope.

**Elements** (reva-ui-base's `Kind`): dialog, vbox, hbox, zbox, fill,
frame, radio, cbox, sbox, tabs, label, button, toggle, text, multiline,
list, canvas, matrix, menu, item, submenu, separator, file dialog,
message dialog, timer, image, user. Containers hold children (a dialog
one); menus hold menu entries; nothing holds a dialog.

**Attributes** are stored by name, upper case, as strings, the way IUP
keeps them. ACTIVE, BGCOLOR, FGCOLOR, FONT, TABSIZE and VISIBLE are
inherited from the parents; EXPAND, ALIGNMENT, GAP, MARGIN, VALUE (a
toggle's), TOPMOST, DIALOGTYPE, VISIBLECOLUMNS, VISIBLELINES and RUN have
defaults per kind. A text or multiline element keeps its text apart from
the attributes, and reads and applies these from it:

| Attribute | Read | Set |
|---|---|---|
| VALUE | the text | replaces it, caret at the start |
| CARET | `lin,col` (multiline) or `col`, from 1 | moves the caret (columns past a line's end go to its end) |
| CARETPOS | from 0 | moves the caret |
| SELECTION | `lin1,col1:lin2,col2` or `col1:col2`, the end after the last character; none when nothing is selected | selects; `ALL`, `NONE` |
| SELECTIONPOS | `pos1:pos2` from 0 | selects |
| SELECTEDTEXT | the selected text | replaces the selection, if any |
| INSERT | | types the text at the caret |
| APPEND | | adds the text at the end (a multiline puts a newline first) |
| COUNT, LINECOUNT, LINEVALUE | characters, lines, the caret's line | |

`gui`'s `caret?`, `caret-y?`, `selection?`, `selected-text?` and
`line-text?` (SELECTION `n,1:n,1000`, then SELECTEDTEXT) work on these.

**Callbacks** are stored by name with the program's function (for Reva, a
Forth word's address). A key goes to the focused element: the callback
named for the key (`K_F6`, `K_sF6`, `K_cS`), looked up on the element
and then its parents, else `K_ANY` with the key code. With no callback,
or one returning `DEFAULT` (`gui-default`) or `CONTINUE`, the key does
what it does by default: Tab and Shift-Tab move the focus, Enter and space
click a button, other keys edit a text element. A click runs a button's,
toggle's or item's ACTION (a toggle's with its new state); the close box
runs CLOSE_CB, else hides the dialog. A callback returning `CLOSE` ends
the main loop, which also ends when no dialog is shown, and so does
`IupExitLoop` (added to the library for `add-callback`). `add-callback (
xt -- )` in `lib/ui/gui`, from older Reva, runs `xt` as a callback; in
this VM callbacks are plain Forth, so it runs at once, and its `gui-close`
ends the loop (CoSy's Tui.f uses it on every key).

**Keys** have IUP 3's codes: a character or a named key (`K_F1` is
`0xFFBE`, `K_HOME` `0xFF50`, `K_DEL` `0xFFFF`, ...) with bits for Shift,
Ctrl, Alt and Sys; a letter with Ctrl or Alt is upper case (`K_cS`), and
Shift with a character is the character.

**The change stream.** Every change to what is shown is recorded:
created, appended, detached, destroyed, an attribute set or removed, a
dialog shown (with its position, modal or not) or hidden, the focus
moved. A text element's edits record its VALUE, CARET and SELECTION. A
renderer that applies the changes in order has the model's state; in
another process or language it reads them as lines of text (reva-ui-base's
`codec`: `attr 3 VALUE =hello\sworld`).

## Layout in cells

The renderer draws a grid of character cells in every host, so the layout
is computed in cells, with IUP's rules:

- **Natural sizes** as the TUI draws the elements: a label its title, a
  button `[ OK ]`, a toggle `[x] Title`, a text field its VISIBLECOLUMNS
  (10) plus brackets, a multiline its VISIBLECOLUMNS by VISIBLELINES (20
  by 4) in a one-cell frame, a list its widest item by its items, framed;
  a dialog, a frame and tabs a one-cell border with the title in it.
- **SIZE** is in IUP's character units (a quarter of a character across,
  an eighth down; `400x100` is 100 by 13 cells), RASTERSIZE, MARGIN and
  GAP in pixels (8 by 16 to a cell), CMARGIN and CGAP in character units.
  Either replaces the natural size in its direction. A multiline's, a
  list's and a text field's SIZE is their content: their border (or
  brackets), thin in pixels but a whole cell here, comes on top, so
  `editbox[ " 200x16" size` has two lines of text.
- **Boxes** put their children one after another at their natural sizes,
  with GAP between and MARGIN around, and share the space left equally
  among the children that expand along the box. Across, an expanding
  child takes the whole box, the others go where ALIGNMENT puts them.
- **EXPAND**: YES, HORIZONTAL, VERTICAL or NO (controls' default). A
  container expands where its EXPAND allows (YES by default) and one of
  its children expands; a fill expands along its box.

A dialog is laid out at its SIZE (IUP's `FULL`, `HALF`, `THIRD` and
`QUARTER`, per direction, are fractions of the window: `FULLxFULL`
fills it), else its natural size, at most the window; the rectangles
are relative to the dialog's corner.

## The virtual library `iup`

Step `local-iup`: component `iup`, crate reva-vlib-iup, answers the C
functions `lib/ui/iup` binds over the model, which the machine keeps
(`Machine::ui`, host state like open files: not in an image). Programs
load it as before (`" libiupall.so" lib iup`, `func:`), and `lib/ui/gui`
and the programs run unchanged.

- **No pointers cross.** Elements are the model's handles (small
  integers); strings are copied in, and returned strings are copied into
  VM buffers kept per element and attribute.
- **Addresses.** The functions are not gates: `(func)` gives each an
  address in the null page (`0x400` + 4 per entry of the table in
  `names.rs`), where nothing can run, and `(call)` looks it up. The table
  is append-only, as the gates are, since images store the addresses.
- **The event loop.** `IupMainLoop` and `IupPopup` (of a dialog) jump to
  the gate `IupLoop`, which sends the host the changes since the last time
  and asks for an event: the host call `ui` `wait`, bytes = the change
  lines, answered with one event line (`key K_F6`, `key 65`, `click 5`,
  `focus 3`, `caret 3 2 5`, `select 3 0 5`, `paste =a\sb`, `close 1`). A host that answers later (the desktop's page)
  pauses the VM there, as SQLite calls do. The loop ends when no dialog is
  shown (a popup's: when it is hidden) or a callback returns `CLOSE`; the
  `(call)` then returns 0.
- **Callbacks** run as IUP ran them: a C call into the Forth word, its
  arguments and the element pushed as C pushes them, returning to the gate
  `IupResume`. So both Reva's `callback` words (their own stack) and plain
  `{ ... }` blocks (the result left in EAX) work. Afterwards the data stack
  (ESI and EAX) is as it was, as C's convention keeps those registers. A
  callback can itself wait for the host (SQLite, a file dialog, a popup).
  A fault inside one leaves the loops, back to the interpreter.
- **File dialogs.** `IupPopup` of a file dialog asks the host (`ui`
  `file`, bytes = DIALOGTYPE, TITLE, FILTER, DIRECTORY, MULTIPLEFILES),
  answered with the path (bytes) or a cancel (an integer); the dialog's
  VALUE and STATUS (`0`, `-1`) follow.

**Hosts.** At a terminal the CLI shows the TUI (below); with piped input
it has no screen and refuses. With `reva --ui-script FILE` it answers
from a script instead (crate reva-ui-script) and prints what is shown
(`ui< ` change lines, `ui> ` events):

```text
# a comment
key K_F6          a key, by IUP's name or code
type 2 3 +        the characters, one key each
click 5           a button, toggle or menu item (by handle)
focus 3
caret 3 2 5       text element 3's caret on line 2, column 5 (from 1)
tap 12 6          a click at column 12, row 6 of the 80x24 screen (from
                  0): the events it gives in the page or the terminal
close 1           a dialog's close box
file /tmp/a.txt   the answer to a file dialog
cancel            a file dialog cancelled
screen 100x30     print the screen as the TUI draws it (80x24 by default)
size 3 300 200    a canvas's size in pixels: RESIZE_CB, then ACTION
timer 9           a timer's tick: ACTION_CB, if RUN=YES
```

The goldens `iup-hello-world`, `iup-simple-button`, `iup-notebook` (a
Tui.f-shaped notebook, `tests/forth/iup-notebook.f`),
`iup-notebook-screen` (its screens) and `tui-notebook-click` (taps in
the notebook's text) run this way. The browser and the
desktop app draw the TUI (below).

## The TUI

Step `local-ui-grid`: one look in every host, a grid of character
cells.

- **reva-ui-mirror** (component `ui-grid`): a renderer's copy of the
  model, kept by applying the change stream; the renderer is in another
  place than the VM (the page, a terminal, the script host).
- **reva-ui-grid** and **reva-ui-paint**: the shown dialogs painted
  (reva-ui-paint) into a grid of cells (reva-ui-grid), each a
  character and a colour *role* (screen, dialog, border, title, text,
  button, focus, active border, field, selection, disabled), and the
  text cursor at the focused element's caret. Dialogs and frames are
  boxes titled in their top border, a dialog with its close box `×`;
  buttons `[ OK ]`, toggles `[x] Bold`, text fields between brackets,
  multilines and lists in a box, the selection marked. A text scrolls
  only as far as it must to show the caret, and stays put while the caret
  is in view (the mirror keeps where each was drawn from; the model has no
  scroll). Dialogs go where they were shown (pixels at 8 by 16 to a
  cell), centred for IUP's named positions, the top one last. `click`
  turns a cell into event lines (`focus 5`, `click 5`, `close 1`); in a
  text or multiline, `focus 3` and `caret 3 L C`, the character under
  the click (past the end of a line: its end), so a click moves the caret
  in the page, the desktop app and the terminal alike.
- **The page** (component `ui-web`, crate reva-ui-web): a Yew element
  that draws the cells as spans, a class per role, coloured by the page's
  light and dark themes, and sends keys (function keys too) and clicks
  back. Cmd/Ctrl-V pastes: the text arrives as keys, newlines as
  Enter. Text panes take the REPL's Emacs keys (Ctrl-A, -E, -B, -F,
  -P, -N, -D, -H, -K). It is a module of its own built with wasm-bindgen
  (`scripts/build-web.sh`; the CLI must match the crate's pinned
  version), so reva.wasm keeps no imports. `www/tui.js` answers the VM's
  `ui` waits with its events and shows the TUI in the REPL column, in
  place of the output and the input line, while a dialog is shown and an
  event loop runs (so turtle drawings made from the TUI show in the
  graphics pane beside it, or the desktop app's graphics window); changes made outside the loop
  arrive after each run slice (the `reva_ui_take` export, the "tui" UI
  channel). The desktop app shows the same page, so the same TUI. File
  dialogs are answered "cancelled" there for now.
- **Windows with real text panes** (`www/panes/`, plain modules, no
  build): the page's other renderer, shown unless the page asks for cells
  (`?dialogs=cells`, the manifest's `dialogs`) or a dialog has a kind it
  does not draw. `tui.js` gives both the same changes. `model.js` is
  the copy of the model, without the DOM: what expands, and how a box
  divides (each child that expands along it is a pane, with the label
  just before it). `tiles.js` has the dividers, `frame.js` the window,
  `text.js` a text pane, `widgets.js` the rest, `memory.js` the layout
  kept in `localStorage`. `layout.js` is a box's arrangement as the person
  made it: a tree of rows and columns over its panes (presets, rotate,
  swap, a pane put at another's edge), drawn by `tiles.js`; `drag.js`
  drags a pane by its label; `menubar.js` is the Layout menu, which the
  desktop app has as its own menu (reva-desktop's `menu.rs`, the
  `reva-menu` event). A text pane is a `<textarea>` that never edits
  itself: keys go to the VM, whose callbacks and editing come first, and
  the new VALUE, CARET and SELECTION come back; the mouse's caret or
  selection goes there as `select H FROM TO` (characters from 0, IUP's
  SELECTIONPOS), a paste as `paste =TEXT` (escaped as attribute values;
  one undo step, no key callbacks), and the columns and lines it shows as
  `size H COLS LINES` (for Page Up and Down). Ctrl with `+`, `-` or `0`
  that no callback takes comes back as a `ZOOM` change (`+`, `-`, `0`),
  not kept as an attribute, so a program can have those keys. `test/panes.mjs` uses it in headless Chrome with real
  keys, clicks and drags (`PANES_PNG=DIR` saves pictures).
- **Key aliases** (reva-ui's `keymap` and `keytable`): a prefix (`C-o`)
  and the keys after it stand for the keys programs bind (`C-o 6` is
  F6) and for the mark keys; in the model, so every host has them. A
  chord a program binds itself is the program's. A renderer replaces the
  table with `keymap =TEXT` (one line per alias); `C-o ?` comes back as a
  `COMMAND` change (`keys`), not kept, and the page opens its Keys
  dialog (`www/panes/keys.js`).
- **A demo**: `notebook` (lib/ui/notebook, built in
  everywhere; examples/tui/notebook.f), a small notebook: Ctrl-J,
  Ctrl-X Ctrl-E, F6 or (in the page) Cmd-Enter evaluates the line under
  the cursor; what it prints, any error and the stack it leaves show in
  the lower pane (its `type` and `emit` redirected while it runs). Text
  elements undo (Ctrl-Z; Cmd-Z in the page on a Mac) and redo (Ctrl-Y),
  a run of typing as one step. It fills the window (`FULLxFULL`) and
  keeps the top pane's text in `notebook.txt`, saved at each evaluation
  and on closing; what the file held when the notebook opened is copied
  to `notebook.bak` first. F1 shows the keys. A package can keep a
  notebook of its own beside Reva's: `" cosy.txt" notebook-file` names
  the file (its backup `cosy.bak`), and `nb-examples`, a deferred word,
  gives a first notebook's lines (`notebook-line ( a n -- )` adds one):
  `:: " | CoSy" notebook-line ; is nb-examples` (golden
  `notebook-file`).
- **Goldens** compare screens as text (`screen` lines of a
  `--ui-script`).
- **The terminal** (crate reva-ui-term, in component `iup`; step
  `local-ui-terminal`): at an interactive terminal the CLI draws the same
  cells with crossterm, in the 256-colour palette close to the page's dark
  theme, redrawing only the cells that changed. While a dialog is shown
  the terminal is in raw mode on its alternate screen with mouse reports
  on; keys, clicks, pastes (each line break one Enter) and resizes go
  back as events. Terminals that can (kitty, WezTerm, Ghostty, iTerm2
  with CSI u) are asked to report Ctrl-Enter apart from Enter; elsewhere
  Ctrl-J or F6 evaluate (Cmd-Enter never reaches a terminal program).
  Ctrl-C closes the dialog on top (the terminal has no other
  way out of a loop). The REPL gets the terminal back before it prompts,
  at exit, and on a panic. File dialogs are answered "cancelled" for now.
  Checked in a real terminal (tmux): `needs ui/notebook notebook`, F6,
  Ctrl-C, the REPL again.

## Canvases (CD)

Step `local-ui-canvas`: IUP programs draw on a canvas with Tecgraf's CD
library (`lib/ui/cd`), which on Linux binds its functions against IUP's
library, so the virtual library `iup` answers them too (appended to the
table in `names.rs`). Component `cd`, crate reva-cd, keeps each CD canvas
(`cdCreateCanvas` of `cdContextIup` and an IUP canvas) with its colours,
line style and width, interior, mark and text size, and records what is
drawn into a display list: clear, line, box, mark, text, image (from
`cdInitBitmap`/`cdPutBitmap`, RGB or a colour map), polygon
(`cdBegin`/`cdVertex`/`cdEnd`). At each wait a canvas drawn on since the
last one sends its list as the IUP canvas's `DRAW` attribute (a change
line like any other: `;`-separated items, `l x0 y0 x1 y1 color style
width`, ...; `reva_cd::draw::encode`/`decode`).

The renderer lays a drawing surface over the canvas's cells and paints
`DRAW` on it, CD's y up; the browser and the desktop app use an HTML
`<canvas>` (crate reva-ui-canvas2d). When the surface's size changes it
sends `size H W H` (pixels), which `cdGetCanvasSize` answers from, and
calls the canvas's RESIZE_CB, then its ACTION, where programs redraw. A
timer's ticks are `timer H` events: the page keeps an interval per
timer with RUN=YES (every TIME ms, at most one waiting), and the model
calls its ACTION_CB. `binary-clock`, `brownian` and `cd-test` run
unchanged in the browser (the desktop app shows the same page); the
goldens `iup-cd-test` and `iup-brownian` check their lists with
`--ui-script`, and `test/cd-pixels.mjs` (components/web, in the gate)
checks the pixels: it runs `cd-test` in the real page in headless Chrome
(no window), sizes its canvas to 400x200 and reads it back with
`getImageData`: the background, the dotted line, the mark, the box and
the bitmap (`CD_PIXELS_PNG=FILE` saves the canvas). `needs ui/cd-demo cd-demo` (`lib/ui/cd-demo`) shows one on
the page, live demo included. The terminal draws no canvases (their frame
only). Not
CD's other contexts (PDF, printer, images to files), clipping, arcs or
fonts beyond a size; `cdVectorText` draws nothing yet. On the page the
VM's clock is UTC, so `binary-clock` shows UTC.

## Not yet

Left to the steps that need them: drawing a menu bar (a dialog's MENU
reserves its row), switching tabs and zbox children, lists' selection
and editing, the matrix and its `IupMat*` functions, timers at a
terminal, `IupLoopStep` waiting for an event (it returns `DEFAULT`).
IUP calls `K_ANY` before the key's own callback;
the model calls one or the other, which is what the programs do.
