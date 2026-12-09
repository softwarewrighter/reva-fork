# Transcript: step 086-local-release-2026-1209-0

- session: `dd91966b-5c00-4155-90f9-2aef71af6133`
- log lines: 1346–1415 (70 lines)
- log sha256: `9e8a88be011d98dd401f52052ce0380fce4a296719cd0ee15265b74130603ab9` (the log's first 1415 lines)
- commits: 4ef555a18ba167b3023ba2e03e72d4c08cf51876
- tokens: 18 input, 5653 output, 1846764 cache read, 6651 cache write

Prompts and replies only. Tool calls, tool results, thinking and metadata are
omitted; the full log is kept outside the repository (`agentrail sessions path`).

---

**Assistant** · 2026-12-09T19:44:58.792Z

The gate passed (72 goldens, sw-checklist 0 FAILs). Committing, completing the step, and opening the PR:

I synced `dev` and finished step 85, the install docs, which is now **PR #127**: https://github.com/softwarewrighter/reva-fork/pull/127. The full gate (`just check`) passes; CI on the PR is running.

**What's in it:**
- **`docs/INSTALL.md`, for users** (linked from the README):
  - which file to download for each system, and which versions are supported;
  - how to download it and check it against `SHA256SUMS`;
  - how to install it and get past the warning about an unsigned app on first start;
  - where their files live, and how to upgrade and uninstall;
  - how a package like CoSy ships from its own repository.
- **`docs/installer-test-plan.md`, for your contractor:** 13 numbered steps, each with what they should see. It covers:
  - downloading in a browser so SmartScreen shows its warning;
  - installing without admin rights, starting from the Start menu, opening the turtle window;
  - a file of theirs surviving an upgrade and an uninstall;
  - running `check-installed.ps1`.

  The same plan is there for Ubuntu/Debian/Pop!_OS and macOS, for you, and it ends with a report template to copy into an email.
- **An issue form** with the same report, under `.github/ISSUE_TEMPLATE/`.

I took the details from the installers the release trial built, not from memory: the `.deb`'s package name (`reva`), its menu entry "Reva", and the macOS minimum version the app declares (10.13). I also ran the checksum commands on those files.

**For you to decide:**
- **Issues are turned off** in this repository, so the issue form won't show. Until you turn them on (Settings › General › Features › Issues), the contractor can email the report from the test plan.
- **The upgrade step needs two releases.** In the first round there's no older release to upgrade from, so the test plan says to reinstall the same version over itself. A real upgrade can be tested from the second release on.

**Next:** once #127 is merged, the first release:
1. Bump `VERSION`, run release-check, and open the PR.
2. You merge `dev` into `main`.
3. I'll confirm with you before pushing the tag, since that publishes the release.

The pre-release then goes up, and you send the contractor its link and the test plan.

---

**User** · 2026-12-09T20:04:02.245Z

pr merged

---

**Assistant** · 2026-12-09T20:04:07.480Z

#127 is merged. Next is the first release, as planned. Checking `main` to choose the version number:

Today's first merge to `main` will be **2026.1209.0**. Last time the release got its own saga step, so I'll do the same, following the earlier release step:

Bumping `VERSION` and writing the release line. Everything since 2026.1128.0:
