# Transcript: step 090-local-faux-cosy

- session: `8113cfdd-33bb-487c-a5d4-c49ff7277cda`
- log lines: 8364–8896 (533 lines)
- log sha256: `66f16ea3c9e27cb155e8a45c1c30868d2021a748bada893246764475abed30e4` (the log's first 8896 lines)
- commits: 06b103c1cddb28ddd358c965270d94e6cd147008
- tokens: 92 input, 42543 output, 9122272 cache read, 297087 cache write

Prompts and replies only. Tool calls, tool results, thinking and metadata are
omitted; the full log is kept outside the repository (`agentrail sessions path`).

---

**Assistant** · 2026-12-16T18:57:12.747Z

The transcript has no CoSy file contents or secrets, only local paths like those already in step 081's. Committing the saga record, then opening the PR and checking CI.

**The icon fix works on Windows, and the installers are ready for you to test.** CI's Windows job built the demo package with its icon, then installed, checked, upgraded and uninstalled it. The fix is in [PR #131](https://github.com/softwarewrighter/reva-fork/pull/131), and step 089 is complete.

| Where | Result |
|---|---|
| This Mac, full gate | passed, all 72 goldens |
| CI on Windows and Ubuntu | passed |
| `.deb` on Debian 13 and Ubuntu 24.04 | passed |
| CI on macOS | **red: never ran**, because GitHub had no Mac runner available |

The red macOS checks aren't a failure in the code. This Mac ran the same gate and built the demo app, but didn't run CI's install, upgrade and uninstall check.

**For your Windows VM:**
```sh
gh run download 49862256760 -R softwarewrighter/reva-fork -n installers-Windows -D work/win
```
1. Run `Reva-Demo_1.0.0_reva-2026.1209.0_x86_64-setup.exe`. Check the icon on the app and in the Start menu, since CI doesn't check how it looks.
2. Run the `1.0.1` one over it to test an upgrade. Your files in `Documents\Reva Demo` should still be there.

**For Arch:** the earlier steps still work. The branch is now `pr/local-windows-package-icon`, but I left the old `feat/` name on GitHub, so an existing clone is fine.

The step's committed transcript includes a few local paths from this Mac (`/Users/mike/...`), like step 081's. It has no secrets or CoSy file contents.

Next is step 090, `shell$` and opening URLs, which starts once #131 is merged.

Do you want me to re-run the macOS jobs on PR #131 before you merge, or will you merge it on the local Mac result?

---

**User** · 2026-12-16T22:32:21.319Z

we want to replace IUP with a resizable window with resizable panes.  We want to be able to show the "CoSy UI without IUP, but using actual windows and resizable panes"

---

**Assistant** · 2026-12-16T22:32:24.013Z

That's a change in how CoSy's UI is drawn, so first I'll look at what exists: the planned panes step, the IUP layer, and Bob's layout.

**This can be done without changing Bob's code.** No real IUP library is involved today: reva-fork answers Bob's IUP calls from its own UI model and draws the result as a grid of text characters. What you want is a new way of drawing that model, using real windows and panes.

**What `go` would show**
- **Windows:** a separate, resizable window for CoSy's UI in the desktop app. The `rShow` button's window and any other dialogs each get their own.
- **Panes:** `res`, `text` and `state` become real text editors with draggable dividers between them, and the sizes are remembered. The stack line and buttons stay visible at the bottom.
- **Normal editing:** mouse selection, scrolling, the clipboard, fonts and display scaling work as in any app. F6, F8 and the other keys do what they do now.
- **File dialog:** `Get file name(s)` opens the system's file picker. Today it always acts as if you cancelled.

**Where it works**

| | CoSy's UI |
|---|---|
| Desktop app (macOS, Windows, Linux) | separate windows |
| Browser | the same panes, in the page or a popup |
| Terminal `reva` | stays the character version, since a terminal has no windows |

**Steps**
1. **Window and panes:** draw the model with real text boxes, buttons and dividers. The old drawing stays available as a fallback.
2. **Editing:** send typing, caret and selection back to the VM. This is the riskiest part, because Bob's F6 reads the caret line and his keys must run before the editor handles them.
3. **Desktop:** separate windows, remembered sizes and the file picker, tested with CoSy on all three systems.
4. **Forth words for windows and panes:** new programs could then build a UI without IUP's names. CoSy wouldn't need this.

Steps 1 to 3 remove the IUP look but keep Bob's `Tui.f`, which still uses IUP's word names. I recommend that over rewriting CoSy's UI with new words: it's less work, and Bob's code stays his own. If you do want the IUP names gone too, step 4 makes that possible later, and the first three steps are still needed.

It also covers the file dialog in ask 29 and lays the groundwork for the split panes already planned in step 102. I'd put it ahead of step 090 (`shell$` and opening URLs).

Shall I add these four steps to the saga ahead of 090, keeping Bob's `Tui.f` unchanged, and start on the first?

---

**User** · 2026-12-16T22:33:30.481Z

we need a faux-cosy app to test with in this repo without actually dragging in CoSy

---

**Assistant** · 2026-12-16T22:33:34.805Z

Agreed, and it should come first, so every later step has something to test against. I'll write it from scratch: the same kind of window and keys as CoSy's, with none of its code or text. First I'll check what the repo already has to build on.

PR #131 is still open, so I'll stack on it. I'll add the steps, then read how scripted UI tests work before writing the app.

Writing the app: a "Workbench" with Output, Notes and Log panes, in a package of its own.

PR #131 is merged, so I'll bring `dev` into this branch. Then I'll fix the two words Reva 7.0 doesn't have (`begin`, `IupSetFocus`).

It runs. Now the full scripted session: handles first, then every key and button.

My handle numbers were one too high, because the script doesn't count from 2. I'll renumber them and close both windows at the end.

Nearly there, and this one may be a bug in reva-fork rather than my app: a `CLOSE_CB` that ends the loop spins forever. I'll isolate it.

The library is fine: the loop ends in both versions. The likely culprit is my own last test line, `stars` with no count on an empty stack. Removing it:

These belong in the window steps, so I'll record them there now and check the test run.

Not `stars`, then. Printing progress after the loop:

It works in short sessions, so something earlier in the full one matters. Bisecting the script:

Confirmed: reva-fork's own notebook hangs the same way. Run `5 throw` in it, close it, and the prompt never comes back. My workaround restores the wrong variable, so I'm checking the names.

The parser also keeps a third variable, `tp`, so all three have to be put back. That goes into the next step's notes too.

The golden passes and the window closes cleanly. Next, a short README for the package, and a check that it runs in a real page as a packaged web zip, using headless Chrome so no window opens.

That tightens the step: an automatic restart must never lose work. I'll record it as a hard rule, with a design that still holds when the VM itself is dead.

I'll reuse its approach in a scratch script: open the packaged page, type `workbench`, run a line with F6, and take a picture.

The stand-in for CoSy's window is written and works; the full gate is running on it now. It's called **Workbench** (`tests/workbench`) and contains no CoSy code or text.

**What it has**
- Output, Notes and Log panes, a last-line label, a stack line and a row of buttons.
- F6 runs the line at the caret, Shift-F6 the selection, and Ctrl-F6 repeats the last line.
- A file dialog and a second window.

An automated test (golden) presses every key and button. I also ran it as a web page in headless Chrome, where F6 ran a line. I haven't opened it in the desktop app.

**It has already found a bug.** If a line fails with a `throw` or a memory fault, the program hangs later. reva-fork's own notebook does this too: run `5 throw`, close it, and the prompt never comes back. Fixing that is the next step.

**Your requests are now in the plan:**

| Step | What it does |
|---|---|
| 090 | Workbench (gate running) |
| 091 | Fix the hang after a failed line |
| 092 | Real panes: dividers so each pane resizes separately, scrollbars only when needed, and a font size per pane with Ctrl or Command and +/- |
| 093 | Editing, with Tab between panes and a visible caret |
| 094 | Real desktop windows: panes share one or get their own |
| 095 | Restart after an error the app can't recover from |
| 096 | Forth words for windows and panes |

**Restarting without losing work (095):** the window itself will keep a recovery copy of each pane as you type, because a crashed VM can't be asked for its text. It restarts only once that copy is safely stored, and recovered text never overwrites your saved file.

**One limit:** the stack, words defined at the prompt and unsaved CoSy data exist only in the VM. If a restart would lose any of those, the app will ask you first instead of restarting by itself.

When the gate passes I'll commit and open the PR, then start on 091.

---

**User** · 2026-12-16T23:29:42.162Z

why are we running expensive time consuming gates?  we should run quick gates after each feature and run longer/slower gates periodically, in parallel with work.  Work should only stop when a regression is found, while it is fixed.

---

**Assistant** · 2026-12-16T23:29:45.639Z

You're right. I was following the rule in `CLAUDE.md`, "`just check` before every commit", which makes every step wait for the whole suite, and CI then runs it again. I'll change the rule and the tooling now, starting with where the time goes.

Most of the cost is every component's `clippy` and tests plus the desktop build, whatever changed. I'll measure the parts that could stay in a quick gate.

Good naming, and it fits: `just check` will run the fast one unless you set `REVA_CHECK=thorough`. CI calls the script directly, so it stays thorough. Checking the timings:

The full gate has just passed on the Workbench work, all 73 goldens included. I'll commit that step and open its PR, then change the gate as a small step of its own.
