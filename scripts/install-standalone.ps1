#!/usr/bin/env pwsh
<#
Install a private, single-PC SiroTest instance on Windows.

Usage (PowerShell):
  powershell -ExecutionPolicy Bypass -File .\scripts\install-standalone.ps1

Installs the GitHub `main` source into C:\SiroTest-Standalone\app, creates a
private SQLite/artifact directory outside the repo, generates a per-PC AES key,
installs Chromium, and puts a SiroTest shortcut on the current user's desktop.

This is a simple self-host install bundle, not a signed .exe/MSI. The UI/API
remain local-only by default. To expose it to a team, configure a private VPN
and follow docs/remote-access-tailscale.md (do not expose ports to the internet).
#>
[CmdletBinding()]
param(
  [string]$InstallRoot = 'C:\SiroTest-Standalone',
  [string]$RepoUrl = 'https://github.com/thiennhant95/SiroTest.git',
  [string]$Branch = 'main'
)

$ErrorActionPreference = 'Stop'
$repo = Join-Path $InstallRoot 'app'
$data = Join-Path $InstallRoot 'data'

function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
}

function Install-WingetPackage([string]$Id) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw "winget is unavailable. Install Git and Node.js 20 LTS, then rerun this installer."
  }
  Write-Host "Installing $Id ..." -ForegroundColor Cyan
  & winget install --id $Id -e --silent --accept-source-agreements --accept-package-agreements
  if ($LASTEXITCODE -ne 0) { throw "winget could not install $Id (exit $LASTEXITCODE). Install it manually and rerun." }
  Refresh-Path
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Install-WingetPackage 'Git.Git' }
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or (node -p 'Number(process.versions.node.split(".")[0])' 2>$null) -lt 20) {
  Install-WingetPackage 'OpenJS.NodeJS.20'
}

if (-not (Get-Command corepack -ErrorAction SilentlyContinue)) { throw 'Corepack is missing; reinstall Node.js 20 LTS.' }
& corepack enable
& corepack prepare pnpm@9.0.0 --activate
Refresh-Path

New-Item -ItemType Directory -Path $InstallRoot, $data -Force | Out-Null
if (-not (Test-Path (Join-Path $repo '.git'))) {
  if (Test-Path $repo) { Remove-Item -LiteralPath $repo -Recurse -Force }
  & git clone --branch $Branch --depth 1 $RepoUrl $repo
  if ($LASTEXITCODE -ne 0) { throw 'Git clone failed.' }
} else {
  & git -C $repo fetch origin $Branch
  if ($LASTEXITCODE -ne 0) { throw 'Git fetch failed.' }
  & git -C $repo checkout $Branch
  & git -C $repo pull --ff-only origin $Branch
  if ($LASTEXITCODE -ne 0) { throw 'Git update failed. Resolve local changes, then rerun.' }
}

Push-Location $repo
try {
  & pnpm install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed.' }
  & npx prisma generate
  if ($LASTEXITCODE -ne 0) { throw 'Prisma client generation failed.' }

  $dbPath = Join-Path $data 'app.db'
  $env:DATABASE_URL = 'file:' + ($dbPath -replace '\\', '/')
  & npx prisma db push --skip-generate
  if ($LASTEXITCODE -ne 0) { throw 'Database initialization failed.' }

  & npx playwright install chromium
  if ($LASTEXITCODE -ne 0) { throw 'Playwright Chromium installation failed.' }
} finally {
  Pop-Location
}

# Persist data paths for the current Windows user; keep the key out of the repo.
$dbUrl = 'file:' + ((Join-Path $data 'app.db') -replace '\\', '/')
[Environment]::SetEnvironmentVariable('VV_DATABASE_URL', $dbUrl, 'User')
[Environment]::SetEnvironmentVariable('VV_STORAGE_ROOT', (Join-Path $data 'storage'), 'User')
$env:VV_DATABASE_URL = $dbUrl
$env:VV_STORAGE_ROOT = Join-Path $data 'storage'

$key = [Environment]::GetEnvironmentVariable('SECRET_ENCRYPTION_KEY', 'User')
if (-not $key) {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $key = [Convert]::ToBase64String($bytes)
  [Environment]::SetEnvironmentVariable('SECRET_ENCRYPTION_KEY', $key, 'User')
  $env:SECRET_ENCRYPTION_KEY = $key
  Write-Host 'Generated and saved this PC''s secret-encryption key in the current Windows user profile.' -ForegroundColor Green
  Write-Host 'Back it up in the company password manager. Losing it makes saved secrets unreadable.' -ForegroundColor Yellow
} else {
  $env:SECRET_ENCRYPTION_KEY = $key
}

# Dedicated launchers use private ports 3101/5174 so this standalone instance
# cannot kill or conflict with the shared hub on 3001/5173.
$startScript = Join-Path $InstallRoot 'start-sirotest.ps1'
$stopScript = Join-Path $InstallRoot 'stop-sirotest.ps1'
Copy-Item (Join-Path $repo 'scripts\start-standalone.ps1') $startScript -Force
Copy-Item (Join-Path $repo 'scripts\stop-standalone.ps1') $stopScript -Force

# Desktop shortcut. No Windows service/auto-start is installed by default.
$shell = New-Object -ComObject WScript.Shell
$shortcutPath = Join-Path ([Environment]::GetFolderPath('Desktop')) 'SiroTest.lnk'
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$startScript`""
$shortcut.WorkingDirectory = $InstallRoot
$shortcut.Description = 'Start the private SiroTest instance on this PC'
$shortcut.Save()

Write-Host ''
Write-Host 'SiroTest standalone install complete.' -ForegroundColor Green
Write-Host "Install:  $repo"
Write-Host "Data:     $data (database + artifacts; outside Git)"
Write-Host "Shortcut: $shortcutPath"
Write-Host "Stop:     powershell -ExecutionPolicy Bypass -File `"$stopScript`""
Write-Host 'Next: double-click SiroTest on the desktop, then open http://127.0.0.1:5174.'
Write-Host 'Sign up your private owner account on first use. No hub data is copied.' -ForegroundColor Cyan
