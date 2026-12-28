# Reva on Windows

Reva is a Forth system; the Reva app is its REPL in a window. This page
installs it on Windows with one download: no git, no Rust, no
administrator rights. (On macOS and Linux, [build it from
source](getting-started.md); the installers for every system are in
[Installing Reva](INSTALL.md).)

## What you need

- Windows 10 or 11, 64-bit (x64). Windows on ARM is not tested.
- The internet, once, if the machine lacks Microsoft's WebView2 runtime
  (Windows 11 has it, most Windows 10 machines too): the installer
  downloads it.

## Download

The current release is **2026.1228.0**, a pre-release (still being
tested). Download the installer:

**[Reva_2026.1228.0_x86_64-setup.exe](https://github.com/softwarewrighter/reva-fork/releases/download/v2026.1228.0/Reva_2026.1228.0_x86_64-setup.exe)**
(3.3 MB)

Every release is on the
[Releases page](https://github.com/softwarewrighter/reva-fork/releases):
open the newest one and download the file ending in `-setup.exe`.

Edge may say the file *isn't commonly downloaded*: choose **…**, then
**Keep**, then **Show more**, **Keep anyway**. The app is new and not
signed, so browsers do not know it yet.

## Test builds

Between releases, the newest build for testing is the pre-release
**[windows-test](https://github.com/softwarewrighter/reva-fork/releases/tag/windows-test)**:
the release above or newer, unsigned, and replaced by each new test
build. Its files:

- **[reva-fork-windows-x64-setup.exe](https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/reva-fork-windows-x64-setup.exe)**:
  the installer; it installs like the release (below), `sqlite3.dll`
  included.
- **[reva-fork-windows-x64.zip](https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/reva-fork-windows-x64.zip)**:
  the same program with nothing installed: `reva-desktop.exe`,
  `sqlite3.dll` (keep the two together), the licences and the Workbench
  test package.
- [SHA256SUMS](https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/SHA256SUMS)
  and [get-windows.ps1](https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/get-windows.ps1).

Or let PowerShell (no administrator needed) download, check against
`SHA256SUMS` and run the installer in one line:

```text
& ([scriptblock]::Create((irm https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/get-windows.ps1)))
```

With `-Portable` after it, the script unpacks the zip into
`%LOCALAPPDATA%\Programs\reva-fork-test` instead and prints how to start
plain Reva and Workbench. How the build is made: [Installing
Reva](INSTALL.md#windows-test-builds).

## Install

1. Open the downloaded `Reva_2026.1228.0_x86_64-setup.exe`.
2. Windows SmartScreen may say **Windows protected your PC**. Choose
   **More info**, then **Run anyway**.
3. Follow the installer. It installs Reva for you only, into
   `%LOCALAPPDATA%\Reva`, so it does not ask for administrator rights.
4. Start **Reva** from the Start menu.

## The first start

The window shows Reva's banner and the `ok>` prompt. Type a line and
press Enter:

```forth
1 2 + .
```
```output
3
```

`bye` closes the window. [A tour](tour.md) shows what else there is.

## Your files

Reva keeps your files in the folder **Reva** in your user folder,
`%USERPROFILE%\Reva` (for example `C:\Users\you\Reva`). It makes the
folder the first time it starts. To Reva the folder is `/`: a file you
put there as `notes.txt` is `/notes.txt` in Reva. Installing, upgrading
and uninstalling never touch it.

## Upgrade

Download the newer release's `-setup.exe` and run it: it installs over
the old one. Your files stay where they are.

## Uninstall

**Settings › Apps › Installed apps** (Windows 10: **Apps & features**),
**Reva**, **Uninstall**. The Reva folder with your files stays; delete it
yourself if you no longer want them.

## Is it safe?

The installer is not signed yet, so Windows cannot name its publisher.
Without building Reva from source, you can still check it three ways,
from quickest to strongest:

1. **It arrived intact.** Each release has a `SHA256SUMS` file.
   Download it next to the installer and, in PowerShell in that folder:

   ```text
   $f = "Reva_2026.1228.0_x86_64-setup.exe"
   (Get-FileHash $f).Hash -eq ((Select-String $f SHA256SUMS).Line -split " ")[0]
   ```

   `True` means the file is the one the release published. (It does not
   say who built it: whoever could change the release could change both.)
2. **No known malware.** Upload the file to
   [VirusTotal](https://www.virustotal.com), which scans it with about 70
   antivirus engines. A new unsigned app may get a warning or two from
   lesser-known engines; many engines flagging it is a reason to stop.
3. **It was built from this repository's public source.** Releases since
   2026.1228.0 are built on the maintainer's computer from `main`, and
   carry no such record; rebuilding from the release's commit is the
   check. A release built by GitHub Actions carries *build provenance*: a
   signed record, kept by GitHub, that GitHub Actions built this exact
   file from this repository at the release's commit. With the
   [GitHub CLI](https://cli.github.com) installed (`winget install GitHub.cli`):

   ```text
   gh attestation verify Reva_VERSION_x86_64-setup.exe --repo softwarewrighter/reva-fork
   ```

   It prints `Verification succeeded!` and the commit; the source at that
   commit is on GitHub for anyone to read. (2026.1209.0 was built by
   GitHub Actions too, in
   [this run](https://github.com/softwarewrighter/reva-fork/actions/runs/48424872048),
   but published before provenance was added, so it has no record to
   check.)

Signing, if it is added, would make Windows show the publisher and, in
time, stop SmartScreen's warning.

## Check the installed app (testers)

The release also has `check-installed.ps1`, the check the release build
runs. It starts the app a few times (windows open and close), checks
that it runs, writes, saves and restarts, and prints `ok` or `FAIL` per
check. It uses a throwaway folder, never your Reva folder:

```text
powershell -ExecutionPolicy Bypass -File check-installed.ps1 `
    -App "$env:LOCALAPPDATA\Reva\reva-desktop.exe" -RevaVersion 2026.1228.0
```

Testers: [the installer test plan](installer-test-plan.md) lists every
step and the report to send.

## Problems

| What you see | What to do |
|---|---|
| SmartScreen has no **Run anyway** | your organization's policy blocks unsigned apps; ask its IT, or right-click the file, **Properties**, tick **Unblock**, **OK**, and run it again |
| The installer stops while getting WebView2 | connect to the internet and run it again |
| Reva starts but the window stays blank | install [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (the *Evergreen Bootstrapper*) and start Reva again |

Anything else: tell the person who sent you the link, with your Windows
version (**Settings › System › About**), the release (2026.1228.0) and
what you saw.
