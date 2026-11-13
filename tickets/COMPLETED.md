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
