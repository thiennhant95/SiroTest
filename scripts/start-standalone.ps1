#!/usr/bin/env pwsh
<# Start the isolated single-PC SiroTest instance (ports 3101/5174). #>
$ErrorActionPreference = 'Stop'
$installRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$app = Join-Path $installRoot 'app'
$data = Join-Path $installRoot 'data'
$log = Join-Path $data 'logs'
New-Item -ItemType Directory -Path $log -Force | Out-Null

foreach ($port in @(3101, 5174)) {
  $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($listener) { throw "Port $port is already in use. Close that app, then retry." }
}

$env:PORT = '3101'
$env:HOST = '127.0.0.1'
$env:DATABASE_URL = 'file:' + ((Join-Path $data 'app.db') -replace '\\', '/')
$env:STORAGE_ROOT = Join-Path $data 'storage'
$env:SECRET_ENCRYPTION_KEY = [Environment]::GetEnvironmentVariable('SECRET_ENCRYPTION_KEY', 'User')
if (-not $env:SECRET_ENCRYPTION_KEY) { throw 'SECRET_ENCRYPTION_KEY missing. Re-run the installer or restore the key backup.' }
$env:ALLOW_DEV_AUTH = '1'
$env:ALLOW_PRIVATE_TARGETS = '0'
$env:MAX_CONCURRENT_RUNS = '2'
$env:CORS_ALLOWED_ORIGINS = 'http://127.0.0.1:5174'
$env:VV_API_PROXY = 'http://127.0.0.1:3101'
$env:PRODUCT_NAME = 'SiroTest'
$env:VITE_APP_NAME = 'SiroTest'
$aiKey = [Environment]::GetEnvironmentVariable('VV_AI_API_KEY', 'User')
$env:AI_API_KEY = if ($aiKey) { $aiKey } else { '' }
$aiBase = [Environment]::GetEnvironmentVariable('VV_AI_BASE_URL', 'User')
if ($aiBase) { $env:AI_BASE_URL = $aiBase }
$aiModel = [Environment]::GetEnvironmentVariable('VV_AI_MODEL', 'User')
if ($aiModel) { $env:AI_MODEL = $aiModel }

Start-Process -FilePath 'npx.cmd' -ArgumentList 'tsx','src/index.ts' `
  -WorkingDirectory (Join-Path $app 'apps\server') `
  -RedirectStandardOutput (Join-Path $log 'server.log') `
  -RedirectStandardError (Join-Path $log 'server.err.log') `
  -WindowStyle Hidden | Out-Null
Start-Process -FilePath 'npx.cmd' -ArgumentList 'vite','--host','127.0.0.1','--port','5174','--strictPort' `
  -WorkingDirectory (Join-Path $app 'apps\web') `
  -RedirectStandardOutput (Join-Path $log 'web.log') `
  -RedirectStandardError (Join-Path $log 'web.err.log') `
  -WindowStyle Hidden | Out-Null

Start-Sleep -Seconds 8
$api = (Test-NetConnection 127.0.0.1 -Port 3101 -WarningAction SilentlyContinue).TcpTestSucceeded
$web = (Test-NetConnection 127.0.0.1 -Port 5174 -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not ($api -and $web)) { throw "SiroTest did not start (API=$api, Web=$web). See $log" }
Start-Process 'http://127.0.0.1:5174'
"SiroTest is running at http://127.0.0.1:5174 (private to this PC). Logs: $log"
