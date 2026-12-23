# get-windows.ps1 -- fetch reva-fork's Windows test build from GitHub, check
# it against the build's SHA256SUMS, and install it (the setup.exe, per user,
# no admin) or, with -Portable, unpack the program, sqlite3.dll and the
# Workbench test package into a folder.  The build is a pre-release under the
# tag windows-test, made on a Mac by scripts/windows-upload.sh (docs/INSTALL.md).
#
#   powershell -ExecutionPolicy Bypass -File get-windows.ps1 [-Portable] [-Dest DIR] [-Tag TAG]
#
# or without saving it first (PowerShell):
#
#   & ([scriptblock]::Create((irm https://github.com/softwarewrighter/reva-fork/releases/download/windows-test/get-windows.ps1))) -Portable
param(
    [switch]$Portable,
    [string]$Dest = (Join-Path $env:LOCALAPPDATA "Programs\reva-fork-test"),
    [string]$Tag = "windows-test"
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # Invoke-WebRequest is far slower with its progress bar
$base = "https://github.com/softwarewrighter/reva-fork/releases/download/$Tag"
$file = if ($Portable) { "reva-fork-windows-x64.zip" } else { "reva-fork-windows-x64-setup.exe" }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("reva-fork-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
    Write-Host "get-windows: $base/$file"
    Invoke-WebRequest "$base/SHA256SUMS" -OutFile (Join-Path $tmp "SHA256SUMS") -UseBasicParsing
    Invoke-WebRequest "$base/$file" -OutFile (Join-Path $tmp $file) -UseBasicParsing
    $line = Get-Content (Join-Path $tmp "SHA256SUMS") | Where-Object { ($_ -split '\s+')[-1] -eq $file }
    if (-not $line) { throw "get-windows: $file is not in SHA256SUMS" }
    $want = ($line -split '\s+')[0].ToLower()
    $got = (Get-FileHash (Join-Path $tmp $file) -Algorithm SHA256).Hash.ToLower()
    if ($got -ne $want) { throw "get-windows: $file has SHA-256 $got, SHA256SUMS says $want" }
    Write-Host "get-windows: SHA-256 ok"
    if ($Portable) {
        Expand-Archive (Join-Path $tmp $file) -DestinationPath $Dest -Force
        Write-Host "get-windows: unpacked into $Dest"
        Write-Host "  plain Reva:  & '$Dest\reva-desktop.exe'"
        Write-Host "  Workbench:   & '$Dest\reva-desktop.exe' --package '$Dest\workbench' --eval workbench"
    } else {
        # the installer's own window: per user, into %LOCALAPPDATA%\Programs
        Start-Process (Join-Path $tmp $file) -Wait
        Write-Host "get-windows: installed (Start menu: Reva).  Workbench needs its folder: use -Portable,"
        Write-Host "  or run the installed reva-desktop.exe with --package <a copy of tests\workbench>"
    }
} finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
