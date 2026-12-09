# Installer test plan

For testers of a Reva release: install it as a user would, check it,
upgrade it, remove it, and report what happened. Windows first (about 30
minutes), then the same for Linux and macOS. How to install is in
[Installing Reva](INSTALL.md); this page says what to check.

CI already installs, checks and removes every release on fresh Windows,
macOS and Linux machines. What it cannot do is be a person: download with
a browser (so SmartScreen and Gatekeeper act), start the app from the
Start menu, and look at the window. That is what this plan is for.

## Before you start

- The release to test: its page on the
  [Releases page](https://github.com/softwarewrighter/reva-fork/releases)
  (`VERSION` below is its number, for example `2026.1128.0`).
- A machine (or a virtual machine) where Reva has **never** been
  installed, or where it was uninstalled and the `Reva` folder in your
  home folder deleted, so the first start is a real first start.
- Note the system: Windows edition and version (Settings › System ›
  About), or the Linux distribution and version, or the macOS version.
- Copy [the report](#the-report) below into a text file and fill it in
  as you go: each step is Pass, Fail (say what you saw) or Not run.
- Screenshots of anything unexpected help most.

## Windows (10 or 11)

| # | Do | Expect |
|---|---|---|
| 1 | In a **browser** (Edge or Chrome), download `Reva_VERSION_x86_64-setup.exe`, `SHA256SUMS`, `check-installed.ps1` from the release page | the downloads finish (a browser may warn that the `.exe` is not commonly downloaded: keep it) |
| 2 | Check the download ([INSTALL](INSTALL.md#download)) | `True` |
| 3 | Run the setup file | SmartScreen: "Windows protected your PC". Choose More info, Run anyway. Note if it did not appear |
| 4 | Go through the installer | no administrator (UAC) prompt; it finishes. Note whether it downloaded WebView2 |
| 5 | Start **Reva** from the Start menu | a window titled Reva, a banner with `VERSION`, an `ok>` prompt; no black console window |
| 6 | Type `1 2 + .` and Enter | `3` |
| 7 | Type `needs turtle/fractals 4 koch-demo` and Enter | a second window opens with a snowflake drawing |
| 8 | In Notepad, save a file `C:\Users\<you>\Reva\mine.txt` with a line of text. In Reva, type `" /mine.txt" slurp type` | your line |
| 9 | Type `bye` | the window closes |
| 10 | In PowerShell, in the download folder: `powershell -ExecutionPolicy Bypass -File check-installed.ps1 -App "$env:LOCALAPPDATA\Reva\reva-desktop.exe" -RevaVersion VERSION` | every line `ok`, none `FAIL`; windows open and close by themselves. Paste the output into the report |
| 11 | **Upgrade**: run the setup of the newer release if there is one; otherwise run the same setup again (a reinstall over it). Start Reva, type `" /mine.txt" slurp type` | it installs over the old one; `mine.txt` is still there and read |
| 12 | **Uninstall**: Settings › Apps › Installed apps (Windows 10: Apps & features), Reva, Uninstall | Reva is gone from the list and the Start menu |
| 13 | Look at `C:\Users\<you>\Reva` | still there, with `mine.txt` in it |

## Ubuntu, Debian, Pop!_OS

The same steps, with these differences:

| # | Do | Expect |
|---|---|---|
| 1 | Download `Reva_VERSION_x86_64.deb`, `SHA256SUMS`, `check-installed.sh` | |
| 2 | `grep Reva_VERSION_x86_64.deb SHA256SUMS \| sha256sum -c` | `OK` |
| 3–4 | `sudo apt install ./Reva_VERSION_x86_64.deb` | apt installs it and what it needs; no errors. On Ubuntu 22.04 or Debian 12 it must refuse (SQLite too old) |
| 5 | Start **Reva** from the applications menu | as Windows 5, with Reva's icon in the menu and the dock or panel |
| 8 | Put `mine.txt` in `~/Reva` | |
| 10 | `bash check-installed.sh /usr/bin/reva-desktop "" VERSION` | every line `ok` |
| 11 | `sudo apt install ./` the newer `.deb` (or the same one: `sudo apt install --reinstall ./...`) | |
| 12 | `sudo apt remove reva` | `reva-desktop` is gone, and Reva from the menu |
| 13 | `ls ~/Reva` | `mine.txt` still there |

Optional, on a machine without `libwebkit2gtk-4.1-0`: `sudo dpkg -i`
the `.deb` instead of `apt`. It should stop with missing dependencies,
which is why INSTALL says to use `apt`. `sudo apt --fix-broken install`
then installs them and finishes the install (or `sudo apt remove reva`
undoes it).

## macOS

| # | Do | Expect |
|---|---|---|
| 1 | In Safari or Chrome, download `Reva_VERSION_universal.dmg`, `SHA256SUMS`, `check-installed.sh` | |
| 2 | `grep Reva_VERSION_universal.dmg SHA256SUMS \| shasum -a 256 -c` | `OK` |
| 3–4 | Open the `.dmg`, drag Reva to Applications | |
| 5 | Start Reva from Launchpad | refused once ("not opened" or "cannot be checked"); open it as [INSTALL](INSTALL.md#macos) says. Then as Windows 5, with Reva's icon in the Dock |
| 8 | Put `mine.txt` in `~/Reva` | |
| 10 | `bash check-installed.sh /Applications/Reva.app/Contents/MacOS/reva-desktop "" VERSION` | every line `ok` |
| 11 | Drag the newer (or the same) Reva over the old one, Replace. Start it, read `mine.txt` | it starts (a new download may be refused once more: open it as in 5, and note it); `mine.txt` is read |
| 12 | Drag Reva from Applications to the Trash | |
| 13 | `ls ~/Reva` | `mine.txt` still there |

## The report

Send it as the user asked (email, or, once issues are on, the
**Installer test** issue form in this repository, which asks the same).

```text
Release tested:   VERSION
System:           (Windows 11 Pro 24H2 / Ubuntu 24.04 / macOS 15.2 ...)
Machine:          (real or virtual; CPU: x64 or Apple Silicon)
Downloaded with:  (Edge / Chrome / Safari / gh)

 1 download                 Pass / Fail / Not run
 2 checksum                 Pass / Fail / Not run
 3 warning on first run     Pass / Fail / Not run   (what it said)
 4 install                  Pass / Fail / Not run   (WebView2 downloaded? yes / no)
 5 starts from the menu     Pass / Fail / Not run
 6 1 2 + .                  Pass / Fail / Not run
 7 turtle window            Pass / Fail / Not run
 8 reads mine.txt           Pass / Fail / Not run
 9 bye                      Pass / Fail / Not run
10 check script             Pass / Fail / Not run   (paste its output below)
11 upgrade keeps mine.txt   Pass / Fail / Not run   (newer release, or reinstall)
12 uninstall                Pass / Fail / Not run
13 Reva folder kept         Pass / Fail / Not run

Anything else you noticed:

Check script output:
```
