# Transcript: step 088-local-release-provenance

- session: `dd91966b-5c00-4155-90f9-2aef71af6133`
- log lines: 2097–2414 (318 lines)
- log sha256: `42a5a3393e05a53908bcb422acf7057d3b71dae9b7b44bdb4b21f79ef864fd46` (the log's first 2414 lines)
- commits: 720fd8b94d76e1bf6436db11c5a020a8996d852e
- tokens: 66 input, 20897 output, 3140784 cache read, 110832 cache write

Prompts and replies only. Tool calls, tool results, thinking and metadata are
omitted; the full log is kept outside the repository (`agentrail sessions path`).

---

**Assistant** · 2026-12-13T16:53:32.552Z

My `sed` on CHANGES.md was a mistake. BSD sed doesn't treat `\n` the way I meant, so I'll check what it did:

It only added a blank line. I'll replace it with the saga-record line and commit:

The transcript mentions CoSy once, so I'll make sure it doesn't quote CoSy's files:

Those are only your scope note and the INSTALL.md summary, none of CoSy's files. Now the PR:

The Windows installer is published and ready to test now:
**https://github.com/softwarewrighter/reva-fork/releases/tag/v2026.1209.0**

**What's on it:** a pre-release with `Reva_2026.1209.0_x86_64-setup.exe` (3.3 MB), `check-installed.ps1` and `SHA256SUMS`. The installer is the one GitHub's build made on 2026-12-09, and the build's own check installed it on Windows, ran the check script and uninstalled it, with everything passing. I downloaded the published files again and they match `SHA256SUMS`.

**How it got published:** the release workflow's publish step never ran, because GitHub gave its macOS build no machine twice, the second time today. So I published the Windows installer myself from that build, with notes covering Windows only. I also pushed `main` (`5079273`) and tag `v2026.1209.0` earlier, as you asked.

**Documentation, in PR #129 to `dev`** (https://github.com/softwarewrighter/reva-fork/pull/129):
- **`docs/windows-install.md`** is written for someone without git or Rust. It covers the direct download link, Edge's "isn't commonly downloaded" warning, SmartScreen's "More info → Run anyway", installing without admin rights, the first start, where files go, upgrading, uninstalling, and a short problems table.
- **README** now has an "Install on Windows" line near the top and again in Quick start.
- **`docs/INSTALL.md`** says this release is Windows only, and the docs index lists the new page.
- The doc check and the docs-samples golden pass.
- Until #129 merges, the README on GitHub won't show the Windows link.

**For the contractor:** send them the release link and `docs/installer-test-plan.md`. The test plan lists every step and what to report.

**On your other questions:**
- **The `macos-13` option** isn't needed for Windows anymore, so I didn't change the workflow.
- **Registering this Mac as a build machine for GitHub** is possible: GitHub calls it a self-hosted runner. But on a public repo, a pull request from anyone's fork could run code on your Mac. It's only safe if that runner only takes tag builds and fork PRs need your approval first.

The macOS and Linux installers can wait for GitHub's macOS machines to come back, or go in a later release. I haven't updated the live demo to 2026.1209.0 yet (`just publish`); say if you want that.

---

**User** · 2026-12-13T16:54:40.489Z

<task-notification>
<task-id>b7q2rud97</task-id>
<tool-use-id>toolu_01W1vLT3sKRhiyFBaR4YuqNA</tool-use-id>
<output-file>/private/tmp/claude-501/-Users-mike-github-softwarewrighter-reva-fork/dd91966b-5c00-4155-90f9-2aef71af6133/tasks/b7q2rud97.output</output-file>
<status>completed</status>
<summary>Background command "Poll whether the macOS job acquired a runner" completed (exit code 0)</summary>
</task-notification>

---

**Assistant** · 2026-12-13T16:54:43.355Z

The background check on the macOS job has stopped. It doesn't matter now: I cancelled that re-run before publishing the Windows release, so it can't clash with it.

Where things stand:
- The Windows pre-release is live at https://github.com/softwarewrighter/reva-fork/releases/tag/v2026.1209.0.
- The Windows install docs are in PR #129 and still need merging.

---

**User** · 2026-12-13T18:41:27.142Z

how can a semi-technical user ensure that the exe is not malicious?  To build it from source requires a Rust toolchain.  How can we host the .exe (and a checksum?) on github.  ELI5 how to use gh to distribute installers or app binaries if there is no need for an installer.  The installer might be needed for CoSy installing into a standalone reva-forl app

---

**Assistant** · 2026-12-13T18:41:54.111Z

## Can a semi-technical user tell the .exe is safe?

There are four levels of assurance, from weakest to strongest:

1. **Checksum (what we have now).** `SHA256SUMS` proves the download wasn't damaged or swapped on the way. It doesn't prove who built the file: anyone who could replace the `.exe` on the release could replace the checksum too. It checks the file arrived intact, not who made it.

2. **Virus scan.** The user uploads the `.exe` to virustotal.com, which runs about 70 antivirus engines on it. It's easy and catches known malware. It can't prove the file is good, and unsigned new apps sometimes get false alarms.

3. **Build provenance (the best fit here, and free).** GitHub can stamp each file at build time with a signed record saying "this exact file was built by this repository's workflow, from this commit". The user checks it with one command:
   ```text
   gh attestation verify Reva_2026.1209.0_x86_64-setup.exe --repo softwarewrighter/reva-fork
   ```
   If it passes, the file came from GitHub's machines building the public source code, not from someone's laptop. To be extra sure, the user can read the source at that commit, without needing Rust. Adding this to `release.yml` takes one step (`actions/attest-build-provenance`) and the permissions `id-token: write` and `attestations: write`. One catch: the current v2026.1209.0 file has no such record. It was built by CI, but I published it by hand and the workflow didn't create one.

4. **Code signing.** A certificate makes Windows show the publisher's name instead of "Unknown publisher", and makes SmartScreen's "More info → Run anyway" warning fade as the app earns a reputation. Options are SignPath.io (free for open source, needs an application) or Azure Trusted Signing (about $10 a month). This is what non-technical users actually notice.

My recommendation: add provenance (3) to the release workflow now, mention VirusTotal (2) in `windows-install.md`, and decide later whether signing (4) is worth the cost.

## ELI5: distributing files with `gh`

A **release** is a labelled box on your GitHub repository's Releases page. The label is a git tag (`v2026.1209.0`), and inside the box are files anyone can download, free and with no size worries for files like ours.

```bash
# make the box, put files in it
gh release create v2026.1209.0 Reva_2026.1209.0_x86_64-setup.exe SHA256SUMS \
    --title "Reva 2026.1209.0" --notes "What's new..." --prerelease

# add or replace a file later
gh release upload v2026.1209.0 another-file.zip --clobber

# users (or you) download
gh release download v2026.1209.0 --repo softwarewrighter/reva-fork --pattern '*.exe'
```

Users don't need `gh`: the Releases page has plain download links. A link like `…/releases/download/v2026.1209.0/Reva_…-setup.exe` never changes. `…/releases/latest` always points at the newest full release, but it skips pre-releases.

The checksum is just `sha256sum * > SHA256SUMS` (`shasum -a 256` on a Mac), and the file goes in the box next to the others. The release workflow does all of this automatically when a tag is pushed; today I did the same thing by hand.

## When no installer is needed

For a single program, put a **zip** in the release instead of a setup.exe:

- **The `reva` CLI:** `reva-2026.1209.0-windows-x64.zip` containing `reva.exe` and `sqlite3.dll`. The user unzips it anywhere and runs it: nothing installed, nothing to uninstall. The same works for macOS and Linux as `.tar.gz`. (CLI downloads per system are still on the to-do list.)
- **The desktop app** could ship this way too: `reva-desktop.exe` plus `sqlite3.dll`, on a Windows 11 machine that already has WebView2. But the installer also gives a Start-menu entry, an uninstall entry, and installs WebView2 when it's missing. That's why it's the friendlier choice for less technical users.

## CoSy

That's where the installer matters most. CoSy is a package: its own name, icon and folder (`Documents/CoSy`), running on the Reva engine. `just installer PACKAGE_DIR` already builds a standalone installer for a package. CoSy's repository would run the same kind of release workflow and publish **CoSy's** setup.exe in **its own** releases, so CoSy users install one app and never see Reva separately. That work belongs to the CoSy lane and repository. What reva-fork can offer is a reusable version of this release workflow, which CoSy's repository could call.

Should I add build provenance to `release.yml`, plus a VirusTotal and `gh attestation verify` section in `windows-install.md`, as the next step? The fix for the release would also let publishing go ahead when macOS has no machine. The next tagged release would then carry provenance.

---

**User** · 2026-12-13T18:44:32.974Z

y and update README and gh so my contractor can test this on his windows system.  Also how can I run windows here?  What can I install (for free) to have a windows vm for locxal testing?

---

**Assistant** · 2026-12-13T18:44:45.751Z

I'll start with the parts the contractor needs today: the release page needs to stand on its own. Then the provenance work. First, I'll check this Mac's chip, since that decides which Windows VM works:

The release page is what the contractor will open, so I'll make it self-contained. I'll use the Windows steps from the test plan:

Next I'll test the publish script locally on fake files, with `gh` stubbed out:

The Windows-only case works: the `.deb` was dropped because its distro checks were skipped. Next, the other cases: every file present on a re-run, and the Windows installer missing.

All three cases behave: a re-run uploads into the existing release and rewrites its notes, and with no Windows installer nothing is published. Now the docs:

The notice that README.md changed on disk may only be my own edit, so I'll check:

It's only my own edit. A workflow change needs the full gate, not the docs-only one, so I'll start `just check` in the background:

While the gate runs, I'll add the CHANGES line:

Two matches where I expected one, so I'll check:

That's fine: the second match is an old entry from another day, and only my line changed. I'll wait for the gate.

While the gate runs, here's your Windows VM question. This Mac has an **Apple M1 Ultra**, so it can run **Windows 11 for ARM** in a virtual machine at near-native speed, but not x64 Windows at any useful speed.

**Free options:**

| VM app | Cost | Getting Windows |
|---|---|---|
| **VMware Fusion Pro** (my pick) | free for any use since late 2024; needs a Broadcom account | built-in "Get Windows from Microsoft", or Microsoft's ARM64 ISO |
| **UTM** (mac.getutm.app) | free, open source (the App Store copy costs money but is the same app) | Microsoft's Windows 11 ARM64 ISO, plus UTM's guest tools for networking and display (docs.getutm.app/guides/windows) |
| Parallels | paid (14-day trial) | the easiest setup, if you ever want it |

Windows 11 for ARM comes from Microsoft's download page, microsoft.com/software-download/windows11arm64. It installs and runs without a product key, with a "not activated" watermark and personalization locked. Keeping it long-term takes a license.

**Testing our installer there:** Windows 11 for ARM runs x64 apps through its built-in emulation (Prism). So our x64 `setup.exe` should install and run. It's good for walking through the install, SmartScreen, the Start menu and the test plan steps, but it isn't exactly a real x64 PC. Your contractor's machine, plus CI's own install check on x64 Windows, covers that. Later we could also build an ARM64 Windows installer, which would run natively in the VM and on ARM laptops.

I'll report back when the gate finishes and the provenance PR is open.

---

**User** · 2026-12-13T18:55:56.115Z

<task-notification>
<task-id>bxu9fhu3m</task-id>
<tool-use-id>toolu_018FhajNoAPCtH6sED7SBqw4</tool-use-id>
<output-file>/private/tmp/claude-501/-Users-mike-github-softwarewrighter-reva-fork/dd91966b-5c00-4155-90f9-2aef71af6133/tasks/bxu9fhu3m.output</output-file>
<status>completed</status>
<summary>Background command "Run the full gate" completed (exit code 0)</summary>
</task-notification>
