# IUP dialogs and CD graphics

Reva's GUI library runs on reva-fork unchanged: dialogs, boxes, buttons,
labels, text, menus and timers through IUP (`needs ui/gui`), and drawing
on canvases through CD (`needs ui/cd`). There is no native IUP or CD
underneath. reva-fork answers their C functions itself and draws the
dialogs: in the browser and the desktop app as [windows with real text
panes](#windows-and-panes), at a terminal as a text user interface (TUI)
of character cells. CD canvases are painted in the browser and the
desktop app.

Try it: `needs ui/cd-demo cd-demo`
([live demo](https://softwarewrighter.github.io/reva-fork/?eval=needs%20ui/cd-demo%20cd-demo)).

![An IUP dialog with a CD canvas](../images/cd-demo.png)

## Windows and panes

In the browser and the desktop app a dialog is a window in the page. The
program is unchanged and does not know; its keys work as before.

| To | Do |
|---|---|
| resize a pane | drag the divider beside it (double-click: both the same size) |
| change one pane's font size | Ctrl or Command with `+` or `-`, or Ctrl and the wheel; `0` puts it back (unless the program uses those keys) |
| arrange the panes | the **Layout** menu: stacked, side by side, two over one wide, one beside two, or the program's layout |
| move a pane | drag it by its label onto another pane: onto an edge it goes there, onto the middle the two swap |
| rotate the panes, or swap one with the next | Layout, Rotate the panes; Layout, Swap with the next pane (the pane you were typing in) |
| change every pane's font size | Layout, Larger, Smaller or Normal text, every pane |
| move or resize a second window | drag its title bar, or its right and bottom edges (the first fills the page: resize the app's window or the browser's) |
| put a pane in a window of its own | Layout, Pop the pane out, or back (`C-o d`); its window closed, it comes back to its place |
| every pane in its own window, or all back | Layout, Every pane in its own window; All panes back in one window |
| tile or cascade the windows | Layout, Tile the windows (`C-o t`); Cascade the windows (`C-o C-t`) |
| go to another pane | click it, or Tab and Shift-Tab (also between windows: the pane's window comes to the front) |
| go to another window | click it, or the system's keys (Cmd-` on a Mac) |
| close the window | `×` |

Editing in a pane:

| Keys | Do |
|---|---|
| arrows, Home, End, Page Up and Down | move; Page keys by the lines the pane shows |
| Ctrl with Left or Right (Option on a Mac) | by words; with Backspace or Delete, delete a word |
| Cmd with the arrows (a Mac) | to the ends of the line, or of the text |
| Shift with any of these | select |
| Ctrl-A, -E, -B, -F, -P, -N, -D, -H, -K | as in Emacs and the REPL |
| Ctrl-C or Cmd-C, Cmd-X, Cmd-V or Ctrl-V | copy, cut, paste (a paste is one undo step) |
| Ctrl-X | cut, unless the program uses it (the notebook's Ctrl-X Ctrl-E) |
| Ctrl-Z or Cmd-Z; Ctrl-Y or Cmd-Shift-Z | undo; redo |

Accented letters and other input methods compose as usual. Every key
goes first to the program, whose own keys (F6, Ctrl-S, ...) come before
editing.

The pane with the keyboard has a coloured border and a blinking caret;
the others keep a dim one. Long lines wrap at the pane's width (a
one-line field scrolls instead); Up and Down still move by the text's
lines, not the wrapped ones. Scrollbars show only where the text does not
fit. Sizes, fonts and arrangement are remembered in the browser, per
package and per dialog. The program never knows: it still has its one
dialog, laid out its way.

A pane in a window of its own is still the program's: its keys, its
text and Tab work as before, and which panes are out, and where their
windows were, are remembered with the rest. In the desktop app the
window is a native one, and tiling or cascading moves every window of
the app (the main one too) on its screen's work area; arrange them with
the system's own tools as well. In a browser it is a popup: a click opens
one (Every pane opens one at a time there), where popups are blocked the
pane stays in the page, and only the popups tile or cascade (a page
cannot move its own window). On Linux, WebKitGTK opens only one window
per click too, for now.

The Layout menu is in the menu bar above the windows in the browser; in
the desktop app it is one of the app's own menus (on a Mac, in the menu
bar at the top of the screen).

### Keys without function keys

Every key a program binds can be typed from the home row: a prefix,
`C-o` (Ctrl-O), then a key. The program sees the key it binds and does
not know. A program's own binding of a chord always comes first.

| Keys | Do |
|---|---|
| `C-o 1` … `C-o 9`, `C-o 0`, `C-o -`, `C-o =` | F1 … F12 |
| `C-o s 6`, `C-o c 6` (any digit) | Shift-F6, Ctrl-F6 |
| `C-o e` | F6, or Shift-F6 when text is selected: run the line or the selection |
| `C-o a` | Ctrl-F6 (run the last line again, in Workbench) |
| `C-o w` | F8 (a second window, in Workbench) |
| `C-o o` | the next pane |
| `C-o C-+`, `C-o C--`, `C-o C-0` | this pane's text larger, smaller, normal |
| `C-o d` | this pane in a window of its own, or back |
| `C-o t`, `C-o C-t` | tile, cascade the windows |
| `C-o ?` or `C-o ,` | the Keys dialog: this list, and the settings |
| `C-o C-o` | a real Ctrl-O, to the program |
| `C-g` | cancel a prefix |

Selecting without a mouse, as in Emacs:

| Keys | Do |
|---|---|
| `C-SPC` (or `C-o SPC`) | set the mark: the moves after it (`C-f C-b C-n C-p C-a C-e`, words, pages) select |
| `C-o x` | swap the caret and the mark |
| `C-o l`, `C-o p`, `C-o h` | select the line, the paragraph (a definition, between blank lines), everything |
| `C-g` | drop the mark and the selection |

The **Keys** dialog (the page's Keys button, Layout → Keys… in the
desktop app, or `C-o ?`) lists them all and changes them: press a new
prefix (`C-\`, `C-]`, `C-x`, ...; it warns when the chord is taken
there, as `C-x` is cut on Windows and Linux), edit the table, or go back
to the defaults. A package can give its own table in its manifest
(`"keys"`, the table's lines); the person's choice comes first.

Where the choice is kept:

- **The desktop app** writes it to a file the terminal reads too, so one
  change applies in both: `reva-fork/keys` in the user's config folder
  (macOS `~/Library/Application Support/reva-fork/keys`, Linux
  `$XDG_CONFIG_HOME/reva-fork/keys` or `~/.config/reva-fork/keys`,
  Windows `%APPDATA%\reva-fork\keys`; `REVA_KEYS` names another file).
  It holds the table as text and can be edited by hand.
- **reva's full-screen dialogs** in a terminal read that file when the
  first dialog opens. The terminal has no Keys dialog: `C-o ?` does
  nothing there.
- **A browser** keeps it in the page's storage, per package.

Ctrl-C copies; with nothing selected it stops a program that is running
on, and does not close the window, as it does in cells.

Dialogs with a canvas, a list, tabs, a matrix or a menu are still drawn
as cells. For cells always, put `?dialogs=cells` in the URL or
`"dialogs": "cells"` in the package's manifest.

## Where it runs

| Front end | Dialogs | CD canvases | Timers |
|---|---|---|---|
| browser, live demo, `reva-serve` | yes, in place of the REPL while shown (`×` closes one; in cells Ctrl-C or `[×]`) | yes | yes |
| desktop app | yes (the same page) | yes | yes |
| CLI at a terminal | yes, full screen (Ctrl-C closes the top dialog) | the frame only | no |
| CLI with `--ui-script FILE` | printed, events from FILE (tests) | the drawing as a list | scripted (`timer H`) |
| CLI with piped input | no: it stops with a note | | |

A dialog takes over the REPL until it closes; then the `ok>` prompt
comes back, with everything the program defined.

## The libraries

| `needs` | Context | What |
|---|---|---|
| `ui/gui` | `~ui` | the vocabulary programs use: `dialog[ ... ]d`, `vbox[`, `hbox[`, `button[`, `label[`, `editbox[`, `canvas[`, `attr:`, `action:`, `show`, `gui-main-loop`, timers. It loads `ui/iup` |
| `ui/iup` | `~iup` | IUP's C functions (`IupDialog`, `IupSetAttribute`, ...) and constants |
| `ui/cd` | `~cd` | CD's functions as `cd-` words (`cd-line`, `cd-box`, `cd-text`, `cd-foreground`, ...) and colours (`CD_RED`, ...) |
| `ui/notebook` | `~` | the notebook ([tour.md](tour.md#the-notebook)) |
| `ui/cd-demo` | `~` | the demo above; `pp ui/cd-demo` shows its source |
| `compat/reva70` | | Reva 7.0's `ui/gui`, for programs written for 7.0 ([compat-reva70.md](compat-reva70.md)) |

Read a library with `pp` (built in), e.g.
`pp ui/gui`; [lib/ui/](../lib/ui/) on GitHub has them all.

## A dialog

```text
needs ui/gui
with~ ~ui

variable clicks   variable shown
: count-it callback
    1 clicks +!  shown @ clicks @ (.) attr: TITLE drop  gui-default ;
: quit callback  gui-close ;

: counter ( -- )
    0 clicks !
    dialog[
      vboxs[
        " 0" label[ dup shown ! ]w
        hboxs[
          " Count" button[ action: count-it ]w
          " Quit" button[ action: quit ]w
        ]c
      ]c
    ]d " Counter" title
    show gui-main-loop ;
counter
```

```text
          ┌ Counter ─────[×]┐
          │3                │
          │[ Count ][ Quit ]│
          └─────────────────┘
```

A callback is a word marked `callback`, returning `gui-default` to go
on, or `gui-close` to end `gui-main-loop`. `attr:` sets an IUP
attribute on the element on the stack. Tab moves between the buttons,
Enter or a click presses one, and the `[×]` closes the dialog.

**Ways out.** The close box `[×]` (its corner counts too), or Ctrl-C
with no text selected, closes the dialog on top, as IUP's close box
does: a `CLOSE_CB` callback, if the dialog has one, may keep it open;
otherwise the dialog hides and its loop ends. In the page, a second
Ctrl-C while the same dialog is still there stops the run (`*** stopped
(Ctrl-C)`). A dialog larger than the pane scrolls; in the split view, the
graphics pane steps aside while a dialog is shown and nothing has been
drawn.

**A fault in a callback** is reported as usual but does not end the
dialog: the callback is taken as returning `gui-default` and the loop
goes on, as in IUP, where a callback cannot take the main loop down.
Reva 7.0's `gui-main-loop` (`needs compat/reva70`) does the same for the
work a callback queued with `add-callback`: it runs each under `catch`,
and a fault or `throw` there counts as `gui-default`. A fault under a
program's own `catch` is caught there instead ([gotchas.md](gotchas.md)).

## A drawing

A canvas is an IUP element. CD draws on it from the canvas's ACTION
callback, which runs whenever it needs painting (when it is shown or
resized). Coordinates are pixels, with y going up from the bottom.

```text
needs ui/gui
needs ui/cd
with~ ~ui  with~ ~iup  with~ ~cd

variable canvas  variable cdc
: paint callback
    cdc @ cd-activate drop
    CD_WHITE cd-background drop  cd-clear drop
    CD_BLUE cd-foreground drop  20 20 280 130 cd-line drop
    CD_RED cd-foreground drop  40 120 30 90 cd-box drop
    CD_BLACK cd-foreground drop  150 20 z" hello, CD" cd-text drop
    gui-default ;
: quit callback  gui-close ;

: picture ( -- )
    dialog[
      canvas[ " 300x150" attr: RASTERSIZE  dup canvas ! ]w
      " Quit" button[ action: quit ]w
    ]d " A picture" title
    gui-map
    cd-context-iup  canvas @ action: paint  cd-create-canvas cdc !
    show gui-main-loop
    cdc @ cd-kill-canvas ;
picture
```

`cd-box` takes `xmin xmax ymin ymax`. Each `cd-` word is a C function
bound with `func:`, which leaves the function's result, so most calls
end with `drop`. For animation, give a timer
an ACTION callback that changes the state and draws again; that is how
`cd-demo` and `examples/iup/brownian.f` do it (`timer action-cb: tick
50 set-time start-timer`).

## Reva's examples

`examples/iup/` holds the original Reva's IUP programs, unchanged. 15 of
the 20 run: `binary-clock`, `brownian`, `callback-test`, `cd-test`,
`console`, `db-test`, `file-dlg`, `frame-test`, `hello-world` (1 to 3),
`iup`, `menu-test`, `new-test` and `simple-button`; `examples/tui/notebook.f`
too. The other five need what is not served: IUP's image library
(`gui-test`, `gui-test2`, `image-convert`), OpenGL (`gl-test`) and CD's
PDF context (`pdf-test`).

- **CLI**, at a terminal: `just cli examples/iup/simple-button.f`.
- **Browser or desktop app**: the examples are not built in (only `lib/`
  is). Upload the file (and anything it includes), then
  `include simple-button.f`. In the desktop app, copy it to `~/Reva`.

The [parity report](parity-examples.md) runs them without a terminal or
a script, so it lists them as stopping; the goldens `iup-hello-world`,
`iup-simple-button`, `iup-cd-test` and `iup-brownian` run them with a
script.

## Testing a dialog: `--ui-script`

`reva --ui-script FILE prog.f` runs a program without a screen: the
script answers its events (`click 7`, `key K_F6`, `type 2 3 +`,
`size 2 300 150`, `timer 9`, `screen 80x24`, ...) and `reva` prints what
the dialog shows. That is how the samples on this page were checked, and
how the goldens test IUP programs. The script's format is in
[ui-model.md](ui-model.md#the-virtual-library-iup).

## What is not there

- In a terminal: no canvases (their frame only) and no timers.
- Everywhere: menu bars are not drawn (the dialog keeps their row),
  tabs do not switch, lists cannot be selected, there is no matrix, and
  file dialogs answer "cancelled". The page's dialogs are not separate
  windows.
- CD: no PDF, printer or image-file contexts, no clipping, arcs or fonts
  beyond a size; `cd-vector-text` draws nothing.
- No OpenGL, and no IUP image library.

How it works (the model, the virtual library, the TUI, the canvases):
[ui-model.md](ui-model.md). The plan it came from: [iup-plan.md](iup-plan.md).
