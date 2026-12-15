# SiroTest

[![CI](https://github.com/thiennhant95/SiroTest/actions/workflows/ci.yml/badge.svg)](https://github.com/thiennhant95/SiroTest/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-0.2.0-blue)
![node](https://img.shields.io/badge/node-20-green)
![playwright](https://img.shields.io/badge/playwright-1.63-45ba4b)
![license](https://img.shields.io/badge/license-MIT-green)

> Low-code E2E testing on top of upstream `@playwright/test`: testers **Record → Edit → Run** visually, developers keep native Playwright code, debugging and escape hatches. Never forks Playwright core.

**Live demo site:** https://thiennhant95.github.io/SiroTest/ (EN/VI/JA)

![SiroTest Builder](docs/assets/builder.png)

![AI failure explanation](docs/assets/run-ai.png)

## Why teams switch

- 🎥 **Record, don't code** — click the real browser, steps appear with ranked locators.
- 🇻🇳 **Specs that execute** — Vietnamese `Cho rằng / Khi / Thì` Gherkin parses into runnable steps.
- 🤖 **Honest AI** — failure explanations, step drafting, smart naming; every answer badged `rules` or `llm`. Bring your own key or self-hosted gateway.
- 🧾 **Audit everything** — who did what, when. Undeletable, even project delete leaves a trace.
- 📦 **No lock-in** — one click exports standard Playwright specs + JUnit. Leave the tool, keep every test.
- 🏠 **Self-hosted** — one Windows/Linux host, SQLite single-file backup, no per-seat fees.

## Quickstart (5 minutes)

Prereqs: **Node 20** + **pnpm 9**.

```bash
git clone https://github.com/thiennhant95/SiroTest.git
cd SiroTest
pnpm install
pnpm db:generate
```

Windows (one double-click starter):

```powershell
powershell -ExecutionPolicy Bypass -File start-tool.ps1
```

For a separate, private install on one Windows PC (isolated DB and artifacts),
use the [Standalone Windows installer](./docs/standalone-windows.md). Run
`scripts/install-standalone.ps1`; it installs prerequisites, initializes an
isolated database, and creates a Desktop shortcut. It does not connect to the
shared office hub.

Then open **http://127.0.0.1:5173** → Login page → **Dev** tab → `tester-1` → Record your first test → Run → green. See [Quickstart in /docs](./docs/remote-access-tailscale.md) for details, or press **Docs** inside the app.

Remote teammates (different networks): see [Remote access via Tailscale](./docs/remote-access-tailscale.md) — 15 minutes, no open router ports.

## Configuration

Server reads env (see [.env.example](./.env.example)):

| Variable | Purpose | Example |
|---|---|---|
| `PORT` / `DATABASE_URL` | Listen port / SQLite file | `3001` / `file:./data/app.db` |
| `SECRET_ENCRYPTION_KEY` | Base64 32 bytes — encrypts secret variables at rest (AES-256-GCM) | generated once per host |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | OpenAI-compatible LLM endpoint (optional; offline rules otherwise) | `https://gateway.internal/v1` |
| `AI_EXPLAIN_MODEL` | Override model for failure explanation only | reasoning model |
| `MAX_CONCURRENT_RUNS` | Parallel runs per host (default 1–2) | `2` |
| `ALLOW_DEV_AUTH` | Dev-mode login — **must be `0` on any networked host** | `0` in production |
| `ALLOW_PRIVATE_TARGETS` | Allow recorder/runs against private IPs (local E2E only) | unset publicly |

## Starter examples (run something in 2 minutes)

Three read-only tests against public sites — the fastest way to see the tool work:

```powershell
$env:STUDIO_API_URL='http://127.0.0.1:3001/api/v1'
$env:STUDIO_TOKEN='tester-1'
node scripts/import-examples.mjs
```

The script prints a direct link for each test (`…/tests/<id>`). Open it and press
**Run**. Files and notes: [examples/starters](./examples/starters/README.md).

## Repo layout

| Path | What lives here |
|---|---|
| `apps/web` | React UI (Builder, runs, suites, AI tabs, Docs) |
| `apps/server` | Fastify API `/api/v1` + WS, scheduler, integrations (Jira/Backlog/Slack/Lark) |
| `apps/runner` | Deterministic compiler + isolated run execution |
| `apps/cli`, `apps/mcp` | CLI + MCP control-plane server |
| `packages/` | Test model, locator engine, recorder, compiler, AI helpers, action SDK |
| `e2e/`, `tests/` | Playwright E2E + integration suites |
| `prisma/` | SQLite schema (Postgres-compatible, no db-specific types) |
| `docs/` | Operator + user docs (also published as the demo site) |
| `spec/` | Versioned engineering spec (`00-16`) — source of truth, see `AGENTS.md` |
| `scripts/` | Ops helpers (retention cleanup, health check, member onboarding) |

## Quality gates (must stay green)

| Command | What it proves |
|---|---|
| `pnpm typecheck` | Whole monorepo compiles |
| `pnpm test:unit` | Model + compiler + locator units |
| `pnpm test:security` | SSRF guard, secret redaction, auth |
| `pnpm test:server-unit` | Server routes + AI wiring |
| `pnpm test:integration` | Full API/runner/recorder flows (185) |
| `pnpm test:e2e` | P0 Chromium flows (6) |
| `pnpm test:qc` | Tester-eyes UI regression (1) |

Release `v0.2.0` evidence is recorded in [CHANGELOG.md](./CHANGELOG.md):
typecheck clean · unit 140/140 + 26/26 · security 35/35 · server-unit 69/69 ·
integration 185/185 · e2e 6/6 · qc 1/1.

## FAQ

- **If the tool dies, do we lose tests?** No — versioned JSON definitions plus
  standard Playwright exports; restore or walk away with everything.
- **Does AI send our code outside?** Rules engines run offline by default. LLM
  mode redacts secrets pre-send and supports your own gateway.
- **Our testers can't code?** Record on the real browser, write specs in
  Vietnamese, press Run. Developers review the generated code.
- **Cost as we grow?** Free: one host, no per-seat fees. Pro later: SSO,
  compliance exports, parallelism, SLA.

## Free now, Pro later

The free version does real work (record, suites, Gherkin, audit, export, self-host).
Pro will add SSO, compliance exports, parallelism and SLA support. No license
file ships yet — one will be added before any public free announcement.

## Contributing

Read [AGENTS.md](./AGENTS.md) first (normative contributor rules), then the spec
folders in [INDEX.md](./INDEX.md). No P1/P2 work while the P0 release gate is red.

## License

[MIT](./LICENSE) — free to use, modify and self-host. The SiroTest name and
logo are trademarks of the project owners.

## Community

- [Contributing](./CONTRIBUTING.md) · [Code of conduct](./CODE_OF_CONDUCT.md) · [Security policy](./SECURITY.md)
- Bugs and ideas: use the issue templates
- Docs: [self-host guide](./docs/remote-access-tailscale.md) · [live site](https://thiennhant95.github.io/SiroTest/)
