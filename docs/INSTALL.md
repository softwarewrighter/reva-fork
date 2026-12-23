# Installing Reva

How to get the Reva desktop app, install it, start it the first time,
upgrade it and remove it, on Windows, macOS and Linux. The app is the Reva
REPL in a window, with your files kept on disk. To build Reva from source
instead, see [Getting started](getting-started.md); for how the installers
are made, [Packaging](packaging.md).

## Which file

Each release on the
[Releases page](https://github.com/softwarewrighter/reva-fork/releases)
has one installer per system (`VERSION` is the release, for example
`2026.1128.0`):

| System | File | Supported |
|---|---|---|
| Windows | `Reva_VERSION_x86_64-setup.exe` | Windows 10 and 11, 64-bit (x64) |
| macOS | `Reva_VERSION_universal.dmg` | Apple Silicon and Intel; the app asks for macOS 10.13 or later, and is tested on the current macOS |
| Ubuntu, Debian, Pop!_OS | `Reva_VERSION_x86_64.deb` | Ubuntu 24.04 or later, Debian 13 or later, Pop!_OS 24.04 or later, 64-bit (x64) |
| Arch Linux | not yet | planned: a `PKGBUILD` (see below) |

Older Linux systems are not supported: the app uses the system's SQLite,
and needs version 3.45 or later, which Ubuntu 22.04 and Debian 12 do not
have. `apt` says so and installs nothing.

A release marked **Pre-release** is still being tested. Release
2026.1209.0 has the Windows installer only; macOS and Linux build from
[source](getting-started.md) until their installers follow.
Windows users: [Reva on Windows](windows-install.md) is the short version
of this page.

## Download

From the Releases page, open the release and download your system's
file, and `SHA256SUMS` to check it. Or with the
[GitHub CLI](https://cli.github.com):

```bash
gh release download v2026.1128.0 --repo softwarewrighter/reva-fork \
    --pattern '*.deb' --pattern SHA256SUMS
```

(`--pattern '*.dmg'` on macOS, `--pattern '*-setup.exe'` on Windows;
with no `--pattern`, everything.)

**Check the download** (optional, but it shows the file is the one the
release built). The command prints `OK`, or, on Windows, `True`:

```bash
grep Reva_2026.1128.0_x86_64.deb SHA256SUMS | sha256sum -c          # Linux
grep Reva_2026.1128.0_universal.dmg SHA256SUMS | shasum -a 256 -c   # macOS
```

```text
# Windows (PowerShell), in the folder you downloaded to:
$f = "Reva_2026.1128.0_x86_64-setup.exe"
(Get-FileHash $f).Hash -eq ((Select-String $f SHA256SUMS).Line -split " ")[0]
```

**Who built it.** From releases after 2026.1209.0, each installer also
carries build provenance: `gh attestation verify FILE --repo
softwarewrighter/reva-fork` checks that GitHub Actions built that exact
file from this repository's source ([Reva on
Windows](windows-install.md#is-it-safe) says more).

## Windows

1. Run `Reva_VERSION_x86_64-setup.exe`.
2. The app is not signed, so Windows SmartScreen may say it protected
   your PC. Choose **More info**, then **Run anyway**. (Or, before
   running it: right-click the file, Properties, tick **Unblock**, OK.)
3. The installer installs Reva for you only, so it does not ask for
   administrator rights. It goes to `%LOCALAPPDATA%\Reva`.
4. If the machine lacks Microsoft's WebView2 runtime (Windows 11 has it,
   most Windows 10 machines too), the installer downloads it, which
   needs the internet once.
5. Start **Reva** from the Start menu.

## macOS

1. Open `Reva_VERSION_universal.dmg` and drag **Reva** into
   **Applications**.
2. Start Reva from Applications or Launchpad. The app is not notarized by
   Apple, so the first start is refused once:
   - macOS 15 (Sequoia) and later: after the refusal, open **System
     Settings › Privacy & Security**, scroll down, choose **Open Anyway**
     next to Reva, and confirm.
   - macOS 14 and earlier: Control-click (or right-click) Reva in
     Applications, choose **Open**, then **Open** again.
   - Or, in Terminal, on any version:
     `xattr -dr com.apple.quarantine /Applications/Reva.app`

   After that, Reva starts like any other app.

## Ubuntu, Debian, Pop!_OS

```bash
sudo apt install ./Reva_2026.1128.0_x86_64.deb
```

Give the path with `./` (or a full path): without it, `apt` looks for a
package named like the file in its repositories. Use `apt`, not `dpkg -i`:
`apt` also installs what Reva needs (WebKitGTK, SQLite), and `dpkg -i`
does not.

Start **Reva** from the applications menu, or `reva-desktop` in a
terminal.

## Arch Linux

Not yet: the `.deb` names Debian's packages, so `dpkg -i` on Arch cannot
check them, and `pacman` would not know Reva is installed. A `PKGBUILD`
built from the `.deb`, with Arch's package names, is planned. Until then,
[build from source](getting-started.md).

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

Reva keeps your files in a folder named **Reva** in your home folder:

| System | Folder |
|---|---|
| Windows | `%USERPROFILE%\Reva`, for example `C:\Users\you\Reva` |
| macOS | `~/Reva` (`/Users/you/Reva`) |
| Linux | `~/Reva` (`/home/you/Reva`) |

Reva makes it the first time it starts. To Reva it is the top folder, `/`:
a file you put in the folder as `notes.txt` is `/notes.txt` in Reva, and
a file Reva writes appears there. Installing, upgrading and uninstalling
never touch this folder.

## Upgrade

Install the newer release the same way, over the old one: run the new
`setup.exe`, drag the new Reva into Applications and replace the old one,
or `sudo apt install ./` the new `.deb`. Your files stay where they are.

## Uninstall

| System | How |
|---|---|
| Windows | **Settings › Apps › Installed apps** (Windows 10: **Apps & features**), Reva, **Uninstall** |
| macOS | drag **Reva** from Applications to the Trash |
| Linux | `sudo apt remove reva` |

Your Reva folder stays. Delete it yourself if you no longer want the
files.

## Checking an installed app

Each release also carries the scripts its own checks run, for testers
and the curious. They start the installed app a few times (some windows
open and close), check that it runs, writes, saves and restarts, and
print `ok` or `FAIL` per check. They use a throwaway folder, never your
Reva folder.

```bash
bash check-installed.sh /usr/bin/reva-desktop "" 2026.1128.0                        # Linux
bash check-installed.sh /Applications/Reva.app/Contents/MacOS/reva-desktop "" 2026.1128.0   # macOS
```

```text
# Windows (PowerShell):
powershell -ExecutionPolicy Bypass -File check-installed.ps1 `
    -App "$env:LOCALAPPDATA\Reva\reva-desktop.exe" -RevaVersion 2026.1128.0
```

Testers: [the installer test plan](installer-test-plan.md).

## Packages (CoSy and others)

A program built on Reva can ship as its own app: a *package*, with its
own name, icon and installer, made by `just installer PACKAGE_DIR`
([Packaging](packaging.md#installers-for-a-package-just-installer)).
CoSy is one. Its installers come from its own repository and releases,
not from this page, and install the same way, under its own name. A
package keeps your files in **Documents/&lt;its folder&gt;** (CoSy:
`Documents/CoSy`) instead of `~/Reva`; upgrading and uninstalling leave
that folder too.

## Windows test builds

Between releases, a Windows build for testing is on GitHub as the
pre-release **windows-test** (not a release: unsigned, replaced by each new
test build). In PowerShell, the installer:

```text
& ([scriptblock]::Create((irm https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/get-windows.ps1)))
```

or, with `-Portable` after it, the program, `sqlite3.dll` and the Workbench
test package unpacked into `%LOCALAPPDATA%\Programs\reva-fork-test`, with
nothing installed; the script prints how to start either. It checks each
file against the build's `SHA256SUMS` first (`scripts/get-windows.ps1`).

The build is made on a Mac, cross-compiled, and uploaded with
`just windows-upload` (`scripts/windows-upload.sh`; once:
`brew install nsis llvm lld` and `cargo install --locked cargo-xwin`;
`cargo-xwin` downloads Microsoft's C runtime and Windows SDK to build
with). `scripts/make-installer.sh --windows` makes only the installer.
