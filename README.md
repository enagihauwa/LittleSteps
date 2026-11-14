# LittleSteps

Interactive, play-based learning web app for toddlers (ages 2–5), with a parent-managed account and a separate parent dashboard. Working name.

> **Status: planning complete, implementation not started.** Everything below describing commands or services is the _target_ setup and becomes accurate as tickets land (see `TASKS.md`).

## Documentation

| Doc                                                        | Purpose                                              |
| ---------------------------------------------------------- | ---------------------------------------------------- |
| [docs/PRD.md](docs/PRD.md)                                 | Product requirements (FR/NFR, scope, open questions) |
| [docs/USER_STORIES.md](docs/USER_STORIES.md)               | User stories and acceptance criteria                 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)               | System architecture                                  |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)         | Schema and Prisma proposal                           |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)     | Planned API contract                                 |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)             | Design standards                                     |
| [docs/SECURITY.md](docs/SECURITY.md)                       | Security, privacy, child safety                      |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Milestones and order                                 |
| [docs/DECISIONS.md](docs/DECISIONS.md)                     | Decision log (ADRs)                                  |
| [tickets/](tickets/README.md)                              | Ticket system and 88-ticket backlog                  |
| [TASKS.md](TASKS.md) · [CHANGELOG.md](CHANGELOG.md)        | Progress and changes                                 |
| [AGENTS.md](AGENTS.md) · [CLAUDE.md](CLAUDE.md)            | Instructions for contributors and AI agents          |

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · Framer Motion · NestJS · PostgreSQL · Prisma · pnpm workspaces · Jest · Vitest + React Testing Library · Playwright · Swagger/OpenAPI.

## Target repository layout

```
apps/web  apps/api  packages/shared  prisma/  e2e/  docs/  tickets/
```

## Prerequisites (target)

Node.js 24 (or the version in `.nvmrc`), pnpm 10, Docker (PostgreSQL + Mailpit), Git.

## Getting started (available after TKT-002/004/007/010/013)

```bash
pnpm install
pnpm infra:up                  # Postgres + Mailpit in Docker (works with no .env)
cp apps/api/.env.example apps/api/.env             # never commit real .env files
cp apps/web/.env.example apps/web/.env.local
pnpm db:migrate && pnpm db:seed                    # after TKT-010
pnpm dev                       # web on :4900, API on :4800 (docs at :4800/api/docs)
```

Common scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`.

### API (available now — TKT-007)

```bash
cp apps/api/.env.example apps/api/.env     # real .env is git-ignored
pnpm --filter @littlesteps/shared build    # shared package must be built first
pnpm --filter @littlesteps/api build && pnpm --filter @littlesteps/api start   # or: start:dev
```

The API validates its environment at boot and refuses to start with a readable error listing every problem (values are never printed). In production it also rejects placeholder secrets, dev DB credentials, insecure cookies and non-https URLs. Everything is served under `/api/v1`. Health probes: `GET /api/v1/health` (liveness) and `/api/v1/health/ready` (readiness). Logs are structured JSON (pretty in development; `LOG_LEVEL` configurable) with credentials, cookies, tokens and emails redacted and query strings dropped. Tests: `pnpm --filter @littlesteps/api test` (Jest; needs Node ≥ 24.9, see ADR-019). Tests ignore `.env` files. Note: Windows reserves port ranges that can change after a reboot (here 4008–4407 and 4506–4605); the default API port 4800 is fine.

### Database (available now — TKT-010)

Schema: `prisma/schema.prisma`; migrations: `prisma/migrations/`; design notes: `docs/DATABASE_DESIGN.md`. Run Prisma commands from the repo root through the scripts (they read `DATABASE_URL` from `apps/api/.env` or the environment):

```bash
pnpm infra:up                    # database must be running
pnpm db:migrate                  # create/apply a migration in development (prisma migrate dev)
pnpm db:migrate:deploy           # apply existing migrations (CI/production)
pnpm db:status                   # show migration status
pnpm db:reset                    # DROPS and recreates the dev database (local data only)
pnpm db:generate                 # regenerate the Prisma client (also runs on install)
```

The generated client (`apps/api/src/generated/`) is git-ignored. See **Testing the API** below for the test commands.

### Web app (available now — TKT-013)

Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, Framer Motion, tested with Vitest and React Testing Library.

```bash
pnpm --filter @littlesteps/web dev       # http://localhost:4900  (dev server)
pnpm --filter @littlesteps/web build     # production build
pnpm --filter @littlesteps/web start     # serve the production build on :4900
pnpm --filter @littlesteps/web test      # Vitest (add `:watch` to watch)
```

- Open **http://localhost:4900** (the server binds to `localhost`, which on Windows is IPv6 `::1`, so `127.0.0.1:4900` will not connect). Port 4900 is used because 3000 is commonly taken by other local projects (ADR-028).
- **Same-origin API proxy (ADR-002):** the browser only talks to the web origin; Next.js forwards `/api/*` to the API (`API_PROXY_TARGET`, default `http://localhost:4800`; see `apps/web/.env.example`). Next evaluates rewrites when the app is built/started, so set the variable for both `build` and `start` in deployments. With both servers running, `http://localhost:4900/api/v1/health/ready` returns the API's readiness.
- Layout: route groups `(marketing)`, `(auth)`, `(parent)`, `(child)` (placeholder layouts until TKT-017); `components/`, `features/`, `hooks/`, `services/`, `types/`, `styles/`, `lib/` follow docs/ARCHITECTURE.md. `@/*` maps to `apps/web/*`.
- **Design tokens:** `apps/web/styles/tokens.css` is the only place raw colours may appear; components use role utilities (`bg-page`, `text-fg`, `bg-brand`, `rounded-control`, ...) so the parent and child treatments switch by `data-theme`. Rules, the contrast table and fonts: `docs/DESIGN_SYSTEM.md`. Font licences: `docs/ASSET_LICENSES.md`.
- **Component gallery:** run the dev server and open http://localhost:4900/dev/gallery to see and try every child component (it returns 404 in production). Child components: `@/components/ui-child` (`BigButton`, `TileCard`, `StarMeter`, `ProgressDots`, `Mascot`); rules in `docs/DESIGN_SYSTEM.md` section 12.
- **Motion and accessibility:** reduced motion follows the device setting or an in-app calm mode (`useMotionPreference`); shared animations have calm forms (`useMotionVariants`); the root layout provides a skip link (every page needs `<main id="main-content">`), a screen-reader announcer (`useAnnounce`) and a default keyboard focus ring. Details: `docs/DESIGN_SYSTEM.md` section 11.
- Next.js 16 note: the old `middleware` file convention is now called **`proxy`** (relevant for route protection, TKT-029).
- The shared package must be built first; `pnpm dev`, `pnpm test` and `pnpm typecheck` at the repo root do that automatically.

### Testing the API (available now — TKT-012)

```bash
pnpm test                                            # everything (shared + API unit + integration)
pnpm --filter @littlesteps/api test:unit             # no database needed
pnpm --filter @littlesteps/api test:integration      # real PostgreSQL; needs `pnpm infra:up`
pnpm --filter @littlesteps/api test:coverage         # both projects + coverage summary (coverage/lcov-report)
```

- **unit** (`src/**/*.spec.ts`, `test/unit`, `test/http`): no database. `test/http` boots the whole app with a fake Prisma to test HTTP behaviour.
- **integration** (`test/integration/*.int-spec.ts`): real PostgreSQL. `littlesteps_test` is the migrated _template_; every Jest worker lazily clones its **own** database (`littlesteps_test_w<N>`) and every table is emptied before each test, so tests are independent and run in parallel safely. Every helper refuses to touch a database whose name does not end in `_test` (or `_test_w<N>`).
- **Writing an integration test:**
  ```ts
  const db = useTestDatabase(); // creates/resets this worker's database
  it("...", async () => {
    const child = await db.make.child(); // factories create unique rows (and their parents)
    const app = await createTestApp(); // the real app on the same database
    await app.request().get("/api/v1/..."); // app.agent() keeps cookies and sends X-LS-Client
    await app.close();
  });
  ```
  Helpers: `test/helpers/` (`useTestDatabase`, `createTestApp`, `InMemoryMailer`), `test/factories/` (parents, children, content tree, attempts, rewards), `test/fixtures/minimal-content.ts` (a small alphabet lesson; a fixture, not product data).
- **Slow machine?** Tests use generous timeouts (60 s API, 30 s web; `JEST_TIMEOUT_MS` overrides) because antivirus scanning of `node_modules`, Docker/WSL2 and IDEs can slow everything several-fold. Excluding the project folder from Windows Defender real-time scanning is the single biggest speed-up (your decision; I have not changed any system setting).
- CI runs the same commands against a Postgres service (`TEST_DATABASE_URL`, name must end in `_test`).

### API documentation (available now — TKT-009)

When not in production the API serves Swagger UI at http://localhost:4800/api/docs (raw spec at `/api/docs-json`, `/api/docs-yaml`). In production these routes return 404. Export the spec to a file with `pnpm --filter @littlesteps/api openapi:export [path]` (writes `apps/api/openapi.json` by default; git-ignored). Add `@ApiTags(API_TAGS.X)`, `@ApiOperation` and DTOs with `@ApiProperty` to every new endpoint; a test validates the generated document.

### Local infrastructure (available now — TKT-004)

| Service       | Host address                                    | Notes                                                                                                                                 |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL 17 | `127.0.0.1:5442`                                | User `littlesteps`, password `littlesteps_dev_only` (fake, dev only). Databases: `littlesteps`, `littlesteps_test`, `littlesteps_e2e` |
| Mailpit       | SMTP `127.0.0.1:1125`, UI http://localhost:8125 | Catches all outgoing dev email                                                                                                        |

- Ports are deliberately unusual so they don't clash with other local Postgres/Mailpit instances. Override via the root `.env` (see `.env.example`).
- Services bind to `127.0.0.1` only.
- `pnpm infra:down` stops the services and keeps data. **`pnpm infra:reset` deletes the dev database volume** (and re-creates the test databases) — local data only.
- The test databases are created by `docker/postgres/init/` only when the data volume is first created; after changing that script run `pnpm infra:reset`.
- Connection strings are plain `postgresql://user:password@host:port/database` URLs.

## Principles

Child safety and privacy first: no ads, no tracking, no child accounts, no external links in the child experience. Business logic lives in the API. Ticket-driven development: no feature without a ticket, no ticket marked DONE without verified acceptance criteria.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests: install (frozen lockfile) → format check → lint → build → typecheck → test (with a Postgres service for future integration tests), plus a non-blocking `pnpm audit --prod` and a gitleaks secret scan over full history. Dependabot (`.github/dependabot.yml`) proposes weekly dependency, Actions and Docker updates. Run the same checks locally with `pnpm format:check && pnpm lint && pnpm build && pnpm typecheck && pnpm test`.

> The workflow has been statically validated (`actionlint`) but has **not yet run on GitHub**: that needs a GitHub remote, which has not been created (see `tickets/BLOCKED.md`).
