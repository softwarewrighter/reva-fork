# Transcript: step 082-local-error-nul

- session: `8113cfdd-33bb-487c-a5d4-c49ff7277cda`
- log lines: 6696–7526 (831 lines)
- log sha256: `13db303cacbbc2407c04f525679bdfc6f925bfa896f5513b2aa3c683f5a13644` (the log's first 7526 lines)
- commits: 721377110a87c21c0e5cf924d3025761bffd1af7
- tokens: 178 input, 37355 output, 8981870 cache read, 760828 cache write

Prompts and replies only. Tool calls, tool results, thinking and metadata are
omitted; the full log is kept outside the repository (`agentrail sessions path`).

---

**Assistant** · 2026-11-28T21:44:11.238Z

I've opened the release PR. **PR #122** (https://github.com/softwarewrighter/reva-fork/pull/122) brings `dev` to **2026.1128.0**, as you said, and CI is running on it now.

**Checks at the release commit 3c19679:** `just release-check` rebuilt every deliverable through the `just` recipes. The CLI, the web page's VM, reva-serve and the page it serves, and the desktop app (`--about`, its page and VM) all report 2026.1128.0, built from 3c19679. `just check` is green.

**One thing it can't fix:** the `reva` and `reva-desktop` on your PATH (`~/.cargo/bin`) still say 2026.1121.0. Run `just desktop-install` and the CLI's install recipe if you want them current.

**Saga:** step 081 local-release-2026-1128-0 was inserted ahead of local-examples-triage, which is now 082. The step is complete, its saga record is committed, and the shadow push is done.

**Transcript:** the committed step transcript includes my context summary from the session break.
- It names CoSy's ask numbers and their status but quotes none of CoSy's files.
- It does have one line containing a local path under `/Users/mike/.claude/...`.
- If you'd rather that path not be public, I can strip it before you merge.

**Once you merge #122:** I'll merge `dev` into `main`, run `just publish` and check that the live demo serves 2026.1128.0. Then I'll suggest saga steps for CoSy's asks 5 (the stray NUL byte) and 11 (the `dir` underflow crash).

---

**User** · 2026-11-28T21:47:39.882Z

pr merged

---

**Assistant** · 2026-11-28T21:53:47.276Z

**2026.1128.0 is released and the live demo serves it.**

- **main:** `dev` is merged into `main` as 6283a4b ("release 2026.1128.0") and pushed. Its tree is the same as `dev`'s.
- **Live demo:** `just publish` rebuilt the site from 6283a4b. The `reva.wasm` served at https://softwarewrighter.github.io/reva-fork/ is 2026.1128.0, built from 6283a4b.
- **For CoSy:** ask 26 was waiting on this release and can be checked now. CoSy's `check-release.sh --installed` can call `tests/check-installed.sh`.
- **Bookkeeping:** the CHANGES lines for merging #122 and for the release go into the next commit on `dev`, as last time.
- **Your PATH:** `~/.cargo/bin/reva` and `reva-desktop` are still 2026.1121.0.
- **Transcript:** the release step's committed transcript still has the one line with a local `/Users/mike/...` path. It's now merged into `main` as well; I can remove it in the next step's commit if you want.

**Next:** two steps for the CoSy asks I said I'd suggest, ahead of 082 local-examples-triage:
1. **local-error-nul** (ask 5): find where the stray NUL byte comes from after `ERROR: unknown word`, and fix it test-first with a golden that checks the bytes exactly.
2. **local-dir-underflow** (ask 11): reproduce the `dir` underflow crash, fix it in the word or the vlib, and add a golden that runs `dir` on an empty folder and on a missing one.

Both are small bugs that CoSy hits, so they'd come before the examples triage. Say "go" and I'll insert them and start with 1.

---

**User** · 2026-11-29T21:36:43.893Z

go; fix bugs; but also, how do we use gh to distribute installers?  Can we update README to link to a docs/INSTALL.md document that shows how to get and run each installer?

---

**Assistant** · 2026-11-29T21:37:09.270Z

Inserting three steps: the two bugs first, then distributing the installers through GitHub Releases with a docs/INSTALL.md.

Tracing where the stray byte comes from: `word?`'s error path returns 0 to the interpreter, and something emits it. Looking at the port's interpreter now.

Only five goldens hold the byte: cli-restart, core-errors, core-numbers, lib-missing and save-image. Writing the new golden first, with the stray NUL made visible as `@`:

Reproduced in both paths, the `-e` lines and typed lines. Now the fix in embedded.rs, using the same mechanism as the `rename` replacement:

Fixed: the stray byte is gone from both paths. Before I touch the goldens, a check on the unit test count:

The appended test was lost when sed-rs failed, so the run had only the old test. Adding it back:

Both tests pass. Now the goldens: running the whole suite to see which ones change, with the new golden added.

The new golden `core-error-bytes` is recorded and shows no stray byte. Now running the full suite to review which existing goldens change:

Thirteen goldens fail: the five that held a NUL, plus eight others where the leftover byte wasn't 0. Reviewing every diff before any rebase:

The leftovers look like trailing-space artifacts of the diff display. Normalising whitespace to confirm:

Every change in the 13 goldens is one of two things: the stray NUL removed, or a code address 8 bytes lower. Rebasing them:

The pattern is a plain substring, not a regex. Rebasing with the exact names, none of which matches another golden:

Nowhere public yet. Today the installers exist in two places only:

- **CI artifacts.** Every CI run uploads `installers-Linux`, `installers-macOS` and `installers-Windows` (demo-package installers plus screenshots). For example: https://github.com/softwarewrighter/reva-fork/actions/runs/46052033087 (the Artifacts section at the bottom). They need a GitHub login, come as zips, and GitHub deletes them after the retention period. That's fine for testing, but not a way to distribute.
- **Your machine.** `just installer [PACKAGE_DIR]` writes them to `target/installer/`.

The repository has no GitHub Release yet (`gh release list` is empty).

**How it's documented today:** only for package authors. `docs/packaging.md`, section "Installers for a package", covers building one, the manifest fields, the first start of an unsigned app, and what CI checks. There's no user-facing "download and install" page.

**Step 084 local-install-docs**, inserted for your earlier question, closes both gaps:
- **Served from** https://github.com/softwarewrighter/reva-fork/releases. A `release.yml` workflow runs on a version tag (`v2026.1128.0` and so on). It builds plain Reva's `.dmg`, `.deb`, `.rpm`, `setup.exe` and the `reva` CLI on all three OSes, and attaches them to the release with `gh release create/upload`. Users can also run `gh release download v2026.1128.0 -R softwarewrighter/reva-fork`.
- **Documented in** a new `docs/INSTALL.md`, linked from the README. Per OS it covers download, install and the first start of an unsigned app: macOS "Open" from the context menu, Windows SmartScreen's "More info → Run anyway", Linux `apt install ./…deb`. It also covers upgrading, uninstalling, where your files live, and how CoSy can publish its own installers the same way from its own repository.
- **Before the first release goes public:** I'll ask you before pushing that first tag.

Order: 082 (the stray byte; its fix works and I'm rebasing the reviewed goldens now), then 083 (the `dir` underflow), then 084.

---

**User** · 2026-12-01T15:23:44.116Z

go

---

**Assistant** · 2026-12-01T15:23:47.877Z

Rebases done. The suite is still running; I'll continue when it reports.

---

**User** · 2026-12-01T15:26:52.384Z

<task-notification>
<task-id>bsckg37zo</task-id>
<tool-use-id>toolu_01RP5cit5T2Nvzwk38u5PSH2</tool-use-id>
<output-file>/private/tmp/claude-501/-Users-mike-github-softwarewrighter-reva-fork/8113cfdd-33bb-487c-a5d4-c49ff7277cda/tasks/bsckg37zo.output</output-file>
<status>completed</status>
<summary>Background command "Rebase the reviewed goldens and rerun the suite" completed (exit code 0)</summary>
</task-notification>

---

**Assistant** · 2026-12-01T15:26:59.763Z

71/71 pass and no NUL is left in any golden. Three `.rgt` files changed in the rebase; checking those:

Fix, docs, goldens and the CHANGES line are staged. Running the full gate:

While the gate runs, I'm reading the code for step 083 (`dir`):

The stack is back near 0 by the time the fault comes: `dir`'s `2swap` moved the path below the empty stack and took two leftover cells as its xts. The port only checks for underflow between words, so it never sees this. I'll make `dir` and `rdir` check their own arguments: with fewer than 4 cells they report the underflow, say what the word takes, and `throw -4` (Forth's stack-underflow code, so `catch` can handle it). I'll edit lib/ once the gate run for step 082 finishes, since the gate reads the working tree.

---

**User** · 2026-12-01T15:32:51.423Z

continue

---

**Assistant** · 2026-12-01T15:32:55.288Z

Still running, no output yet. I'll continue when it reports.

---

**User** · 2026-12-01T15:38:28.504Z

<task-notification>
<task-id>b8klaz50h</task-id>
<tool-use-id>toolu_01MeAnVNDXsKxVxxdiBXSChr</tool-use-id>
<output-file>/private/tmp/claude-501/-Users-mike-github-softwarewrighter-reva-fork/8113cfdd-33bb-487c-a5d4-c49ff7277cda/tasks/b8klaz50h.output</output-file>
<status>completed</status>
<summary>Background command "Run the full gate" completed (exit code 0)</summary>
</task-notification>

---

**Assistant** · 2026-12-01T15:38:41.459Z

The gate is green (sw-checklist has 0 FAILs). Committing step 082 and opening its PR:
