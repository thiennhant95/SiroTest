# Standalone Windows install (one PC, separate data)

This installs a **private SiroTest instance on one Windows PC**. It does not
connect to the office hub and does not copy hub data. The PC hosts the web app,
API, SQLite database and Playwright browser; the user opens it in a browser.

> This is a one-time PowerShell installer, not a signed `.exe`/MSI. It installs
> Node.js 20 LTS, Git and Chromium if missing, clones the current `main` branch,
> creates an isolated database/key, and adds a Desktop shortcut.

## Install

Open PowerShell as the Windows user who will own the SiroTest data. Internet
access is needed for package/browser downloads. Paste:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
$installer = Join-Path $env:TEMP 'install-sirotest.ps1'
Invoke-WebRequest 'https://raw.githubusercontent.com/thiennhant95/SiroTest/main/scripts/install-standalone.ps1' -OutFile $installer
& $installer
```

The installer uses `C:\SiroTest-Standalone` by default. To choose another
location, download it first and pass `-InstallRoot`:

```powershell
& $installer -InstallRoot 'D:\Apps\SiroTest'
```

At completion, double-click **SiroTest** on the Desktop. It starts the API and
web UI on private localhost ports 3101/5174 (no conflict with the office hub).
Open:

```text
http://127.0.0.1:5174
```

Create a private owner account with **Sign up**. This instance is local-only by
default; no Tailscale or router configuration is needed.

## What gets installed

```text
C:\SiroTest-Standalone\
├─ app\                 source + dependencies
└─ data\
   ├─ app.db             private SQLite database
   └─ storage\           run artifacts + uploaded files
```

The AES-256-GCM encryption key is generated once and stored in the current
Windows user's environment. It is **not** written into the repository. Back up
the key separately from the database; losing it makes saved secret variables
unreadable.

AI is optional. Without an AI key, deterministic `rules` features still work.
To configure a private/approved gateway later, set user environment variables
`VV_AI_API_KEY`, `VV_AI_BASE_URL`, `VV_AI_MODEL`, then restart the app.

## Start / stop

- Start: double-click Desktop **SiroTest**.
- Stop: run `C:\SiroTest-Standalone\stop-sirotest.ps1` in PowerShell.
- The app listens on localhost only. It is not shared with other PCs by default.

## Backup and restore

1. Stop SiroTest.
2. Copy `data\app.db` and the entire `data\storage\` folder to a secure backup.
3. Back up `SECRET_ENCRYPTION_KEY` separately in the company password manager.
4. Restore all three (DB, storage, key) to the same paths before starting.

SQLite uses WAL mode. **Do not copy only `app.db` while the server is running**;
stop it first so recent transactions are checkpointed.

## Update

Open PowerShell in `C:\SiroTest-Standalone\app`:

```powershell
git pull origin main
pnpm.cmd install
npx prisma generate
```

Then restart using the Desktop shortcut. The database and artifacts stay under
`data\` and are not replaced by an update.

## Uninstall

Stop SiroTest, remove the Desktop shortcut, then remove
`C:\SiroTest-Standalone`. This permanently deletes local tests, secrets and
artifacts — back up first if you need them.

## Not included

- No `.exe` wrapper or code signing (the browser UI is a local web app).
- No automatic OS service, auto-login or remote access.
- No data migration from the shared office hub. Export/import a project
  explicitly if you need to move tests between instances.
