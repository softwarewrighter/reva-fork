# Workbench

reva-fork's stand-in for CoSy's window. CoSy is reva-fork's largest IUP
program, and its sources cannot be in this repository, so this package has a
window of the same shape, written from scratch, for developing and testing
how such windows are drawn: with real panes in the page and the desktop app,
as text cells at a terminal.

```text
reva-desktop --package tests/workbench        then: workbench
cd tests/workbench && reva start.f            then: workbench
```

Press F1 in the window for its keys. Running it from this folder writes
`workbench.txt` (the saved notes) here; it is not committed.

| It has | As large IUP programs do |
|---|---|
| three expanding text panes, with labels | the pane layout, and tall content in a small window |
| labels that change: the last line run, the stack | parts that keep their natural size |
| a row of buttons, some queueing work with `add-callback` | Reva 7.0's callbacks (`needs compat/reva70`) |
| F6, Shift-F6, Ctrl-F6, F8, F1, Ctrl-S on every pane | keys the program takes before the editor does |
| the caret's line and the selection, read and run | text, caret and selection in step with the program |
| output caught from `type` and `emit`, put in a pane | large text set from the program |
| a second window made with IUP's own functions | several windows at once |
| a file dialog that takes several files | the host's file picker |
| a `CLOSE_CB` that ends the loop | closing with other windows open |

The test is the golden `workbench`, driven by `tests/ui/workbench.ui`,
and `workbench-keys` (`tests/ui/workbench-keys.ui`), the same with the
alternate keys only (C-o 6 and the rest); the panes'
is `components/web/crates/reva-web/test/panes.mjs`.
