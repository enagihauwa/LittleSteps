# Completed

## TKT-001 — Initialise Git repository and project conventions (2026-11-13)

- **Implemented:** `git init` on `main`; planning docs committed as the initial commit; `.gitignore` (deps, env/secrets with `.env.example` kept, build output, test artefacts, editor files); `.gitattributes` (LF normalisation, binary types); licence decision ADR-013 (none for now); ADRs 001–012 marked Accepted. Branch/commit conventions already in AGENTS.md.
- **Files:** `.gitignore`, `.gitattributes`, `docs/DECISIONS.md`, `TASKS.md`, ticket status files.
- **Tests:** manual — `git check-ignore` confirmed `.env`, `.env.local`, `node_modules/` ignored and `.env.example` not ignored.
- **Commit:** initial `4796272` on `main`; ticket commit on `feature/TKT-001-project-setup` (see git log).
- **Outstanding:** none. No remote configured (by design).
- **Next:** TKT-002 (pnpm workspace + TypeScript base).

## TKT-002 — Configure pnpm workspace and TypeScript base (2026-11-13)

- **Implemented:** root `package.json` (private, `packageManager` pnpm@10.34.9, engines, scripts `dev/build/lint/typecheck/test` running across workspaces excluding the root), `pnpm-workspace.yaml` (`apps/*`, `packages/*`, `e2e`), `.nvmrc` (24), `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, bundler resolution), placeholder workspaces `@littlesteps/{web,api,e2e}`, and `@littlesteps/shared` with a typechecked `src/index.ts`. TypeScript pinned to 6.0.3 (ADR-014).
- **Files:** `package.json`, `pnpm-workspace.yaml`, `.nvmrc`, `tsconfig.base.json`, `pnpm-lock.yaml`, `apps/{web,api}/package.json`, `e2e/package.json`, `packages/shared/*`.
- **Tests (real runs):** `pnpm install` OK; `pnpm install --frozen-lockfile` OK; `pnpm typecheck/build/test` run across the 4 workspace packages and pass (build/test are no-ops until packages define them); all 5 workspace projects resolve; a deliberately bad file made `typecheck` fail with 2 errors (strict + `noUncheckedIndexedAccess`) and was removed.
- **Commit:** see `git log` on `feature/TKT-002-pnpm-workspace`, merged to `main`.
- **Outstanding:** none. Clean-clone install verified via frozen lockfile rather than a fresh clone.
- **Next:** TKT-003 (ESLint, Prettier, hooks) — or TKT-004/006, which are also unblocked.

## TKT-003 — ESLint, Prettier, EditorConfig and pre-commit hooks (2026-11-13)

- **Implemented:** root flat `eslint.config.mjs` (typescript-eslint recommended, `no-explicit-any`, consistent type imports, unused-vars with `_` escape, `eqeqeq`, `no-console` warn, import/export sorting via `eslint-plugin-simple-import-sort`, `eslint-config-prettier` last); Prettier config (width 100, trailing commas, LF) and ignore file; `.editorconfig`; husky 9 pre-commit running `lint-staged` (ESLint --fix + Prettier on staged files); scripts `lint`, `lint:fix`, `format`, `format:check`, `prepare`. All existing Markdown docs were formatted once with Prettier (whitespace/table alignment only; ticket count still 88).
- **Files:** `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `.husky/pre-commit`, `package.json`, `pnpm-lock.yaml`, formatted docs.
- **Tests (real runs):** `pnpm lint` passes; `pnpm format:check` passes ("All matched files use Prettier code style"); negative test: staging a file with `var x: any` and committing was **blocked** by the hook with the ESLint `no-explicit-any` error and no commit was created (file removed afterwards).
- **Commit:** see `git log` on `feature/TKT-003-lint-format-hooks`, merged to `main`.
- **Outstanding:** Next.js/Nest-specific lint rules are added when those apps are scaffolded (TKT-007, TKT-013). `--no-verify` can bypass the hook, as designed; CI (TKT-005) is the backstop. commitlint intentionally not added (default off per ticket).
- **Next:** TKT-004 (local dev environment with Docker Compose).

## TKT-004 — Local development environment (Docker Compose, env files) (2026-11-13)

- **Implemented:** `docker-compose.yml` (project `littlesteps`; `postgres:17-alpine` with named volume + healthcheck; Mailpit with healthcheck; both bound to 127.0.0.1 on ports 5442 / 1125 / 8125, overridable); `docker/postgres/init/01-create-test-db.sh` creating `littlesteps_test` and `littlesteps_e2e`; `.env.example` (compose overrides), `apps/api/.env.example`, `apps/web/.env.example` with obviously fake placeholders (to be rejected in production by TKT-007); scripts `infra:up|down|reset|logs`; README setup/reset docs; ports decision ADR-016.
- **Files:** `docker-compose.yml`, `docker/postgres/init/01-create-test-db.sh`, `.env.example`, `apps/api/.env.example`, `apps/web/.env.example`, `package.json`, `README.md`, `CLAUDE.md`, `docs/DECISIONS.md`, ticket/status files.
- **Tests (real runs):** `docker compose config` valid; both services reach `healthy`; `psql` connects from the host on 5442 to `littlesteps` and `littlesteps_test`; all 3 databases exist after a clean volume creation (`pnpm infra:reset`); a test email sent via SMTP to port 1125 appeared in Mailpit's API and UI returned HTTP 200; `git check-ignore` confirms `.env`/`.env.local` ignored and `.env.example` tracked.
- **Issue found and fixed during the ticket:** first init script used `psql -c "...\gexec"`, which Postgres rejected; changed to feed SQL via stdin and re-verified on a fresh volume.
- **Not verified:** the exact `.env.example` values for the API are only exercised once TKT-007/010 consume them (the connection strings were validated manually with psql). Other projects' containers on ports 5433/1025/8025 were left untouched.
- **Commit:** see `git log` on `feature/TKT-004-local-dev-env`, merged to `main`.
- **Next:** TKT-006 (`packages/shared`).

## TKT-006 — Create `packages/shared` (types, enums, constants) (2026-11-13)

- **Implemented:** `@littlesteps/shared` with: enums as const arrays + types mirroring the planned Prisma enums (age groups, activity types, progress/attempt statuses, reward types/rules, consent types, category slugs); constants (10 fixed avatar keys, `LIMITS` for children/nickname/password/break reminder/stars/pagination, age-group labels/order, `isAgeAppropriate`); error codes and `ApiErrorBody`/`Paginated` types; zod schemas (email, password length, display name, nickname, age group, avatar, `childInputSchema`, break reminder, pagination query). Built with `tsup` to ESM+CJS with `.d.ts`; types resolved from `src` (ADR-017). `@littlesteps/shared` added as a `workspace:*` dependency of `apps/api` and `apps/web`.
- **Files:** `packages/shared/{package.json,tsconfig.json,tsup.config.ts,src/*}`, `apps/{api,web}/package.json`, `pnpm-lock.yaml`, `docs/DECISIONS.md`.
- **Tests (real runs):** Vitest 10/10 passing (enums/constants, age check, email normalisation, password/nickname bounds, child schema accept/reject, extra personal fields stripped, pagination defaults/caps); `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build` pass; built output imported successfully from a CommonJS consumer (`require`, in `apps/api`) and an ESM consumer (`import`, in `apps/web`).
- **Not verified / notes:** the dependency only has runtime consumers once the Nest and Next apps exist (TKT-007, TKT-013); `esbuild` build script was not explicitly approved in pnpm and `tsup` worked regardless (prebuilt binary).
- **Commit:** see `git log` on `feature/TKT-006-shared-package`, merged to `main`.
- **Next:** TKT-005 (GitHub Actions CI), or TKT-007 (NestJS scaffold).

## TKT-005 — GitHub Actions CI pipeline (2026-11-13)

- **Implemented:** `.github/workflows/ci.yml` (triggers: push to `main`, PRs; concurrency cancel; least-privilege `contents: read`; job `verify`: checkout → pnpm (version from `packageManager`) → Node from `.nvmrc` with pnpm cache → `install --frozen-lockfile` → format:check → lint → build → typecheck → test, with a `postgres:17` service and `TEST_DATABASE_URL` for future integration tests, then a non-blocking `pnpm audit --prod`; job `secret-scan`: full-history gitleaks); `.github/dependabot.yml` (npm, GitHub Actions, Docker; weekly; grouped minor/patch). README CI section.
- **Files:** `.github/workflows/ci.yml`, `.github/dependabot.yml`, `README.md`, `tickets/BLOCKED.md`, ticket/status files.
- **Tests (real runs):** `actionlint` (rhysd/actionlint via Docker) passes on the workflow with exit 0; a deliberately broken copy (unknown runner label + undefined context property) was rejected with exit 1; every CI command was run locally in CI order and passed (frozen install, format:check, lint, build, typecheck, test 10/10); `pnpm audit --prod` reported no known vulnerabilities.
- **Not verified:** the workflow has not run on GitHub (no remote exists; adding one needs user approval). Action major versions come from latest releases; gitleaks-action v3 behaviour is unconfirmed. Recorded in BLOCKED.md as a note, not a blocker.
- **Commit:** see `git log` on `feature/TKT-005-ci-pipeline`, merged to `main`.
- **Next:** TKT-007 (NestJS scaffold with validated config). Epic 01 is complete.
