# EPIC 01 — Project Foundation (Milestone 1)

Goal: a clean monorepo with tooling, a reproducible local environment, CI and a shared package. Standard DoD: see [../README.md](../README.md).

---
**TICKET ID:** TKT-001
**TICKET TITLE:** Initialise Git repository and project conventions
**EPIC:** 01 · **PRIORITY:** P0 · **STATUS:** READY · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** Plan approval

**DESCRIPTION / OBJECTIVE:** Create the repository baseline so all later work is tracked and secrets are never committed.
**SCOPE:** `git init` (branch `main`); `.gitignore` (node_modules, .env*, build output, Prisma/Playwright artefacts, OS/editor files; keep `.env.example`); `.gitattributes` (LF); `LICENSE` decision (default: none / "UNLICENSED" until user decides); first commit of planning docs; document branch and commit conventions.
**IMPLEMENTATION NOTES:** Root files only. Conventional Commits. Do not add a remote or push without user approval.
**ACCEPTANCE CRITERIA:** `git log` shows initial commit on `main`; `.env` files are ignored (verified with `git check-ignore`); conventions documented in AGENTS.md.
**TESTING REQUIREMENTS:** Manual verification of ignore rules; no automated tests.
**DEFINITION OF DONE:** Standard DoD.

---
**TICKET ID:** TKT-002
**TICKET TITLE:** Configure pnpm workspace and TypeScript base
**EPIC:** 01 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-001

**DESCRIPTION / OBJECTIVE:** Establish the monorepo skeleton.
**SCOPE:** Root `package.json` (private, scripts: `dev`, `build`, `lint`, `typecheck`, `test`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`, `e2e`), `.nvmrc`/`engines` (Node 24 LTS-compatible; confirm), `packageManager` field, `tsconfig.base.json` (strict, noUncheckedIndexedAccess), empty `apps/web`, `apps/api`, `packages/shared`, `e2e` folders.
**IMPLEMENTATION NOTES:** pnpm 10 is installed locally. Use `pnpm -r --parallel` for dev. No Turborepo (ADR-001).
**ACCEPTANCE CRITERIA:** `pnpm install` succeeds from a clean clone; `pnpm -r typecheck` runs (no-op packages ok); workspace packages resolve each other.
**TESTING REQUIREMENTS:** Run install and recursive scripts; verify output.
**DEFINITION OF DONE:** Standard DoD.

---
**TICKET ID:** TKT-003
**TICKET TITLE:** ESLint, Prettier, EditorConfig and pre-commit hooks
**EPIC:** 01 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-002

**DESCRIPTION / OBJECTIVE:** Enforce consistent code quality across packages.
**SCOPE:** Shared ESLint flat config (typescript-eslint, import ordering), per-package overrides (Next config added in TKT-013), Prettier config, `.editorconfig`, husky + lint-staged pre-commit, commitlint optional (decide; default off).
**IMPLEMENTATION NOTES:** Root `eslint.config.mjs`; `lint` and `format:check` scripts.
**ACCEPTANCE CRITERIA:** `pnpm lint` and `pnpm format:check` pass on the repo; committing a file with a lint error is blocked; hook can be bypassed only deliberately.
**TESTING REQUIREMENTS:** Introduce a deliberate lint error and confirm failure, then revert.
**DEFINITION OF DONE:** Standard DoD.

---
**TICKET ID:** TKT-004
**TICKET TITLE:** Local development environment (Docker Compose, env files)
**EPIC:** 01 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-002

**DESCRIPTION / OBJECTIVE:** One-command local infrastructure with no secrets in the repo.
**SCOPE:** `docker-compose.yml` (PostgreSQL 17 with named volume, health check; Mailpit for email), `.env.example` per app (DATABASE_URL, JWT secrets placeholders, COOKIE settings, MAIL_*), docs in README (setup, reset DB), separate `littlesteps_test` database creation script.
**IMPLEMENTATION NOTES:** Docker is installed locally (v29); a local PostgreSQL 18 is also present — compose maps Postgres to a non-default host port (e.g. 5433) to avoid clashing. Placeholder secrets must be obviously fake and rejected in production by env validation (TKT-007).
**ACCEPTANCE CRITERIA:** `docker compose up -d` brings up healthy Postgres and Mailpit; the connection string in `.env.example` works after copy; no real secrets committed.
**TESTING REQUIREMENTS:** Connect with `psql` and Mailpit UI; verify `.env` ignored.
**DEFINITION OF DONE:** Standard DoD + README updated.

---
**TICKET ID:** TKT-005
**TICKET TITLE:** GitHub Actions CI pipeline
**EPIC:** 01 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-003

**DESCRIPTION / OBJECTIVE:** Automated checks on every push/PR.
**SCOPE:** `.github/workflows/ci.yml`: install (pnpm cache), lint, typecheck, test, build; Postgres service for integration tests; `pnpm audit --prod` (non-blocking initially); secret scanning step (gitleaks action) ; Dependabot config.
**IMPLEMENTATION NOTES:** Workflow can be authored and validated locally (`actionlint` if available); it can only run once a GitHub remote exists — that needs user action. Jobs that depend on later tickets are added when those exist.
**ACCEPTANCE CRITERIA:** Workflow file is valid YAML and syntactically validated; steps map to existing scripts; documented in README. First green run recorded once a remote exists (tracked as a note if the remote is unavailable).
**TESTING REQUIREMENTS:** Static validation; run the same commands locally.
**DEFINITION OF DONE:** Standard DoD.

---
**TICKET ID:** TKT-006
**TICKET TITLE:** Create `packages/shared` (types, enums, constants)
**EPIC:** 01 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-002

**DESCRIPTION / OBJECTIVE:** A single source of truth for enums and constants used by both apps.
**SCOPE:** Package `@littlesteps/shared` built with `tsup` or plain `tsc` (choose simplest); export `AgeGroup`, `ActivityType`, `ProgressStatus`, avatar key list, limits (max children, nickname length), error code type, API DTO types as they appear; Vitest for the package.
**IMPLEMENTATION NOTES:** Keep dependency-free except `zod`. Must not import from either app. Prisma enums are mapped, not imported, to keep web free of Prisma.
**ACCEPTANCE CRITERIA:** Both apps can import from the package; unit tests pass; build output is ESM+CJS or consumed via TS project references (documented).
**TESTING REQUIREMENTS:** Unit tests for constants/validators.
**DEFINITION OF DONE:** Standard DoD.
